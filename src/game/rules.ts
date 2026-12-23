import type {
  Choice,
  GlobalStats,
  OutcomeKind,
  PracticeBotStrategy,
  RecentOutcome,
  ResolvedChoice,
} from '../shared/protocol';

export const DEFAULT_POT = 100;
export const ROUND_DURATION_MS = 45_000;
export const MAX_HANDLE_LENGTH = 20;
export const MAX_CHAT_LENGTH = 240;
export const MAX_RECENT_OUTCOMES = 24;
export const MAX_TREND_POINTS = 20;
export const MAX_GLOBAL_CHAT = 60;
export const MAX_MATCH_CHAT = 100;

export const QUICK_PROMPTS = [
  "Let's both split.",
  "I'm locking Split.",
  'What is your trust score?',
  'Prove it in round one.',
  'Mutual trust pays best.',
] as const;

export interface PayoffResult {
  payoffA: number;
  payoffB: number;
  outcome: OutcomeKind;
}

/**
 * Resolves a single Split or Steal round between player A and player B.
 * - Both split: 50 / 50
 * - One steals, one splits: 100 / 0
 * - Both steal: 0 / 0
 * - Either times out: timed-out player receives 0; a player who locked Split
 *   receives half the pot (50) and Steal receives 0 if the opponent vanished,
 *   keeping timeouts distinct from voluntary betrayal.
 */
export function resolveRound(
  choiceA: ResolvedChoice,
  choiceB: ResolvedChoice,
  pot: number = DEFAULT_POT,
): PayoffResult {
  const half = Math.round(pot / 2);

  if (choiceA === 'timeout' || choiceB === 'timeout') {
    return {
      payoffA: choiceA === 'split' ? half : 0,
      payoffB: choiceB === 'split' ? half : 0,
      outcome: 'timeout',
    };
  }

  if (choiceA === 'split' && choiceB === 'split') {
    return { payoffA: half, payoffB: half, outcome: 'mutual_split' };
  }

  if (choiceA === 'steal' && choiceB === 'split') {
    return { payoffA: pot, payoffB: 0, outcome: 'a_stole' };
  }

  if (choiceA === 'split' && choiceB === 'steal') {
    return { payoffA: 0, payoffB: pot, outcome: 'b_stole' };
  }

  return { payoffA: 0, payoffB: 0, outcome: 'mutual_steal' };
}

/**
 * Maps an authoritative round outcome to a player-relative outcome label.
 */
export function getRelativeOutcome(
  myChoice: ResolvedChoice,
  opponentChoice: ResolvedChoice,
): 'mutual_split' | 'you_stole' | 'you_were_betrayed' | 'mutual_steal' | 'timeout' {
  if (myChoice === 'timeout' || opponentChoice === 'timeout') {
    return 'timeout';
  }
  if (myChoice === 'split' && opponentChoice === 'split') {
    return 'mutual_split';
  }
  if (myChoice === 'steal' && opponentChoice === 'split') {
    return 'you_stole';
  }
  if (myChoice === 'split' && opponentChoice === 'steal') {
    return 'you_were_betrayed';
  }
  return 'mutual_steal';
}

/**
 * Computes percentage cooperation rate (0-100 rounded) or null when there are no decisions.
 */
export function calculateTrustRate(splits: number, steals: number): number | null {
  const total = splits + steals;
  if (total <= 0) {
    return null;
  }
  return Math.round((splits / total) * 100);
}

/**
 * Returns a fresh empty GlobalStats record with zero fake or seeded values.
 */
export function createEmptyGlobalStats(): GlobalStats {
  return {
    totalRounds: 0,
    totalDecisions: 0,
    totalSplits: 0,
    totalSteals: 0,
    mutualSplits: 0,
    mutualSteals: 0,
    oneStole: 0,
    timeouts: 0,
    trustRate: null,
    recentOutcomes: [],
    trustTrend: [],
    onlineCount: 0,
    queueCount: 0,
    activeMatchCount: 0,
  };
}

/**
 * Applies a completed round to global stats immutably and returns the updated object.
 */
export function recordGlobalRound(
  current: GlobalStats,
  entry: RecentOutcome,
): GlobalStats {
  const addedSplits =
    (entry.choiceA === 'split' ? 1 : 0) + (entry.choiceB === 'split' ? 1 : 0);
  const addedSteals =
    (entry.choiceA === 'steal' ? 1 : 0) + (entry.choiceB === 'steal' ? 1 : 0);

  const totalRounds = current.totalRounds + 1;
  const totalSplits = current.totalSplits + addedSplits;
  const totalSteals = current.totalSteals + addedSteals;
  const totalDecisions = totalSplits + totalSteals;

  const mutualSplits = current.mutualSplits + (entry.outcome === 'mutual_split' ? 1 : 0);
  const mutualSteals = current.mutualSteals + (entry.outcome === 'mutual_steal' ? 1 : 0);
  const oneStole =
    current.oneStole + (entry.outcome === 'a_stole' || entry.outcome === 'b_stole' ? 1 : 0);
  const timeouts = current.timeouts + (entry.outcome === 'timeout' ? 1 : 0);

  const trustRate = calculateTrustRate(totalSplits, totalSteals);
  const recentOutcomes = [entry, ...current.recentOutcomes].slice(0, MAX_RECENT_OUTCOMES);
  const trustTrend =
    trustRate !== null
      ? [...current.trustTrend, trustRate].slice(-MAX_TREND_POINTS)
      : current.trustTrend;

  return {
    ...current,
    totalRounds,
    totalDecisions,
    totalSplits,
    totalSteals,
    mutualSplits,
    mutualSteals,
    oneStole,
    timeouts,
    trustRate,
    recentOutcomes,
    trustTrend,
  };
}

/**
 * Cleans user-submitted display handles to safe printable text.
 */
export function sanitizeHandle(raw: unknown, fallback: string = 'Player'): string {
  if (typeof raw !== 'string') {
    return fallback;
  }
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, MAX_HANDLE_LENGTH);

  return cleaned.length >= 2 ? cleaned : fallback;
}

/**
 * Validates and trims a chat message; returns null if empty or invalid.
 */
export function sanitizeChatText(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, MAX_CHAT_LENGTH);

  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Simple sliding-window rate limiter check.
 * Returns updated timestamps if allowed, or null if rate-limited.
 */
export function checkRateLimit(
  history: number[],
  now: number,
  maxEvents: number = 5,
  windowMs: number = 3000,
): number[] | null {
  const active = history.filter((ts) => now - ts < windowMs);
  if (active.length >= maxEvents) {
    return null;
  }
  return [...active, now];
}

/**
 * Picks two distinct queued player IDs from a FIFO matchmaking queue.
 * Skips invalid or disconnected IDs using the provided active predicate.
 */
export function popMatchPair(
  queue: string[],
  isActive: (id: string) => boolean,
): { pair: [string, string] | null; remaining: string[] } {
  const valid = queue.filter((id, idx) => isActive(id) && queue.indexOf(id) === idx);
  if (valid.length < 2) {
    return { pair: null, remaining: valid };
  }
  return {
    pair: [valid[0], valid[1]],
    remaining: valid.slice(2),
  };
}

/**
 * Deterministic solo practice bot decision engine.
 * Used exclusively in explicitly labeled unranked Solo Practice mode.
 */
export function choosePracticeBotMove(
  strategy: PracticeBotStrategy,
  opponentHistory: Choice[],
  rng: () => number = Math.random,
): Choice {
  switch (strategy) {
    case 'always_split':
      return 'split';
    case 'tit_for_tat':
      return opponentHistory.length === 0
        ? 'split'
        : opponentHistory[opponentHistory.length - 1];
    case 'grim_trigger':
      return opponentHistory.includes('steal') ? 'steal' : 'split';
    case 'random':
    default:
      return rng() < 0.55 ? 'split' : 'steal';
  }
}

export function generateDefaultHandle(seedNum?: number): string {
  const names = [
    'Stranger', 'Doodle Fox', 'Paper Cat', 'Lucky Frog', 'Ink Owl',
    'Sunny Duck', 'Chalk Bear', 'Sketch Bug', 'Mint Squid', 'Pencil Bat',
    'Warm Toast', 'Blue Jay', 'Tiny Crab', 'Wavy Fish', 'Paper Moth',
    'Cozy Goat', 'Happy Seal', 'Dotty Moth',
  ];
  const index =
    typeof seedNum === 'number'
      ? Math.abs(Math.floor(seedNum)) % names.length
      : Math.floor(Math.random() * names.length);
  const tag =
    typeof seedNum === 'number'
      ? String((Math.abs(Math.floor(seedNum)) % 90) + 10)
      : String(Math.floor(Math.random() * 90) + 10);
  return `${names[index]} #${tag}`;
}

export function formatDurationCompact(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getOutcomeDescription(outcome: OutcomeKind): string {
  switch (outcome) {
    case 'mutual_split':
      return 'Mutual Split';
    case 'a_stole':
    case 'b_stole':
      return 'One Stole';
    case 'mutual_steal':
      return 'Mutual Steal';
    case 'timeout':
      return 'Timed Out';
  }
}
