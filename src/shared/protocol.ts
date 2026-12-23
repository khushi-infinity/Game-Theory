export type Choice = 'split' | 'steal';
export type ResolvedChoice = Choice | 'timeout';

export type OutcomeKind =
  | 'mutual_split'
  | 'mutual_steal'
  | 'a_stole'
  | 'b_stole'
  | 'timeout';

export type ArenaPhase = 'idle' | 'queued' | 'negotiating' | 'reveal';

export type PracticeBotStrategy = 'tit_for_tat' | 'always_split' | 'grim_trigger' | 'random';

export interface PlayerSummary {
  id: string;
  handle: string;
  splits: number;
  steals: number;
  points: number;
  trustRate: number | null; // null if 0 completed decisions
}

export interface RecentOutcome {
  id: string;
  timestamp: number;
  playerAHandle: string;
  playerBHandle: string;
  choiceA: ResolvedChoice;
  choiceB: ResolvedChoice;
  payoffA: number;
  payoffB: number;
  outcome: OutcomeKind;
}

export interface GlobalStats {
  totalRounds: number;
  totalDecisions: number;
  totalSplits: number;
  totalSteals: number;
  mutualSplits: number;
  mutualSteals: number;
  oneStole: number;
  timeouts: number;
  trustRate: number | null; // 0-100 rounded, null if no decisions
  recentOutcomes: RecentOutcome[];
  trustTrend: number[]; // recent rolling trust percentages (oldest -> newest)
  onlineCount: number;
  queueCount: number;
  activeMatchCount: number;
}

export interface ChatMessage {
  id: string;
  channel: 'match' | 'global';
  senderId: string;
  senderHandle: string;
  senderTrustRate: number | null;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface MatchOpponentState {
  id: string;
  handle: string;
  trustRate: number | null;
  hasLocked: boolean;
  wantsRematch: boolean;
  connected: boolean;
}

export interface RoundReveal {
  roundNumber: number;
  pot: number;
  myChoice: ResolvedChoice;
  opponentChoice: ResolvedChoice;
  myPayoff: number;
  opponentPayoff: number;
  outcome: 'mutual_split' | 'you_stole' | 'you_were_betrayed' | 'mutual_steal' | 'timeout';
  globalTrustAfter: number | null;
  isPractice: boolean;
}

export interface ActiveMatchState {
  roomId: string;
  roundNumber: number;
  pot: number;
  phase: 'negotiating' | 'reveal';
  deadlineAt: number; // epoch ms
  durationMs: number;
  opponent: MatchOpponentState;
  myChoice: Choice | null;
  myPoints: number;
  opponentPoints: number;
  wantsRematch: boolean;
  reveal: RoundReveal | null;
  isPractice: boolean;
  practiceStrategy?: PracticeBotStrategy;
}

// Client -> Server WebSocket messages
export type ClientMessage =
  | { type: 'set_handle'; handle: string }
  | { type: 'join_queue' }
  | { type: 'leave_queue' }
  | { type: 'submit_move'; roomId: string; roundNumber: number; choice: Choice }
  | { type: 'chat_send'; channel: 'match' | 'global'; roomId?: string; text: string }
  | { type: 'request_rematch'; roomId: string }
  | { type: 'leave_match'; roomId: string }
  | { type: 'sync_state' }
  | { type: 'ping' };

// Server -> Client WebSocket messages
export type ServerMessage =
  | {
      type: 'welcome';
      player: PlayerSummary;
      stats: GlobalStats;
      globalChat: ChatMessage[];
      queueJoinedAt: number | null;
    }
  | { type: 'player_updated'; player: PlayerSummary }
  | { type: 'stats_updated'; stats: GlobalStats }
  | { type: 'queue_status'; queued: boolean; queueJoinedAt: number | null; queueCount: number }
  | { type: 'match_started'; match: ActiveMatchState; matchChat: ChatMessage[] }
  | { type: 'match_updated'; match: ActiveMatchState }
  | { type: 'match_closed'; reason: string }
  | { type: 'chat_message'; message: ChatMessage }
  | { type: 'error'; message: string }
  | { type: 'pong' };
