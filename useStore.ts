import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bridge, type AdminStatus } from "./bridge";
import { buildList, buildPlayers } from "./merge";
import type { Progress, Snapshot, SyncReport, VxState } from "./types";

export function useStore() {
  const [snap, setSnap] = useState<Snapshot | null | undefined>(undefined);
  const [vx, setVx] = useState<VxState | null>(null);
  const [admin, setAdmin] = useState<AdminStatus>({ configured: false, unlocked: false });
  const [progress, setProgress] = useState<Progress | null>(null);
  const [report, setReport] = useState<SyncReport | null>(null);
  const [syncError, setSyncError] = useState("");
  const syncing = useRef(false);
  const b = bridge();

  const sync = useCallback(async () => {
    if (!b || syncing.current) return undefined;
    syncing.current = true; setSyncError(""); setProgress({ phase: "info", done: 0, total: 0, message: "Connecting to Pointercrate…" });
    const r = await b.sync();
    syncing.current = false; setProgress(null);
    if (r.ok && r.report) { setReport(r.report); setSnap(await b.snapshot()); setVx(await b.state()); } else setSyncError(r.error || "Sync failed.");
    return r;
  }, [b]);

  useEffect(() => {
    if (!b) return;
    const off = b.onProgress(setProgress);
    (async () => {
      setVx(await b.state()); setAdmin(await b.admin.status());
      const s = await b.snapshot(); setSnap(s);
      if (!s) sync(); // first run: import the real Pointercrate data automatically
    })();
    return off;
  }, [b, sync]);

  const dispatch = useCallback(async (action: string, payload?: unknown) => {
    const r = await b!.dispatch(action, payload);
    if (r.ok && r.state) setVx(r.state);
    return r;
  }, [b]);

  const built = useMemo(() => (snap && vx ? buildList(snap, vx, true) : null), [snap, vx]);
  const demons = useMemo(() => (built ? built.demons.filter((d) => !d.hidden) : []), [built]);
  const players = useMemo(() => (snap && vx ? buildPlayers(snap, vx, demons) : { rows: [], byName: new Map() }), [snap, vx, demons]);

  return { available: !!b, snap, vx, admin, setAdmin, progress, report, syncError, sync, dispatch, allDemons: built?.demons ?? [], orphanedMoves: built?.orphanedMoves ?? 0, demons, players };
}
export type Store = ReturnType<typeof useStore>;
