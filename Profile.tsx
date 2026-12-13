import { useState } from "react";
import { Activity, Award, FileText, Globe2, Trophy } from "lucide-react";
import { Badge, Field, PageTitle, Stat, useApp } from "../ui";
import { bridge } from "../lib/bridge";
import { flagOf, fmtDate } from "../lib/merge";

export function Profile() {
  const { s, notify, openPlayer } = useApp();
  const vx = s.vx!, p = vx.profile;
  const [form, setForm] = useState({ username: p.username, country: p.country, region: p.region });
  const [statement, setStatement] = useState(""), [doc, setDoc] = useState<{ token: string; name: string } | null>(null);
  const linked = p.username ? s.players.byName.get(p.username.toLowerCase()) : undefined;
  const mine = vx.submissions.filter((x) => x.profileId === p.id);
  const app = vx.applications.find((a) => a.profileId === p.id);
  const role = vx.roles.find((r) => r.profileId === p.id);
  const save = async () => { const r = await s.dispatch("profile.update", form); notify(r.ok ? "Profile saved." : r.error || "Could not save.", r.ok ? "ok" : "err"); };
  const pick = async () => { const r = await bridge()!.pickDocument(); if (r.ok && r.token) setDoc({ token: r.token, name: r.name! }); else if (r.error) notify(r.error, "err"); };
  const apply = async () => { const r = await s.dispatch("application.create", { statement, docToken: doc?.token }); if (r.ok) { notify("Application sent. An administrator will review your document."); setDoc(null); setStatement(""); } else notify(r.error || "Could not apply.", "err"); };
  return <>
    <PageTitle eyebrow="PLAYER / PROFILE" title={p.username || "Create your profile"} desc="Your public player profile and competitive history." />
    <div className="profile-hero panel"><div className="avatar huge">{(p.username || "?")[0]}</div><div><h2>{p.username || "—"}</h2><p>{p.country || "No country set"}{p.region ? ` · ${p.region}` : ""}</p>
      <div className="profile-tags">{role && <span>{role.role.toUpperCase()}</span>}{linked && <span>POINTERCRATE #{linked.rank}</span>}<span>{mine.length} SUBMISSIONS</span></div></div></div>
    <div className="stats-grid"><Stat icon={Trophy} label="POINTERCRATE RANK" value={linked ? "#" + linked.rank : "—"} change={linked ? undefined : "No ranked player with this username"} /><Stat icon={Award} label="SCORE" value={linked ? linked.score.toFixed(2) : "—"} /><Stat icon={Activity} label="APPROVED ON VANTYX" value={mine.filter((x) => x.status === "approved").length} /><Stat icon={Globe2} label="COUNTRY" value={linked?.nationality?.code ? flagOf(linked.nationality.code) : "—"} /></div>
    {linked && <button className="text-btn" onClick={() => openPlayer(linked.name)}>Open my full stats →</button>}
    <div className="admin-grid">
      <div className="panel"><h3>Profile</h3><p className="muted-p">Use your Pointercrate username to link your ranked stats.</p>
        <Field label="USERNAME"><input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></Field>
        <Field label="COUNTRY"><input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></Field>
        <Field label="STATE / REGION"><input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} /></Field>
        <button className="primary-btn" onClick={save}>Save profile</button></div>
      <div className="panel"><h3>Administrator application</h3><p className="muted-p">Attach an accreditation document (PDF, image, DOCX or TXT, max 10 MB). An administrator reviews it before any role is granted.</p>
        {app && app.status === "pending" ? <Badge tone="amber">APPLICATION PENDING · {fmtDate(app.createdAt)}</Badge> : <>
          {app && <p className="muted-p">Last application: <Badge tone={app.status === "approved" ? "green" : "red"}>{app.status.toUpperCase()}</Badge></p>}
          <Field label="STATEMENT"><textarea rows={3} value={statement} onChange={(e) => setStatement(e.target.value)} placeholder="Why should you moderate VANTYX?" /></Field>
          <div className="doc-row"><button className="outline-btn" onClick={pick}><FileText size={14} /> {doc ? doc.name : "Attach document"}</button><button className="primary-btn" disabled={!doc || !p.username} onClick={apply}>Apply</button></div></>}
      </div>
    </div>
    <div className="panel"><h3>My records & progress</h3>
      {mine.length === 0 ? <p className="muted-p">Nothing submitted yet.</p> : mine.map((x) => <div className="queue-item" key={x.id}><div><b>{x.levelName}</b><span>{fmtDate(x.createdAt)}</span><div className="progress-track slim"><div style={{ width: x.progress + "%" }} /></div></div><b>{x.progress}%</b><Badge tone={x.status === "approved" ? "green" : x.status === "rejected" ? "red" : "amber"}>{x.status.toUpperCase()}</Badge></div>)}</div>
  </>;
}
