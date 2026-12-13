import { useState } from "react";
import { Check, CircleHelp, Plus, ThumbsDown, ThumbsUp, Users } from "lucide-react";
import { Badge, Empty, Field, Modal, PageTitle, useApp } from "../ui";
import { tally, fmtDate } from "../lib/merge";

export function SubmitModal({ onClose }: { onClose: () => void }) {
  const { s, notify } = useApp();
  const [level, setLevel] = useState(""), [progress, setProgress] = useState("100"), [url, setUrl] = useState(""), [notes, setNotes] = useState("");
  const match = s.demons.find((d) => d.name.toLowerCase() === level.trim().toLowerCase());
  const send = async () => {
    const r = await s.dispatch("submission.create", { levelName: match?.name ?? level, demonKey: match?.key, progress: Number(progress), evidenceUrl: url, notes });
    if (r.ok) { notify("Submission sent for community review."); onClose(); } else notify(r.error || "Could not submit.", "err");
  };
  return <Modal eyebrow="COMMUNITY SUBMISSION" title="Submit a record" onClose={onClose}>
    <p>Submit a completion (100%) or progress (1–99%) with public video evidence for community review.</p>
    <Field label="LEVEL NAME"><input list="demon-names" value={level} onChange={(e) => setLevel(e.target.value)} placeholder="Start typing a demon…" /><datalist id="demon-names">{s.demons.slice(0, 600).map((d) => <option key={d.key} value={d.name} />)}</datalist></Field>
    {level && <small className="muted-p">{match ? `Matches list position #${match.position}` : "Not on the list — it will be reviewed as an unlisted level."}</small>}
    <Field label="PROGRESS %"><input type="number" min={1} max={100} value={progress} onChange={(e) => setProgress(e.target.value)} /></Field>
    <Field label="VIDEO EVIDENCE URL (https)"><input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://youtube.com/…" /></Field>
    <Field label="NOTES (OPTIONAL)"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} /></Field>
    <div className="modal-note"><CircleHelp size={15} /> Voting is advisory: once quorum is reached an administrator makes the final decision.</div>
    <button className="primary-btn full" onClick={send}>Send for community review →</button>
  </Modal>;
}

export function Community({ openSubmit }: { openSubmit: () => void }) {
  const { s, notify } = useApp();
  const vx = s.vx!;
  const vote = async (id: string, v: boolean) => { const r = await s.dispatch("vote.cast", { submissionId: id, vote: v }); notify(r.ok ? "Vote recorded." : r.error || "Vote failed.", r.ok ? "ok" : "err"); };
  return <>
    <PageTitle eyebrow="COMMUNITY / VERIFICATION" title="Community review" desc={`A submission needs ${vx.settings.quorum} votes and ${Math.round(vx.settings.threshold * 100)}% approval to be community-approved. Administrators make the final call.`} action={<button className="primary-btn" onClick={openSubmit}><Plus size={16} /> Submit a record</button>} />
    {vx.submissions.length === 0 ? <Empty icon={Users} title="No submissions yet" text="Records and progress submitted through VANTYX appear here for community voting." /> :
      <div className="panel table-panel">{vx.submissions.map((x) => {
        const t = tally(x, vx), mine = x.profileId === vx.profile.id, voted = vx.votes.some((v) => v.submissionId === x.id && v.voterId === vx.profile.id);
        return <div className="queue-row" key={x.id}>
          <div><b>{x.levelName} — {x.progress}%</b><small>{x.playerName} · {fmtDate(x.createdAt)} · <a href={x.evidenceUrl} target="_blank" rel="noreferrer">evidence</a></small>{x.notes && <small>{x.notes}</small>}</div>
          <div className="tally"><span>{t.yes} ✓ · {t.no} ✗</span><small>{t.total}/{t.quorum} votes · {t.verdict.replace("-", " ")}</small></div>
          <div className="row-actions">{x.status === "pending" ? (mine ? <Badge>YOURS</Badge> : voted ? <Badge tone="green"><Check size={10} /> VOTED</Badge> : <><button className="outline-btn small-btn" onClick={() => vote(x.id, true)}><ThumbsUp size={12} /> Valid</button><button className="outline-btn small-btn" onClick={() => vote(x.id, false)}><ThumbsDown size={12} /> Invalid</button></>) : <Badge tone={x.status === "approved" ? "green" : "red"}>{x.status.toUpperCase()}</Badge>}</div></div>;
      })}</div>}
    <p className="foot-note">Desktop mode stores one local profile, so a single device cannot reach quorum alone. Multi-user voting requires the Supabase backend (schema included).</p>
  </>;
}
