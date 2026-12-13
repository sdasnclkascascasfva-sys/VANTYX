"use strict";
/**
 * VANTYX layer: everything the community/admins change lives here, separate from the Pointercrate snapshot.
 * All mutations go through dispatch(); admin-only actions are authorised here (main process), never in the UI.
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const FILE = "vantyx-state.json";
const uuid = () => crypto.randomUUID();
const str = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v, min, max) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };
const httpsUrl = (v) => { try { const u = new URL(String(v)); return u.protocol === "https:" ? u.toString() : null; } catch { return null; } };

function defaults() {
  return {
    version: 1,
    profile: { id: uuid(), username: "", country: "", region: "" },
    theme: { mode: "dark", preset: "midnight", accent: "#4bb8f2" },
    settings: { quorum: 5, threshold: 0.66 },
    moves: [], overrides: {}, customDemons: [],
    submissions: [], votes: [], applications: [], roles: [],
    audit: [], syncHistory: [], admin: null,
  };
}

function createStore(dir) {
  const file = path.join(dir, FILE);
  let state = defaults();
  try { state = { ...defaults(), ...JSON.parse(fs.readFileSync(file, "utf8")) }; } catch { /* first run */ }
  let unlocked = false;
  let fails = 0, lockedUntil = 0;

  const save = () => {
    fs.mkdirSync(dir, { recursive: true });
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
    fs.renameSync(tmp, file);
  };
  if (!fs.existsSync(file)) save();

  const audit = (action, target, detail) => {
    state.audit.unshift({ id: uuid(), at: new Date().toISOString(), action, target: target ?? null, detail: detail ?? null });
    state.audit = state.audit.slice(0, 1000);
  };
  const getPublic = () => { const { admin, ...rest } = state; return rest; };

  // ---- admin passphrase (scrypt). Local-only protection; see README for the Supabase production path.
  const hash = (pass, salt) => crypto.scryptSync(pass, salt, 64).toString("hex");
  const adminStatus = () => ({ configured: !!state.admin, unlocked });
  function adminSetup(pass) {
    if (state.admin) return { ok: false, error: "Administrator passphrase already configured." };
    if (typeof pass !== "string" || pass.length < 10) return { ok: false, error: "Use at least 10 characters." };
    const salt = crypto.randomBytes(16).toString("hex");
    state.admin = { salt, hash: hash(pass, salt) };
    unlocked = true; audit("admin.setup"); save();
    return { ok: true };
  }
  function adminLogin(pass) {
    if (!state.admin) return { ok: false, error: "Set up the administrator passphrase first." };
    if (Date.now() < lockedUntil) return { ok: false, error: "Too many attempts. Try again in a moment." };
    const a = Buffer.from(hash(String(pass ?? ""), state.admin.salt), "hex");
    const b = Buffer.from(state.admin.hash, "hex");
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) { fails = 0; unlocked = true; audit("admin.login"); save(); return { ok: true }; }
    if (++fails >= 5) { lockedUntil = Date.now() + 30000; fails = 0; }
    return { ok: false, error: "Incorrect passphrase." };
  }
  const adminLogout = () => { unlocked = false; return { ok: true }; };

  const requireProfile = () => { if (!state.profile.username) throw new Error("Create your profile first."); };
  const findDemonName = (key) => state.customDemons.find((d) => d.key === key)?.name;

  const PUBLIC = {
    "profile.update"(p) {
      const username = str(p.username, 32);
      if (username.length < 2) throw new Error("Username must have at least 2 characters.");
      state.profile = { ...state.profile, username, country: str(p.country, 60), region: str(p.region, 60) };
    },
    "theme.set"(p) {
      const t = { ...state.theme };
      if (["dark", "light"].includes(p.mode)) t.mode = p.mode;
      if (["midnight", "graphite", "abyss", "plum"].includes(p.preset)) t.preset = p.preset;
      if (/^#[0-9a-fA-F]{6}$/.test(p.accent || "")) t.accent = p.accent;
      state.theme = t;
    },
    "submission.create"(p) {
      requireProfile();
      const levelName = str(p.levelName, 80), progress = int(p.progress, 1, 100), url = httpsUrl(p.evidenceUrl);
      if (!levelName) throw new Error("Level name is required.");
      if (progress == null) throw new Error("Progress must be a whole number from 1 to 100.");
      if (!url) throw new Error("Evidence must be a valid https:// URL.");
      const s = { id: uuid(), profileId: state.profile.id, playerName: state.profile.username, demonKey: str(p.demonKey, 60) || null, levelName, progress, evidenceUrl: url, notes: str(p.notes, 500), status: "pending", createdAt: new Date().toISOString() };
      state.submissions.unshift(s);
      return { id: s.id };
    },
    "vote.cast"(p) {
      requireProfile();
      const s = state.submissions.find((x) => x.id === p.submissionId);
      if (!s) throw new Error("Submission not found.");
      if (s.status !== "pending") throw new Error("Voting is closed for this submission.");
      if (s.profileId === state.profile.id) throw new Error("You cannot vote on your own submission.");
      if (state.votes.some((v) => v.submissionId === s.id && v.voterId === state.profile.id)) throw new Error("You already voted on this submission.");
      state.votes.push({ id: uuid(), submissionId: s.id, voterId: state.profile.id, vote: !!p.vote, comment: str(p.comment, 300), at: new Date().toISOString() });
    },
    "application.create"(p, ctx) {
      requireProfile();
      if (state.applications.some((a) => a.profileId === state.profile.id && a.status === "pending")) throw new Error("You already have a pending application.");
      const doc = ctx.takeDoc(p.docToken);
      if (!doc) throw new Error("Attach an accreditation document first.");
      const id = uuid();
      const folder = path.join(dir, "applications", id);
      fs.mkdirSync(folder, { recursive: true });
      const safeName = path.basename(doc.name).replace(/[^\w.\- ]/g, "_");
      fs.copyFileSync(doc.path, path.join(folder, safeName));
      state.applications.unshift({ id, profileId: state.profile.id, username: state.profile.username, statement: str(p.statement, 1000), document: { name: safeName, size: doc.size }, status: "pending", createdAt: new Date().toISOString() });
    },
  };

  const ADMIN = {
    "list.move"(p) {
      const key = str(p.key, 60), position = int(p.position, 1, 5000);
      if (!key || position == null) throw new Error("Choose a demon and a position from 1 to 5000.");
      state.moves.push({ id: uuid(), key, position, reason: str(p.reason, 200), at: new Date().toISOString() });
      audit("list.move", key, { position, reason: str(p.reason, 200) });
    },
    "move.undo"(p) {
      const before = state.moves.length;
      state.moves = state.moves.filter((m) => m.id !== p.id);
      if (state.moves.length === before) throw new Error("Move not found.");
      audit("move.undo", p.id);
    },
    "demon.add"(p) {
      const name = str(p.name, 80);
      if (!name) throw new Error("Level name is required.");
      const video = p.video ? httpsUrl(p.video) : "";
      if (p.video && !video) throw new Error("Video must be an https:// URL.");
      const key = `vx:${uuid()}`;
      state.customDemons.push({ key, name, creator: str(p.creator, 60), verifier: str(p.verifier, 60), video, levelId: str(p.levelId, 12), createdAt: new Date().toISOString() });
      state.overrides[key] = { ...(state.overrides[key] || {}), rating: { status: "Unrated", tier: "", note: "", at: new Date().toISOString() } };
      const position = p.position === "" || p.position == null ? null : int(p.position, 1, 5000);
      if (position != null) state.moves.push({ id: uuid(), key, position, reason: "Added by admin", at: new Date().toISOString() });
      audit("demon.add", key, { name, position });
      return { key };
    },
    "demon.rate"(p) {
      const key = str(p.key, 60);
      if (!["Rated", "Unrated", "Pending"].includes(p.status)) throw new Error("Invalid rating status.");
      state.overrides[key] = { ...(state.overrides[key] || {}), rating: { status: p.status, tier: str(p.tier, 40), note: str(p.note, 300), at: new Date().toISOString() } };
      audit("demon.rate", key, { status: p.status, tier: str(p.tier, 40) });
    },
    "demon.hide"(p) {
      const key = str(p.key, 60);
      state.overrides[key] = { ...(state.overrides[key] || {}), hidden: !!p.hidden };
      audit("demon.hide", key, { hidden: !!p.hidden });
    },
    "submission.resolve"(p) {
      const s = state.submissions.find((x) => x.id === p.id);
      if (!s) throw new Error("Submission not found.");
      if (!["approved", "rejected"].includes(p.decision)) throw new Error("Invalid decision.");
      s.status = p.decision; s.resolvedAt = new Date().toISOString(); s.resolutionNote = str(p.note, 300);
      audit("submission.resolve", s.id, { decision: p.decision, level: s.levelName });
    },
    "application.review"(p) {
      const a = state.applications.find((x) => x.id === p.id);
      if (!a) throw new Error("Application not found.");
      if (!["approved", "rejected"].includes(p.decision)) throw new Error("Invalid decision.");
      a.status = p.decision; a.reviewedAt = new Date().toISOString(); a.reviewNote = str(p.note, 300);
      if (p.decision === "approved") {
        const role = ["moderator", "admin"].includes(p.role) ? p.role : "moderator";
        state.roles = state.roles.filter((r) => r.profileId !== a.profileId);
        state.roles.push({ profileId: a.profileId, role, grantedAt: a.reviewedAt });
        a.grantedRole = role;
      }
      audit("application.review", a.id, { decision: p.decision, user: a.username });
    },
    "settings.update"(p) {
      const quorum = int(p.quorum, 1, 500), threshold = Number(p.threshold);
      if (quorum == null || !(threshold > 0.5 && threshold <= 1)) throw new Error("Quorum 1–500 and threshold between 0.51 and 1.");
      state.settings = { quorum, threshold };
      audit("settings.update", null, state.settings);
    },
  };

  function dispatch(action, payload = {}, ctx = {}) {
    const isAdmin = Object.hasOwn(ADMIN, action), isPublic = Object.hasOwn(PUBLIC, action);
    if (!isAdmin && !isPublic) return { ok: false, error: "Unknown action." };
    if (isAdmin && !unlocked) return { ok: false, error: "Administrator session required." };
    try {
      const result = (isAdmin ? ADMIN : PUBLIC)[action](payload || {}, ctx);
      save();
      return { ok: true, result: result ?? null, state: getPublic() };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  function recordSync(report) {
    state.syncHistory.unshift({ at: report.at, counts: report.counts, added: report.demonsAdded, removed: report.demonsRemoved, moved: report.demonsMoved });
    state.syncHistory = state.syncHistory.slice(0, 20);
    save();
  }
  const applicationFolder = (id) => path.join(dir, "applications", String(id).replace(/[^\w-]/g, ""));

  return { getPublic, dispatch, adminStatus, adminSetup, adminLogin, adminLogout, isUnlocked: () => unlocked, recordSync, applicationFolder };
}

module.exports = { createStore };
