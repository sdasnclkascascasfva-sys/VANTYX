import { createContext, useContext, type ReactNode } from "react";
import { X, Image as ImageIcon, ArrowUpRight } from "lucide-react";
import type { Store } from "./lib/useStore";
import type { Demon } from "./lib/types";

export type Ctx = { s: Store; notify: (m: string, kind?: "ok" | "err") => void; openDemon: (key: string) => void; openPlayer: (name: string) => void; go: (tab: string) => void };
export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

export const Stat = ({ icon: Icon, label, value, change }: { icon: any; label: string; value: string | number; change?: string }) => (
  <div className="stat-card"><div className="stat-top"><span>{label}</span><Icon size={16} /></div><strong>{value}</strong>{change && <small>{change}</small>}</div>
);
export const PageTitle = ({ eyebrow, title, desc, action }: { eyebrow: string; title: string; desc: string; action?: ReactNode }) => (
  <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>{action}</div>
);
export const Modal = ({ eyebrow, title, onClose, children, wide }: { eyebrow: string; title: string; onClose: () => void; children: ReactNode; wide?: boolean }) => (
  <div className="modal-backdrop" onClick={onClose}><div className={"modal" + (wide ? " wide-modal" : "")} onClick={(e) => e.stopPropagation()}>
    <div className="modal-head"><div><div className="eyebrow">{eyebrow}</div><h2>{title}</h2></div><button className="icon-btn" onClick={onClose}><X size={18} /></button></div>{children}
  </div></div>
);
export const Field = ({ label, children }: { label: string; children: ReactNode }) => <div className="field"><label>{label}</label>{children}</div>;
export const Badge = ({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "accent" | "green" | "amber" | "red" }) => <span className={"badge " + tone}>{children}</span>;
export const Empty = ({ icon: Icon, title, text }: { icon: any; title: string; text: string }) => <div className="empty-state"><Icon size={34} /><b>{title}</b><span>{text}</span></div>;
export const Tabs = ({ items, value, onChange }: { items: string[]; value: string; onChange: (v: string) => void }) => (
  <div className="tabs">{items.map((i) => <button key={i} className={i === value ? "selected" : ""} onClick={() => onChange(i)}>{i}</button>)}</div>
);
export const SourceBadge = ({ d }: { d: Demon }) => d.source === "vantyx" ? <Badge tone="accent">VANTYX</Badge> : <Badge>POINTERCRATE</Badge>;

export function DemonTable({ demons, onSelect, limit, showSidebar = false }: { demons: Demon[]; onSelect: (d: Demon) => void; limit?: number; showSidebar?: boolean }) {
  const shown = limit ? demons.slice(0, limit) : demons;
  const imageUrl = (value: string | null) => {
    if (!value) return null;
    if (/^https?:\/\//i.test(value)) return value;
    if (value.startsWith("/")) return `https://pointercrate.com${value}`;
    return null;
  };
  return (
    <div className={"demon-list-layout" + (showSidebar ? " with-list-sidebar" : "")}>
      <div className="demon-cards" aria-label="Demon rankings">
        {shown.map((d) => {
          const thumb = imageUrl(d.thumbnail);
          const completed = d.records.filter((r) => r.progress === 100).length;
          return <button className="demon-card" key={d.key} onClick={() => onSelect(d)}>
            <span className="demon-thumb">{thumb ? <img src={thumb} alt={`${d.name} level thumbnail`} loading="lazy" onError={(e) => { const parent = e.currentTarget.parentElement; e.currentTarget.remove(); parent?.setAttribute("data-failed", "true"); }} /> : <span className="thumb-fallback"><ImageIcon size={22} /><small>NO PREVIEW</small></span>}</span>
            <span className="demon-rank">{String(d.position).padStart(2, "0")}<small>RANK</small></span>
            <span className="demon-card-main"><b className="demon-title">{d.name}{d.rating && <i className={"rate-dot " + d.rating.status.toLowerCase()} title={d.rating.status} />}</b>
              <span className="demon-meta">by {d.creators.join(", ") || d.publisher || "Unknown creator"}</span>
              <span className="demon-meta">Verified by {d.verifier || "—"}</span>
            </span>
            <span className="demon-card-facts"><span><small>LIST</small><b>{d.section}</b></span><span><small>REQUIRED</small><b>{d.requirement != null ? `${d.requirement}%` : "—"}</b></span><span><small>COMPLETIONS</small><b>{completed.toLocaleString()}</b></span></span>
            <span className="demon-card-source">{d.source === "pointercrate" ? "POINTERCRATE" : "VANTYX"}{d.moved && d.pcPosition != null && <small>PC #{d.pcPosition}</small>}</span>
            <ArrowUpRight className="demon-open-icon" size={17} />
          </button>;
        })}
        {shown.length === 0 && <div className="empty-inline">No demons match your search.</div>}
      </div>
      {showSidebar && <aside className="list-info-sidebar">
        <section><div className="list-side-kicker">VANTYX NETWORK</div><h3>About the list</h3><p>Rankings are imported from Pointercrate. VANTYX administrative changes are layered on top and kept separately.</p></section>
        <section><h4>LIST EDITORS</h4><p>Official editor information is not included in this local data package.</p></section>
        <section><h4>LIST HELPERS</h4><p>Community and verification roles are managed through VANTYX administration.</p></section>
        <section><h4>GUIDELINES</h4><p>Level positions, creators, verifiers and requirements are shown from the imported source data. Point totals are not included in the imported schema and are never fabricated.</p></section>
        <div className="list-side-foot">SOURCE: POINTERCRATE API<br/>LOCAL LAYER: VANTYX</div>
      </aside>}
    </div>
  );
}
