import type { Snapshot, SyncReport, VxState, Progress } from "./types";
export type Result<T = unknown> = { ok: boolean; error?: string; result?: T; state?: VxState };
export type AdminStatus = { configured: boolean; unlocked: boolean };
export interface VantyxBridge {
  platform: string; version: string;
  updater: {
    check(): Promise<{ ok: boolean; error?: string; version?: string }>;
    install(): Promise<{ ok: boolean; error?: string }>;
    onStatus(cb: (status: { status: string; version?: string; percent?: number; message?: string }) => void): () => void;
  };
  snapshot(): Promise<Snapshot | null>;
  sync(): Promise<{ ok: boolean; error?: string; report?: SyncReport }>;
  playerDetail(id: number): Promise<{ ok: boolean; error?: string; data?: any }>;
  onProgress(cb: (p: Progress) => void): () => void;
  state(): Promise<VxState>;
  dispatch(action: string, payload?: unknown): Promise<Result<any>>;
  pickDocument(): Promise<{ ok: boolean; error?: string; token?: string; name?: string; size?: number }>;
  openDocument(id: string): Promise<{ ok: boolean; error?: string }>;
  admin: { status(): Promise<AdminStatus>; setup(p: string): Promise<{ ok: boolean; error?: string }>; login(p: string): Promise<{ ok: boolean; error?: string }>; logout(): Promise<{ ok: boolean }> };
}
declare global { interface Window { vantyx?: VantyxBridge } }
export const bridge = () => window.vantyx;
