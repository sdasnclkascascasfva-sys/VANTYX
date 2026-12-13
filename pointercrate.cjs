"use strict";
/**
 * Pointercrate importer (SOURCE layer).
 * Reads only public GET endpoints of the Pointercrate API and writes a read-only snapshot.
 * It never touches VANTYX data (vantyx-state.json), so admin changes are never overwritten.
 */
const fs = require("node:fs");
const path = require("node:path");

const API_ORIGIN = process.env.POINTERCRATE_ORIGIN || "https://pointercrate.com";
const UA = "VANTYX-Desktop/0.2 (community ranking client; polite sequential requests)";
const SNAPSHOT = "pointercrate-snapshot.json";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let lastRequestAt = 0;
const MIN_GAP_MS = Number(process.env.POINTERCRATE_GAP_MS || 300);

function parseLinks(header) {
  const out = {};
  if (!header) return out;
  for (const m of header.matchAll(/<([^>]+)>\s*;\s*rel="?(\w+)"?/g)) out[m[2]] = m[1];
  return out;
}

async function request(urlOrPath, retries = 5) {
  const url = urlOrPath.startsWith("http") ? urlOrPath : API_ORIGIN + urlOrPath;
  for (let attempt = 0; ; attempt++) {
    const wait = lastRequestAt + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    let res;
    try {
      res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
    } catch (err) {
      if (attempt >= retries) throw err;
      await sleep(1000 * 2 ** attempt);
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      if (attempt >= retries) throw new Error(`HTTP ${res.status} for ${url}`);
      const retryAfter = Number(res.headers.get("retry-after"));
      await sleep(retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt);
      continue;
    }
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} for ${url}`);
      err.status = res.status;
      throw err;
    }
    return { body: await res.json(), links: parseLinks(res.headers.get("link")) };
  }
}

/** Follows the API's Link: rel=next header when present, otherwise falls back to the `after` cursor. */
async function paginate(basePath, cursorOf, onPage) {
  const out = [];
  const seen = new Set();
  let next = `${basePath}${basePath.includes("?") ? "&" : "?"}limit=100`;
  for (let guard = 0; guard < 500 && next; guard++) {
    const { body, links } = await request(next);
    if (!Array.isArray(body) || body.length === 0) break;
    let fresh = 0;
    for (const item of body) {
      if (!seen.has(item.id)) { seen.add(item.id); out.push(item); fresh++; }
    }
    if (onPage) onPage(out.length);
    if (fresh === 0) break;
    if (links.next) next = links.next;
    else {
      const cursor = cursorOf(body[body.length - 1]);
      if (cursor == null) break;
      next = `${basePath}${basePath.includes("?") ? "&" : "?"}limit=100&after=${cursor}`;
    }
  }
  return out;
}

const person = (p) => (p ? { pcId: p.id, name: p.name } : null);
const nat = (n) => (n ? { code: n.country_code || null, name: n.nation || null, subdivision: n.subdivision ? { code: n.subdivision.iso_code || null, name: n.subdivision.name || null } : null } : null);

function sectionOf(position, sizes) {
  if (sizes.listSize && position <= sizes.listSize) return "main";
  if (sizes.extendedListSize && position <= sizes.extendedListSize) return "extended";
  return "legacy";
}

function diffSnapshots(prev, next) {
  if (!prev) return { first: true, demonsAdded: next.demons.length, demonsRemoved: 0, demonsMoved: 0, playersAdded: next.players.length, changes: [] };
  const before = new Map(prev.demons.map((d) => [d.pcId, d]));
  const after = new Map(next.demons.map((d) => [d.pcId, d]));
  const changes = [];
  for (const d of next.demons) {
    const old = before.get(d.pcId);
    if (!old) changes.push({ type: "added", name: d.name, position: d.position });
    else if (old.position !== d.position) changes.push({ type: "moved", name: d.name, from: old.position, to: d.position });
    else if (old.name !== d.name) changes.push({ type: "renamed", from: old.name, to: d.name });
  }
  for (const d of prev.demons) if (!after.has(d.pcId)) changes.push({ type: "removed", name: d.name, position: d.position });
  const prevPlayers = new Set(prev.players.map((p) => p.pcId));
  return {
    first: false,
    demonsAdded: changes.filter((c) => c.type === "added").length,
    demonsRemoved: changes.filter((c) => c.type === "removed").length,
    demonsMoved: changes.filter((c) => c.type === "moved").length,
    playersAdded: next.players.filter((p) => !prevPlayers.has(p.pcId)).length,
    changes: changes.slice(0, 400),
  };
}

function readSnapshot(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, SNAPSHOT), "utf8")); } catch { return null; }
}

async function syncPointercrate({ dir, onProgress = () => {} }) {
  const emit = (phase, done, total, message) => onProgress({ phase, done, total, message });
  const previous = readSnapshot(dir);

  emit("info", 0, 0, "Reading list information…");
  let sizes = { listSize: null, extendedListSize: null };
  try {
    const { body } = await request("/api/v1/list_information/");
    sizes = { listSize: body.list_size ?? null, extendedListSize: body.extended_list_size ?? null };
  } catch { /* sizes are optional */ }

  emit("demons", 0, 0, "Importing demons…");
  const listed = await paginate("/api/v2/demons/listed", (d) => d.position, (n) => emit("demons", n, 0, `Demons: ${n}`));
  listed.sort((a, b) => a.position - b.position);

  const demons = [];
  for (let i = 0; i < listed.length; i++) {
    const d = listed[i];
    emit("details", i + 1, listed.length, `Demon details ${i + 1}/${listed.length} — ${d.name}`);
    let detail = d;
    try { detail = (await request(`/api/v2/demons/${d.id}`)).body; } catch (e) { if (e.status !== 404) throw e; }
    demons.push({
      pcId: d.id, key: `pc:${d.id}`, position: d.position, name: d.name,
      requirement: d.requirement ?? null, video: d.video || null, thumbnail: detail.thumbnail || d.thumbnail || null,
      levelId: d.level_id ?? detail.level_id ?? null,
      publisher: person(d.publisher), verifier: person(d.verifier),
      creators: (detail.creators || []).map(person),
      section: sectionOf(d.position, sizes),
      records: (detail.records || []).filter((r) => !r.status || String(r.status).toLowerCase() === "approved").map((r) => ({
        pcId: r.id, progress: r.progress, video: r.video || null, playerPcId: r.player?.id ?? null, playerName: r.player?.name ?? "Unknown",
      })),
    });
  }

  emit("players", 0, 0, "Importing player ranking…");
  const rawPlayers = await paginate("/api/v1/players/ranking", (p) => p.index ?? p.rank, (n) => emit("players", n, 0, `Players: ${n}`));
  const players = rawPlayers.map((p) => ({ pcId: p.id, name: p.name, rank: p.rank, score: p.score, nationality: nat(p.nationality), banned: !!p.banned }));

  emit("nations", 0, 0, "Importing nation ranking…");
  let nations = [];
  try {
    const raw = await paginate("/api/v1/nationalities/ranking", (n) => n.rank, (n) => emit("nations", n, 0, `Nations: ${n}`));
    nations = raw.map((n) => ({ code: n.nation?.country_code ?? n.country_code ?? null, name: n.nation?.nation ?? n.nation ?? null, rank: n.rank, score: n.score }));
  } catch { /* nation ranking is optional; players still carry nationality */ }

  const snapshot = {
    meta: {
      source: "pointercrate", origin: API_ORIGIN, fetchedAt: new Date().toISOString(), ...sizes,
      counts: { demons: demons.length, players: players.length, nations: nations.length, records: demons.reduce((n, d) => n + d.records.length, 0) },
    },
    demons, players, nations,
  };
  const report = { at: snapshot.meta.fetchedAt, counts: snapshot.meta.counts, ...diffSnapshots(previous, snapshot) };

  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, SNAPSHOT);
  if (fs.existsSync(target)) fs.copyFileSync(target, path.join(dir, "pointercrate-snapshot.prev.json"));
  const tmp = target + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(snapshot));
  fs.renameSync(tmp, target); // atomic: a failed/partial sync never replaces the good snapshot
  fs.writeFileSync(path.join(dir, "last-sync-report.json"), JSON.stringify(report, null, 2));
  emit("done", 1, 1, "Import complete");
  return { snapshot, report };
}

async function fetchPlayerDetail(id) {
  const { body } = await request(`/api/v1/players/${Number(id)}`);
  return body;
}

module.exports = { syncPointercrate, readSnapshot, fetchPlayerDetail, diffSnapshots, SNAPSHOT };
