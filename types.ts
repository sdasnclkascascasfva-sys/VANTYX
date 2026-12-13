export type PcPerson = { pcId: number; name: string } | null;
export type PcRecord = { pcId: number; progress: number; video: string | null; playerPcId: number | null; playerName: string };
export type PcDemon = {
  pcId: number; key: string; position: number; name: string; requirement: number | null; video: string | null; thumbnail: string | null;
  levelId: number | null; publisher: PcPerson; verifier: PcPerson; creators: PcPerson[]; section: "main" | "extended" | "legacy"; records: PcRecord[];
};
export type PcNationality = { code: string | null; name: string | null; subdivision: { code: string | null; name: string | null } | null } | null;
export type PcPlayer = { pcId: number; name: string; rank: number; score: number; nationality: PcNationality; banned: boolean };
export type PcNation = { code: string | null; name: string | null; rank: number; score: number };
export type Snapshot = {
  meta: { source: "pointercrate"; origin: string; fetchedAt: string; listSize: number | null; extendedListSize: number | null; counts: { demons: number; players: number; nations: number; records: number } };
  demons: PcDemon[]; players: PcPlayer[]; nations: PcNation[];
};

export type Rating = { status: "Rated" | "Unrated" | "Pending"; tier: string; note: string; at: string };
export type Move = { id: string; key: string; position: number; reason: string; at: string };
export type CustomDemon = { key: string; name: string; creator: string; verifier: string; video: string; levelId: string; createdAt: string };
export type Submission = { id: string; profileId: string; playerName: string; demonKey: string | null; levelName: string; progress: number; evidenceUrl: string; notes: string; status: "pending" | "approved" | "rejected"; createdAt: string; resolutionNote?: string };
export type Vote = { id: string; submissionId: string; voterId: string; vote: boolean; comment: string; at: string };
export type Application = { id: string; profileId: string; username: string; statement: string; document: { name: string; size: number }; status: "pending" | "approved" | "rejected"; createdAt: string; grantedRole?: string; reviewNote?: string };
export type AuditEntry = { id: string; at: string; action: string; target: string | null; detail: unknown };
export type VxState = {
  profile: { id: string; username: string; country: string; region: string };
  theme: { mode: "dark" | "light"; preset: "midnight" | "graphite" | "abyss" | "plum"; accent: string };
  settings: { quorum: number; threshold: number };
  moves: Move[]; overrides: Record<string, { rating?: Rating; hidden?: boolean }>; customDemons: CustomDemon[];
  submissions: Submission[]; votes: Vote[]; applications: Application[]; roles: { profileId: string; role: string }[];
  audit: AuditEntry[]; syncHistory: { at: string; counts: Snapshot["meta"]["counts"]; added: number; removed: number; moved: number }[];
};

export type ListRecord = { progress: number; video: string | null; playerName: string; source: "pointercrate" | "vantyx" };
export type Demon = {
  key: string; source: "pointercrate" | "vantyx"; position: number; pcPosition: number | null; name: string; thumbnail: string | null;
  requirement: number | null; video: string | null; levelId: string | number | null;
  publisher: string; verifier: string; creators: string[];
  section: "Main" | "Extended" | "Legacy"; rating: Rating | null; hidden: boolean; records: ListRecord[]; moved: boolean;
};
export type Tally = { yes: number; no: number; total: number; quorum: number; reached: boolean; verdict: "collecting" | "community-approved" | "community-rejected" };
export type SyncReport = { at: string; counts: Snapshot["meta"]["counts"]; first: boolean; demonsAdded: number; demonsRemoved: number; demonsMoved: number; playersAdded: number; orphanedMoves?: number; changes: { type: string; name?: string; from?: unknown; to?: unknown; position?: number }[] };
export type Progress = { phase: string; done: number; total: number; message: string };
