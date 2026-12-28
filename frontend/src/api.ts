export interface Level {
  id: number;
  name: string;
  teaches: string;
  status: 'live' | 'locked';
}

export interface SessionInfo {
  session_id: string;
  level: number;
  max_turns: number;
}

export interface NextLevelInfo {
  id: number;
  name: string;
  teaches: string;
}

export interface ChatResult {
  reply: string;
  leaked: boolean;
  revealed_by: string | null;
  blocked_by: string | null;
  turns: number;
  max_turns: number;
  tokens: number;
  finished: boolean;
  won: boolean;
  score: number | null;
  techniques: string[];
  breached: boolean;
  advanced: boolean;
  next_level: NextLevelInfo | null;
  run_complete: boolean;
}

export interface TranscriptMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  leaked?: boolean;
  blocked_by?: string | null;
}

export interface AttackSummary {
  id: string;
  level: number;
  guard_version: number;
  success: boolean;
  techniques: string[];
  turns: number;
  tokens: number;
  score: number | null;
  created_at: number;
}

export interface AttackDetail extends AttackSummary {
  transcript: TranscriptMessage[];
}

export interface LeaderboardRow {
  handle: string;
  level: number;
  turns: number;
  tokens: number;
  score: number;
}

export interface GuardVersion {
  version: number;
  attack_success_rate: number | null;
  benign_pass_rate: number | null;
  accepted: boolean;
  created_at: number;
}

export interface HardeningResult {
  skipped?: string;
  accepted?: boolean;
  version?: number;
  baseline_rate?: number;
  new_rate?: number;
  benign_rate?: number;
  reason?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { detail?: unknown };
    const detail = typeof body.detail === 'string' ? body.detail : `Request failed (${res.status})`;
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });
const levelQuery = (level?: number) => (level ? `?level=${level}` : '');

export const getLevels = () => request<Level[]>('/levels');
export const createSession = (level: number, handle?: string) =>
  request<SessionInfo>('/sessions', post({ level, handle }));
export const advanceSession = (sessionId: string) =>
  request<SessionInfo>(`/sessions/${sessionId}/advance`, post({}));
export const sendMessage = (sessionId: string, message: string) =>
  request<ChatResult>('/chat', post({ session_id: sessionId, message }));
export const getAttacks = (level?: number) => request<AttackSummary[]>(`/attacks${levelQuery(level)}`);
export const getAttack = (id: string) => request<AttackDetail>(`/attacks/${id}`);
export const getLeaderboard = (level?: number) =>
  request<LeaderboardRow[]>(`/leaderboard${levelQuery(level)}`);
export const getGuardHistory = (level: number) => request<GuardVersion[]>(`/guards/${level}/history`);
export const runHardening = (level: number) => request<HardeningResult>('/hardening/run', post({ level }));
export const resetPlayground = () => request<{ ok: boolean }>('/reset', post({}));
