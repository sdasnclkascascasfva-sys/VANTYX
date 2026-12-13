import type { Demon, ListRecord, PcPlayer, Snapshot, Submission, Tally, VxState } from "./types";

/**
 * Effective list = Pointercrate order (source layer) + VANTYX admin moves replayed in order (VANTYX layer).
 * Because moves are an operation log keyed by demon, a fresh Pointercrate sync only changes the *base*
 * order; admin moves are replayed on top and never overwritten. Moves for demons that left the list are
 * reported as orphaned instead of being silently dropped.
 */
export function buildList(snap: Snapshot, vx: VxState, includeHidden = false): { demons: Demon[]; orphanedMoves: number } {
  const approved = vx.submissions.filter((s) => s.status === "approved");
  const base: Demon[] = snap.demons.map((d) => ({
    key: d.key, source: "pointercrate", position: d.position, pcPosition: d.position, name: d.name, requirement: d.requirement,
    video: d.video, thumbnail: d.thumbnail, levelId: d.levelId, publisher: d.publisher?.name ?? "—", verifier: d.verifier?.name ?? "—",
    creators: d.creators.filter(Boolean).map((c) => c!.name), section: "Main", rating: null, hidden: false, moved: false,
    records: d.records.map((r): ListRecord => ({ progress: r.progress, video: r.video, playerName: r.playerName, source: "pointercrate" })),
  }));
  const custom: Demon[] = vx.customDemons.map((c) => ({
    key: c.key, source: "vantyx", position: 0, pcPosition: null, name: c.name, thumbnail: null, requirement: null, video: c.video || null, levelId: c.levelId || null,
    publisher: c.creator || "—", verifier: c.verifier || "—", creators: c.creator ? [c.creator] : [], section: "Main", rating: null, hidden: false, moved: false, records: [],
  }));
  let order = [...base, ...custom];
  const present = new Set(order.map((d) => d.key));
  let orphanedMoves = 0;
  const moved = new Set<string>();
  for (const m of vx.moves) {
    if (!present.has(m.key)) { orphanedMoves++; continue; }
    const from = order.findIndex((d) => d.key === m.key);
    const [item] = order.splice(from, 1);
    order.splice(Math.min(Math.max(m.position - 1, 0), order.length), 0, item);
    moved.add(m.key);
  }
  const { listSize, extendedListSize } = snap.meta;
  order = order.map((d, i) => {
    const position = i + 1, ov = vx.overrides[d.key];
    const section = listSize && position <= listSize ? "Main" : extendedListSize && position <= extendedListSize ? "Extended" : "Legacy";
    const extra = approved.filter((s) => (s.demonKey ? s.demonKey === d.key : s.levelName.toLowerCase() === d.name.toLowerCase()))
      .map((s): ListRecord => ({ progress: s.progress, video: s.evidenceUrl, playerName: s.playerName, source: "vantyx" }));
    return { ...d, position, section, rating: ov?.rating ?? null, hidden: !!ov?.hidden, moved: moved.has(d.key) || (d.pcPosition != null && d.pcPosition !== position), records: [...d.records, ...extra] };
  });
  return { demons: includeHidden ? order : order.filter((d) => !d.hidden), orphanedMoves };
}

export function tally(s: Submission, vx: VxState): Tally {
  const votes = vx.votes.filter((v) => v.submissionId === s.id);
  const yes = votes.filter((v) => v.vote).length, no = votes.length - yes, total = votes.length, quorum = vx.settings.quorum;
  const reached = total >= quorum;
  const verdict = !reached ? "collecting" : yes / total >= vx.settings.threshold ? "community-approved" : "community-rejected";
  return { yes, no, total, quorum, reached, verdict };
}

export type PlayerRow = PcPlayer & { completions: number; verified: number; vxApproved: number; hardest: Demon | null };
export function buildPlayers(snap: Snapshot, vx: VxState, demons: Demon[]): { rows: PlayerRow[]; byName: Map<string, PlayerRow> } {
  const completions = new Map<string, number>(), hardest = new Map<string, Demon>(), verified = new Map<string, number>(), vxCount = new Map<string, number>();
  const low = (n: string) => n.toLowerCase();
  const touch = (name: string, d: Demon) => { const k = low(name); const h = hardest.get(k); if (!h || d.position < h.position) hardest.set(k, d); };
  for (const d of demons) {
    for (const r of d.records) if (r.progress === 100) { completions.set(low(r.playerName), (completions.get(low(r.playerName)) ?? 0) + 1); touch(r.playerName, d); if (r.source === "vantyx") vxCount.set(low(r.playerName), (vxCount.get(low(r.playerName)) ?? 0) + 1); }
    if (d.verifier !== "—") { verified.set(low(d.verifier), (verified.get(low(d.verifier)) ?? 0) + 1); touch(d.verifier, d); }
  }
  const rows = snap.players.map((p) => ({ ...p, completions: completions.get(low(p.name)) ?? 0, verified: verified.get(low(p.name)) ?? 0, vxApproved: vxCount.get(low(p.name)) ?? 0, hardest: hardest.get(low(p.name)) ?? null }));
  return { rows, byName: new Map(rows.map((r) => [low(r.name), r])) };
}

export const flagOf = (code?: string | null) => (code && /^[A-Za-z]{2}$/.test(code) ? String.fromCodePoint(...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : "🏳️");
export const fmtDate = (iso?: string) => (iso ? new Date(iso).toLocaleString() : "—");
export const ytId = (url: string | null) => { try { const u = new URL(url || ""); return u.hostname.includes("youtu.be") ? u.pathname.slice(1) : u.searchParams.get("v"); } catch { return null; } };
