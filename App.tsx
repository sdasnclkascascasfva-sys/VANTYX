import { useCallback, useEffect, useState } from "react";
import { BarChart3, Check, ChevronDown, Globe2, LayoutDashboard, ListFilter, LockKeyhole, Moon, Palette, RefreshCw, Shield, Sun, UserRound, Users, Vote, X } from "lucide-react";
import { useStore } from "./lib/useStore";
import { AppCtx, Modal, Field } from "./ui";
import { Overview, Demonlist, DemonModal } from "./views/Lists";
import { Players, Nations, StatsViewer } from "./views/Players";
import { Community, SubmitModal } from "./views/Community";
import { Profile } from "./views/Profile";
import { Admin, AdminGate } from "./views/Admin";

const NAV = [
  { name: "Overview", icon: LayoutDashboard }, { name: "Demonlist", icon: ListFilter }, { name: "Players", icon: Users },
  { name: "Nations", icon: Globe2 }, { name: "Stats viewer", icon: BarChart3 }, { name: "Community", icon: Vote }, { name: "My profile", icon: UserRound },
];
const PRESETS = ["midnight", "graphite", "abyss", "plum"] as const;
const ACCENTS = ["#4bb8f2", "#e35d70", "#65c895", "#a78bfa", "#f0b44c", "#f472b6"];

export default function App() {
  const s = useStore();
  const [tab, setTab] = useState("Overview");
  const [notice, setNotice] = useState<{ m: string; kind: "ok" | "err" } | null>(null);
  const [demonKey, setDemonKey] = useState<string | null>(null);
  const [statsFor, setStatsFor] = useState<string>("");
  const [submit, setSubmit] = useState(false), [look, setLook] = useState(false), [gate, setGate] = useState(false);
  const [updateState, setUpdateState] = useState<{ status: string; version?: string; percent?: number; message?: string }>({ status: "idle" });
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const notify = useCallback((m: string, kind: "ok" | "err" = "ok") => setNotice({ m, kind }), []);
  useEffect(() => { if (notice?.kind === "ok") { const t = setTimeout(() => setNotice(null), 4000); return () => clearTimeout(t); } }, [notice]);
  const go = (t: string) => { setTab(t); setNotice(null); };
  useEffect(() => s.available ? window.vantyx?.updater.onStatus(setUpdateState) : undefined, [s.available]);
  const checkAppUpdate = async () => {
    setCheckingUpdate(true);
    const result = await window.vantyx?.updater.check();
    setCheckingUpdate(false);
    if (result && !result.ok) notify(result.error || "No se pudo buscar actualizaciones.", "err");
    else if (result?.ok && updateState.status === "idle") notify("Buscando actualizaciones de VANTYX…");
  };
  const theme = s.vx?.theme ?? { mode: "dark", preset: "midnight", accent: "#4bb8f2" };

  if (!s.available) return <div className="app dark boot"><div className="boot-card"><b>VANTYX needs the desktop app</b><span>Run <code>npm run dev</code> (Electron window) or install a built release. A plain browser tab cannot import Pointercrate data or store VANTYX changes.</span></div></div>;
  if (!s.snap || !s.vx) return <Boot s={s} />;

  const vx = s.vx;
  const adminTab = () => (s.admin.unlocked ? go("Administration") : setGate(true));
  const ctx = { s, notify, go, openDemon: setDemonKey, openPlayer: (n: string) => { setStatsFor(n); go("Stats viewer"); } };
  return <AppCtx.Provider value={ctx}>
    <div className={"app " + theme.mode} data-preset={theme.preset} style={{ "--accent": theme.accent } as React.CSSProperties}>
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">V</div><div><div className="brand-name">VANTYX<span>.</span></div><div className="brand-sub">THE DEMON RANKING NETWORK</div></div></div>
        <div className="side-label">WORKSPACE</div>
        <nav>{NAV.map((n) => <button key={n.name} className={"nav-item " + (tab === n.name ? "active" : "")} onClick={() => go(n.name)}><n.icon size={17} /><span>{n.name}</span>{n.name === "Demonlist" && <span className="nav-count">{s.demons.length}</span>}{n.name === "Community" && vx.submissions.some((x) => x.status === "pending") && <span className="nav-dot" />}</button>)}</nav>
        <div className="side-label admin-label">MANAGEMENT</div>
        <button className={"nav-item " + (tab === "Administration" ? "active" : "")} onClick={adminTab}><Shield size={17} /><span>Administration</span><LockKeyhole size={13} className="lock" /></button>
        <div className="sidebar-bottom"><div className="user-mini"><div className="avatar">{(s.vx.profile.username || "?")[0]}</div><div className="user-mini-info"><strong>{s.vx.profile.username || "Guest"}</strong><span>{s.admin.unlocked ? "Administrator" : "Player account"}</span></div></div>
          <div className="version">VANTYX DESKTOP <span>v0.4.2</span></div></div>
      </aside>
      <main className="main">
        <header className="topbar"><div className="breadcrumb">VANTYX <span>/</span> {tab.toUpperCase()}</div>
          <div className="top-actions"><span className="src-note">Pointercrate data · {new Date(s.snap.meta.fetchedAt).toLocaleDateString()}</span>
            <button className="primary-btn compact" onClick={async () => { const r = await s.sync(); if (r?.ok) notify("Datos actualizados correctamente. Se conservaron tus cambios de VANTYX."); else if (r?.error) notify(r.error, "err"); }} disabled={!!s.progress} title="Actualizar los datos públicos de Pointercrate"><RefreshCw size={14} className={s.progress ? "spin" : ""} />{s.progress ? "ACTUALIZANDO…" : "ACTUALIZAR DATOS"}</button>
            {updateState.status === "downloaded" ? <button className="primary-btn compact" onClick={() => window.vantyx?.updater.install()} title="Reiniciar e instalar la nueva versión"><RefreshCw size={14} />REINICIAR Y ACTUALIZAR</button> : <button className="icon-btn" onClick={checkAppUpdate} disabled={checkingUpdate || updateState.status === "downloading"} title={updateState.status === "downloading" ? `Descargando ${updateState.percent ?? 0}%` : "Buscar actualizaciones de VANTYX"}><RefreshCw size={16} className={checkingUpdate || updateState.status === "checking" || updateState.status === "downloading" ? "spin" : ""} /></button>}
            <button className="icon-btn" title="Appearance" onClick={() => setLook(true)}><Palette size={17} /></button>
            <button className="icon-btn" title="Toggle theme" onClick={() => s.dispatch("theme.set", { mode: theme.mode === "dark" ? "light" : "dark" })}>{theme.mode === "dark" ? <Sun size={17} /> : <Moon size={17} />}</button>
            <button className="profile-chip" onClick={() => go("My profile")}><div className="avatar small">{(s.vx.profile.username || "?")[0]}</div><span>{s.vx.profile.username || "Create profile"}</span><ChevronDown size={14} /></button></div></header>
        <div className="content">
          {notice && <div className={"notice " + notice.kind}><Check size={15} />{notice.m}<button onClick={() => setNotice(null)}><X size={14} /></button></div>}
          {tab === "Overview" && <Overview />}{tab === "Demonlist" && <Demonlist />}{tab === "Players" && <Players />}{tab === "Nations" && <Nations />}
          {tab === "Stats viewer" && <StatsViewer initial={statsFor} />}{tab === "Community" && <Community openSubmit={() => setSubmit(true)} />}{tab === "My profile" && <Profile />}
          {tab === "Administration" && (s.admin.unlocked ? <Admin /> : <AdminGate onDone={() => {}} />)}
        </div>
      </main>
      {demonKey && <DemonModal demonKey={demonKey} onClose={() => setDemonKey(null)} />}
      {submit && <SubmitModal onClose={() => setSubmit(false)} />}
      {gate && <Modal eyebrow="RESTRICTED AREA" title="Administrator access" onClose={() => setGate(false)}><AdminGate onDone={() => { setGate(false); go("Administration"); }} /></Modal>}
      {look && <Modal eyebrow="PERSONALIZATION" title="Appearance" onClose={() => setLook(false)}>
        <Field label="BACKGROUND PRESET"><div className="swatches">{PRESETS.map((p) => <button key={p} className={"preset " + (theme.preset === p ? "on" : "")} onClick={() => s.dispatch("theme.set", { preset: p })}>{p}</button>)}</div></Field>
        <Field label="ACCENT COLOR"><div className="swatches">{ACCENTS.map((c) => <button key={c} className={"swatch " + (theme.accent === c ? "on" : "")} style={{ background: c }} onClick={() => s.dispatch("theme.set", { accent: c })} />)}<input type="color" value={theme.accent} onChange={(e) => s.dispatch("theme.set", { accent: e.target.value })} /></div></Field>
        <Field label="MODE"><div className="swatches">{(["dark", "light"] as const).map((m) => <button key={m} className={"preset " + (theme.mode === m ? "on" : "")} onClick={() => s.dispatch("theme.set", { mode: m })}>{m}</button>)}</div></Field></Modal>}
      {s.progress && <div className="sync-toast"><RefreshCw size={13} className="spin" /> {s.progress.message}</div>}
      {updateState.status === "available" && <div className="sync-toast"><RefreshCw size={13} className="spin" /> Nueva versión {updateState.version || "disponible"}; descargando en segundo plano…</div>}
      {updateState.status === "downloading" && <div className="sync-toast"><RefreshCw size={13} className="spin" /> Descargando actualización de VANTYX: {updateState.percent ?? 0}%</div>}
      {updateState.status === "downloaded" && <div className="sync-toast">Actualización {updateState.version || "lista"} descargada. Pulsa REINICIAR Y ACTUALIZAR.</div>}
      <div className="build-state"><span className="green-dot" />POINTERCRATE IMPORT · {s.snap.meta.counts.demons} DEMONS · {s.snap.meta.counts.players} PLAYERS <span>·</span> LOCAL VANTYX LAYER</div>
    </div>
  </AppCtx.Provider>;
}

function Boot({ s }: { s: ReturnType<typeof useStore> }) {
  const p = s.progress, pct = p && p.total ? Math.round((p.done / p.total) * 100) : null;
  return <div className="app dark boot"><div className="boot-card">
    <div className="brand-mark big">V</div><b>Importing the Pointercrate Demonlist</b>
    <span>{p ? p.message : s.syncError ? "" : "Loading…"}</span>
    {p && <div className="progress-track"><div style={{ width: (pct ?? 8) + "%" }} /></div>}
    {s.syncError && <><span className="err-text">{s.syncError}</span><button className="primary-btn" onClick={s.sync}>Try again</button></>}
    <small>First launch downloads the public list, players and records (takes a few minutes; requests are throttled to be polite to Pointercrate).</small>
  </div></div>;
}
