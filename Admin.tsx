import { useMemo, useState } from "react";
import { Download, FileText, LockKeyhole, Plus, RefreshCw, Shield } from "lucide-react";
import { Badge, Empty, Field, PageTitle, Tabs, useApp } from "../ui";
import { bridge } from "../lib/bridge";
import { fmtDate, tally } from "../lib/merge";

export function AdminGate({ onDone }: { onDone: () => void }) {
  const { s, notify } = useApp();
  const [pass, setPass] = useState(""), [pass2, setPass2] = useState(""), [err, setErr] = useState("");
  const setup = !s.admin.configured;
  const submit = async () => {
    setErr("");
    if (setup && pass !== pass2) return setErr("Passphrases do not match.");
    const r = setup ? await bridge()!.admin.setup(pass) : await bridge()!.admin.login(pass);
    if (!r.ok) return setErr(r.error || "Failed.");
    s.setAdmin(await bridge()!.admin.status()); notify("Administrator session unlocked."); onDone();
  };
  return <div className="gate">
    <div className="admin-warning"><LockKeyhole size={18} /><div><b>{setup ? "Create your private admin passphrase" : "Administrator sign-in"}</b><span>Checked in the app's main process, not in the UI. This protects the local panel only; for multi-user production use server-side roles (Supabase schema included).</span></div></div>
    <Field label="PASSPHRASE"><input type="password" value={pass} onChange={(e) => setPass(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !setup && submit()} /></Field>
    {setup && <Field label="CONFIRM PASSPHRASE (10+ characters)"><input type="password" value={pass2} onChange={(e) => setPass2(e.target.value)} /></Field>}
    {err && <p className="err-text">{err}</p>}
    <button className="primary-btn" onClick={submit}>{setup ? "Create & unlock" : "Unlock"}</button>
  </div>;
}

export function Admin() {
  const { s, notify } = useApp();
  const [tab, setTab] = useState("List");
  const vx = s.vx!;
  const act = async (action: string, payload: unknown, ok = "Saved.") => { const r = await s.dispatch(action, payload); notify(r.ok ? ok : r.error || "Failed.", r.ok ? "ok" : "err"); return r; };
  const pendingSubs = vx.submissions.filter((x) => x.status === "pending").length, pendingApps = vx.applications.filter((a) => a.status === "pending").length;
  return <>
    <PageTitle eyebrow="MANAGEMENT / CONTROL CENTER" title="Administration" desc="Manage the list, ratings, submissions and Pointercrate synchronization."
      action={<button className="outline-btn" onClick={async () => { await bridge()!.admin.logout(); s.setAdmin(await bridge()!.admin.status()); }}>Lock panel</button>} />
    <Tabs items={["List", "Add demon", "Submissions", "Applications", "Sync", "Settings", "Audit"]} value={tab} onChange={setTab} />
    {tab === "List" && <ListManager act={act} />}
    {tab === "Add demon" && <AddDemon act={act} />}
    {tab === "Submissions" && <div className="panel table-panel">{vx.submissions.map((x) => { const t = tally(x, vx); return <div className="queue-row" key={x.id}>
      <div><b>{x.levelName} — {x.progress}%</b><small>{x.playerName} · <a href={x.evidenceUrl} target="_blank" rel="noreferrer">evidence</a></small></div>
      <div className="tally"><span>{t.yes} ✓ · {t.no} ✗</span><small>{t.verdict.replace("-", " ")}</small></div>
      <div className="row-actions">{x.status === "pending" ? <><button className="outline-btn small-btn" onClick={() => act("submission.resolve", { id: x.id, decision: "approved" }, "Approved.")}>Approve</button><button className="outline-btn small-btn" onClick={() => act("submission.resolve", { id: x.id, decision: "rejected" }, "Rejected.")}>Reject</button></> : <Badge tone={x.status === "approved" ? "green" : "red"}>{x.status.toUpperCase()}</Badge>}</div></div>; })}
      {!vx.submissions.length && <div className="empty-inline">No submissions.</div>}</div>}
    {tab === "Applications" && <div className="panel table-panel">{vx.applications.map((a) => <div className="queue-row" key={a.id}>
      <div><b>{a.username}</b><small>{a.statement || "No statement"} · {fmtDate(a.createdAt)}</small></div>
      <div><button className="text-btn" onClick={async () => { const r = await bridge()!.openDocument(a.id); if (!r.ok) notify(r.error || "Cannot open.", "err"); }}><FileText size={12} /> {a.document.name}</button></div>
      <div className="row-actions">{a.status === "pending" ? <><button className="outline-btn small-btn" onClick={() => act("application.review", { id: a.id, decision: "approved", role: "moderator" }, "Moderator role granted.")}>Approve</button><button className="outline-btn small-btn" onClick={() => act("application.review", { id: a.id, decision: "rejected" }, "Rejected.")}>Reject</button></> : <Badge tone={a.status === "approved" ? "green" : "red"}>{a.status.toUpperCase()}{a.grantedRole ? ` · ${a.grantedRole}` : ""}</Badge>}</div></div>)}
      {!vx.applications.length && <div className="empty-inline">No applications.</div>}</div>}
    {tab === "Sync" && <SyncPanel />}
    {tab === "Settings" && <Settings act={act} />}
    {tab === "Audit" && <div className="panel table-panel">{vx.audit.slice(0, 200).map((e) => <div className="queue-row" key={e.id}><div><b>{e.action}</b><small>{e.target ?? ""} {e.detail ? JSON.stringify(e.detail) : ""}</small></div><small>{fmtDate(e.at)}</small></div>)}{!vx.audit.length && <div className="empty-inline">No audited actions yet.</div>}</div>}
    <p className="foot-note">{pendingSubs} submission(s) and {pendingApps} application(s) pending.</p>
  </>;
}

function ListManager({ act }: { act: (a: string, p: unknown, ok?: string) => Promise<any> }) {
  const { s } = useApp();
  const [q, setQ] = useState(""), [sel, setSel] = useState(""), [pos, setPos] = useState(""), [reason, setReason] = useState(""), [tier, setTier] = useState(""), [note, setNote] = useState("");
  const hits = useMemo(() => q.length < 2 ? [] : s.allDemons.filter((d) => d.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8), [q, s.allDemons]);
  const d = s.allDemons.find((x) => x.key === sel);
  const nameOf = (key: string) => s.allDemons.find((x) => x.key === key)?.name ?? key;
  return <div className="admin-grid">
    <div className="panel"><h3>Move or rate a demon</h3><p className="muted-p">Any demon can go to any position, including #1. Moves are stored in VANTYX and replayed on top of every Pointercrate sync.</p>
      <Field label="FIND DEMON"><input value={q} onChange={(e) => { setQ(e.target.value); setSel(""); }} placeholder="Type a name…" /></Field>
      {hits.length > 0 && !d && <div className="suggest static">{hits.map((h) => <button key={h.key} onClick={() => { setSel(h.key); setQ(h.name); setPos(String(h.position)); }}>#{h.position} {h.name}{h.source === "vantyx" && <span>VANTYX</span>}</button>)}</div>}
      {d && <>
        <div className="badges"><Badge>Current #{d.position}</Badge>{d.pcPosition != null && <Badge>Pointercrate #{d.pcPosition}</Badge>}{d.rating && <Badge tone="amber">{d.rating.status}</Badge>}{d.hidden && <Badge tone="red">HIDDEN</Badge>}</div>
        <Field label="NEW POSITION"><input type="number" min={1} value={pos} onChange={(e) => setPos(e.target.value)} /></Field>
        <Field label="REASON (AUDIT)"><input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <button className="primary-btn" onClick={() => act("list.move", { key: d.key, position: Number(pos), reason }, `Moved to #${pos}.`)}>Move demon</button>
        <hr className="sep" />
        <Field label="RATING TIER (OPTIONAL)"><input value={tier} onChange={(e) => setTier(e.target.value)} placeholder="e.g. Extreme, Tier 3…" /></Field>
        <Field label="NOTE"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="doc-row">{(["Rated", "Unrated", "Pending"] as const).map((st) => <button key={st} className="outline-btn" onClick={() => act("demon.rate", { key: d.key, status: st, tier, note }, `Marked ${st}.`)}>{st}</button>)}
          <button className="outline-btn" onClick={() => act("demon.hide", { key: d.key, hidden: !d.hidden }, d.hidden ? "Visible again." : "Hidden from public list.")}>{d.hidden ? "Unhide" : "Hide"}</button></div>
      </>}
    </div>
    <div className="panel"><h3>Move log ({s.vx!.moves.length})</h3><p className="muted-p">Undo any move to restore the Pointercrate position.</p>
      {[...s.vx!.moves].reverse().slice(0, 50).map((m) => <div className="queue-item" key={m.id}><div><b>{nameOf(m.key)} → #{m.position}</b><span>{fmtDate(m.at)}{m.reason ? ` · ${m.reason}` : ""}</span></div><button className="outline-btn small-btn" onClick={() => act("move.undo", { id: m.id }, "Move undone.")}>Undo</button></div>)}
      {!s.vx!.moves.length && <p className="muted-p">No admin moves yet — the list matches Pointercrate.</p>}</div>
  </div>;
}

function AddDemon({ act }: { act: (a: string, p: unknown, ok?: string) => Promise<any> }) {
  const [f, setF] = useState({ name: "", creator: "", verifier: "", video: "", levelId: "", position: "1" });
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  return <div className="panel narrow"><h3>Add an Unrated demon</h3><p className="muted-p">Creates a VANTYX-only level and places it at the position you choose (1 = Top 1). Leave position empty to append at the end.</p>
    <Field label="LEVEL NAME"><input value={f.name} onChange={set("name")} /></Field><Field label="CREATOR"><input value={f.creator} onChange={set("creator")} /></Field><Field label="VERIFIER"><input value={f.verifier} onChange={set("verifier")} /></Field>
    <Field label="VIDEO (https)"><input value={f.video} onChange={set("video")} /></Field><Field label="LEVEL ID"><input value={f.levelId} onChange={set("levelId")} /></Field><Field label="POSITION"><input type="number" min={1} value={f.position} onChange={set("position")} /></Field>
    <button className="primary-btn" onClick={async () => { const r = await act("demon.add", f, "Unrated demon added."); if (r.ok) setF({ ...f, name: "", creator: "", verifier: "", video: "", levelId: "" }); }}><Plus size={15} /> Add to list</button></div>;
}

function SyncPanel() {
  const { s } = useApp();
  const r = s.report;
  return <div className="admin-grid"><div className="panel"><h3>Pointercrate synchronization</h3><p className="muted-p">Re-downloads the public Pointercrate data into the read-only source layer. VANTYX moves, ratings, submissions and votes are stored separately and are never overwritten.</p>
    <p className="muted-p">Last import: <b>{fmtDate(s.snap!.meta.fetchedAt)}</b> · {s.snap!.meta.counts.demons} demons · {s.snap!.meta.counts.players} players · {s.snap!.meta.counts.records} records</p>
    <button className="primary-btn" disabled={!!s.progress} onClick={s.sync}><RefreshCw size={14} /> {s.progress ? s.progress.message : "Sync now"}</button>
    {s.syncError && <p className="err-text">{s.syncError}</p>}</div>
    <div className="panel"><h3>Last sync report</h3>{r ? <>
      <p className="muted-p">{r.demonsAdded} added · {r.demonsRemoved} removed · {r.demonsMoved} moved upstream · {r.playersAdded} new players{r.orphanedMoves ? ` · ${r.orphanedMoves} admin move(s) target demons no longer listed` : ""}</p>
      {r.changes.slice(0, 40).map((c, i) => <div className="queue-item" key={i}><div><b>{c.type.toUpperCase()}</b><span>{c.name ?? `${String(c.from)} → ${String(c.to)}`}{c.type === "moved" ? ` · #${c.from} → #${c.to}` : ""}</span></div></div>)}</>
      : <><p className="muted-p">Run a sync to see what changed upstream. History:</p>{s.vx!.syncHistory.map((h) => <div className="queue-item" key={h.at}><div><b>{fmtDate(h.at)}</b><span>+{h.added} / −{h.removed} / ↕{h.moved}</span></div></div>)}</>}</div></div>;
}

function Settings({ act }: { act: (a: string, p: unknown, ok?: string) => Promise<any> }) {
  const { s } = useApp();
  const [quorum, setQuorum] = useState(String(s.vx!.settings.quorum)), [thr, setThr] = useState(String(Math.round(s.vx!.settings.threshold * 100)));
  return <div className="panel narrow"><h3>Community verification rules</h3><Field label="QUORUM (votes needed)"><input type="number" value={quorum} onChange={(e) => setQuorum(e.target.value)} /></Field>
    <Field label="APPROVAL THRESHOLD %"><input type="number" value={thr} onChange={(e) => setThr(e.target.value)} /></Field>
    <button className="primary-btn" onClick={() => act("settings.update", { quorum: Number(quorum), threshold: Number(thr) / 100 }, "Rules updated.")}>Save rules</button></div>;
}
export { Shield, Download, Empty };
