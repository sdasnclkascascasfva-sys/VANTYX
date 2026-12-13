import { useMemo, useState } from "react";
import { Activity, Award, ExternalLink, Flame, Plus, Search, Trophy, Users } from "lucide-react";
import { DemonTable, Modal, PageTitle, Stat, Tabs, useApp, Badge } from "../ui";
import { flagOf, fmtDate, ytId } from "../lib/merge";

export function Overview() {
  const { s, go, openDemon, openPlayer } = useApp();
  const vx = s.vx!, snap = s.snap!;
  const mine = vx.submissions.filter((x) => x.profileId === vx.profile.id);
  const best = mine.reduce<typeof mine[number] | null>((b, x) => (!b || x.progress > b.progress ? x : b), null);
  const pending = vx.submissions.filter((x) => x.status === "pending").length;
  return <>
    <PageTitle eyebrow={new Date().toDateString().toUpperCase()} title={vx.profile.username ? `Welcome back, ${vx.profile.username}.` : "Welcome to VANTYX."} desc="The Pointercrate Demonlist, extended with VANTYX admin tools and community verification."
      action={<button className="primary-btn" onClick={() => go("Community")}><Plus size={16} /> Submit a record</button>} />
    <div className="stats-grid">
      <Stat icon={Flame} label="DEMONS ON LIST" value={s.demons.length.toLocaleString()} change={`${snap.meta.counts.demons} imported from Pointercrate`} />
      <Stat icon={Users} label="RANKED PLAYERS" value={snap.players.length.toLocaleString()} change="Pointercrate ranking" />
      <Stat icon={Award} label="PUBLIC RECORDS" value={snap.meta.counts.records.toLocaleString()} change="approved completions" />
      <Stat icon={Activity} label="COMMUNITY QUEUE" value={pending} change="awaiting votes" />
    </div>
    <div className="section-row"><div><h2>Top of the list</h2><p>Order imported from Pointercrate{vx.moves.length ? ` · ${vx.moves.length} VANTYX admin move(s) applied` : ""}.</p></div><button className="text-btn" onClick={() => go("Demonlist")}>View full list →</button></div>
    <DemonTable demons={s.demons} limit={5} onSelect={(d) => openDemon(d.key)} />
    <div className="bottom-grid">
      <div className="panel"><div className="panel-head"><div><h3>Player leaderboard</h3><p>Top players worldwide · Pointercrate</p></div><button className="text-btn" onClick={() => go("Players")}>View all →</button></div>
        {s.players.rows.slice(0, 5).map((p) => <button key={p.pcId} className="player-row link-row" onClick={() => openPlayer(p.name)}><span className="rank-cell">{String(p.rank).padStart(2, "0")}</span><span className="player-name"><span className="avatar tiny">{p.name[0]}</span><b>{p.name}</b></span><span className="country-cell">{flagOf(p.nationality?.code)} {p.nationality?.name ?? "—"}</span><span>{p.completions}</span><strong>{p.score.toFixed(0)}</strong></button>)}
      </div>
      <div className="panel progress-panel"><div className="panel-head"><div><h3>Your progress</h3><p>From your VANTYX submissions</p></div></div>
        {best ? <><div className="progress-number">{best.progress}<span>%</span></div><div className="progress-track"><div style={{ width: best.progress + "%" }} /></div><div className="progress-meta"><span>{best.levelName}</span><span>{best.status}</span></div></>
          : <p className="muted-p">No submissions yet. Submit a record or progress with video evidence to start tracking.</p>}
        <div className="mini-stats"><div><b>{mine.length}</b><span>SUBMISSIONS</span></div><div><b>{mine.filter((x) => x.status === "approved").length}</b><span>APPROVED</span></div><div><b>{mine.filter((x) => x.status === "pending").length}</b><span>PENDING</span></div></div>
      </div>
    </div>
  </>;
}

export function Demonlist() {
  const { s, openDemon, go } = useApp();
  const [q, setQ] = useState(""), [section, setSection] = useState("All"), [shown, setShown] = useState(150);
  const list = useMemo(() => s.demons.filter((d) => {
    const hay = (d.name + " " + d.creators.join(" ") + " " + d.verifier + " " + d.publisher).toLowerCase();
    const okSection = section === "All" || (section === "VANTYX" ? d.source === "vantyx" : section === "Modified" ? d.moved : d.section === section);
    return okSection && hay.includes(q.toLowerCase());
  }), [s.demons, q, section]);
  return <>
    <PageTitle eyebrow="RANKINGS / LEVELS" title="Demonlist" desc={`Pointercrate list as imported ${fmtDate(s.snap!.meta.fetchedAt)}, plus VANTYX changes.`} action={<button className="primary-btn" onClick={() => go("Community")}><Plus size={16} /> Submit a record</button>} />
    <div className="toolbar"><div className="search"><Search size={16} /><input value={q} onChange={(e) => { setQ(e.target.value); setShown(150); }} placeholder="Search demons, creators, verifiers…" /></div>
      <select value={section} onChange={(e) => { setSection(e.target.value); setShown(150); }}>{["All", "Main", "Extended", "Legacy", "Modified", "VANTYX"].map((x) => <option key={x}>{x}</option>)}</select></div>
    <DemonTable demons={list} limit={shown} showSidebar onSelect={(d) => openDemon(d.key)} />
    {list.length > shown && <div className="more-row"><button className="outline-btn" onClick={() => setShown(shown + 150)}>Show more ({list.length - shown} left)</button></div>}
  </>;
}

export function DemonModal({ demonKey, onClose }: { demonKey: string; onClose: () => void }) {
  const { s, openPlayer } = useApp();
  const d = s.allDemons.find((x) => x.key === demonKey);
  const [tab, setTab] = useState("Completions");
  if (!d) return null;
  const done = d.records.filter((r) => r.progress === 100), prog = d.records.filter((r) => r.progress < 100).sort((a, b) => b.progress - a.progress);
  const yt = ytId(d.video);
  return <Modal wide eyebrow={`#${d.position} · ${d.section.toUpperCase()} LIST`} title={d.name} onClose={onClose}>
    <div className="detail-grid">
      <div><span>PUBLISHER</span><b>{d.publisher}</b></div><div><span>VERIFIER</span><b>{d.verifier}</b></div>
      <div><span>CREATORS</span><b>{d.creators.join(", ") || "—"}</b></div><div><span>MIN. PROGRESS</span><b>{d.requirement != null ? d.requirement + "%" : "—"}</b></div>
      <div><span>LEVEL ID</span><b>{d.levelId ?? "—"}</b></div><div><span>SOURCE</span><b>{d.source === "pointercrate" ? "Pointercrate" : "VANTYX original"}</b></div>
    </div>
    <div className="badges">{d.pcPosition != null && d.pcPosition !== d.position && <Badge tone="amber">Pointercrate position: #{d.pcPosition}</Badge>}{d.rating && <Badge tone={d.rating.status === "Rated" ? "green" : d.rating.status === "Unrated" ? "amber" : "muted"}>{d.rating.status}{d.rating.tier ? ` · ${d.rating.tier}` : ""}</Badge>}</div>
    {d.video && <a className="outline-btn video-link" href={d.video} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Verification video{yt ? "" : ""}</a>}
    <Tabs items={["Completions", "Progress"]} value={tab} onChange={setTab} />
    <div className="record-list">
      {(tab === "Completions" ? done : prog).map((r, i) => <div className="record-row" key={i}>
        <button className="link" onClick={() => { onClose(); openPlayer(r.playerName); }}>{r.playerName}</button>{r.progress < 100 && <b>{r.progress}%</b>}
        <Badge tone={r.source === "vantyx" ? "accent" : "muted"}>{r.source === "vantyx" ? "VANTYX" : "PC"}</Badge>{r.video && <a href={r.video} target="_blank" rel="noreferrer"><ExternalLink size={12} /></a>}</div>)}
      {(tab === "Completions" ? done : prog).length === 0 && <div className="empty-inline">No {tab.toLowerCase()} recorded.</div>}
    </div>
  </Modal>;
}
export { Trophy };
