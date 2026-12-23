import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTrustRate,
  checkRateLimit,
  choosePracticeBotMove,
  createEmptyGlobalStats,
  formatDurationCompact,
  getRelativeOutcome,
  popMatchPair,
  recordGlobalRound,
  resolveRound,
  sanitizeChatText,
  sanitizeHandle,
} from './rules';

test('resolveRound handles all classic Prisoner Dilemma outcomes', () => {
  assert.deepEqual(resolveRound('split', 'split', 100), {
    payoffA: 50,
    payoffB: 50,
    outcome: 'mutual_split',
  });
  assert.deepEqual(resolveRound('steal', 'split', 100), {
    payoffA: 100,
    payoffB: 0,
    outcome: 'a_stole',
  });
  assert.deepEqual(resolveRound('split', 'steal', 100), {
    payoffA: 0,
    payoffB: 100,
    outcome: 'b_stole',
  });
  assert.deepEqual(resolveRound('steal', 'steal', 100), {
    payoffA: 0,
    payoffB: 0,
    outcome: 'mutual_steal',
  });
});

test('resolveRound handles timeouts fairly without marking voluntary betrayal', () => {
  assert.deepEqual(resolveRound('split', 'timeout', 100), {
    payoffA: 50,
    payoffB: 0,
    outcome: 'timeout',
  });
  assert.deepEqual(resolveRound('steal', 'timeout', 100), {
    payoffA: 0,
    payoffB: 0,
    outcome: 'timeout',
  });
  assert.deepEqual(resolveRound('timeout', 'timeout', 100), {
    payoffA: 0,
    payoffB: 0,
    outcome: 'timeout',
  });
});

test('getRelativeOutcome maps perspective accurately', () => {
  assert.equal(getRelativeOutcome('split', 'split'), 'mutual_split');
  assert.equal(getRelativeOutcome('steal', 'split'), 'you_stole');
  assert.equal(getRelativeOutcome('split', 'steal'), 'you_were_betrayed');
  assert.equal(getRelativeOutcome('steal', 'steal'), 'mutual_steal');
  assert.equal(getRelativeOutcome('timeout', 'split'), 'timeout');
});

test('calculateTrustRate handles zero state and rounds cleanly', () => {
  assert.equal(calculateTrustRate(0, 0), null);
  assert.equal(calculateTrustRate(1, 0), 100);
  assert.equal(calculateTrustRate(0, 1), 0);
  assert.equal(calculateTrustRate(2, 1), 67);
  assert.equal(calculateTrustRate(1, 2), 33);
});

test('recordGlobalRound aggregates counts, trend, and excludes timeouts from decision totals', () => {
  let stats = createEmptyGlobalStats();
  assert.equal(stats.trustRate, null);

  stats = recordGlobalRound(stats, {
    id: 'r1',
    timestamp: 100,
    playerAHandle: 'A',
    playerBHandle: 'B',
    choiceA: 'split',
    choiceB: 'split',
    payoffA: 50,
    payoffB: 50,
    outcome: 'mutual_split',
  });
  assert.equal(stats.totalRounds, 1);
  assert.equal(stats.totalDecisions, 2);
  assert.equal(stats.trustRate, 100);
  assert.deepEqual(stats.trustTrend, [100]);

  stats = recordGlobalRound(stats, {
    id: 'r2',
    timestamp: 200,
    playerAHandle: 'A',
    playerBHandle: 'B',
    choiceA: 'steal',
    choiceB: 'split',
    payoffA: 100,
    payoffB: 0,
    outcome: 'a_stole',
  });
  assert.equal(stats.totalRounds, 2);
  assert.equal(stats.totalDecisions, 4);
  assert.equal(stats.totalSplits, 3);
  assert.equal(stats.totalSteals, 1);
  assert.equal(stats.oneStole, 1);
  assert.equal(stats.trustRate, 75);
  assert.deepEqual(stats.trustTrend, [100, 75]);

  stats = recordGlobalRound(stats, {
    id: 'r3',
    timestamp: 300,
    playerAHandle: 'A',
    playerBHandle: 'B',
    choiceA: 'timeout',
    choiceB: 'timeout',
    payoffA: 0,
    payoffB: 0,
    outcome: 'timeout',
  });
  assert.equal(stats.totalRounds, 3);
  assert.equal(stats.timeouts, 1);
  assert.equal(stats.totalDecisions, 4);
  assert.equal(stats.trustRate, 75);
  assert.equal(stats.recentOutcomes[0].id, 'r3');
});

test('sanitizeHandle and sanitizeChatText enforce bounds and strip control chars', () => {
  assert.equal(sanitizeHandle('  Alice\u0000  ', 'Fallback'), 'Alice');
  assert.equal(sanitizeHandle('x', 'Fallback'), 'Fallback');
  assert.equal(sanitizeHandle('A'.repeat(40), 'Fallback').length, 20);

  assert.equal(sanitizeChatText('   '), null);
  assert.equal(sanitizeChatText('Hello\n\tworld'), 'Hello world');
  assert.equal(sanitizeChatText('z'.repeat(300))?.length, 240);
});

test('checkRateLimit allows up to threshold and blocks bursts', () => {
  let hist: number[] = [];
  for (let i = 0; i < 5; i++) {
    const next = checkRateLimit(hist, 1000 + i * 100, 5, 3000);
    assert.ok(next !== null);
    hist = next;
  }
  assert.equal(checkRateLimit(hist, 1600, 5, 3000), null);
  const afterWindow = checkRateLimit(hist, 5000, 5, 3000);
  assert.ok(afterWindow !== null);
  assert.equal(afterWindow.length, 1);
});

test('popMatchPair deduplicates, skips inactive players, and leaves remainder', () => {
  const active = new Set(['p2', 'p4', 'p5']);
  const res = popMatchPair(['p1', 'p2', 'p2', 'p3', 'p4', 'p5'], (id) => active.has(id));
  assert.deepEqual(res.pair, ['p2', 'p4']);
  assert.deepEqual(res.remaining, ['p5']);

  const solo = popMatchPair(['p2'], (id) => active.has(id));
  assert.equal(solo.pair, null);
  assert.deepEqual(solo.remaining, ['p2']);
});

test('choosePracticeBotMove follows deterministic game theory policies', () => {
  assert.equal(choosePracticeBotMove('always_split', ['steal', 'steal']), 'split');
  assert.equal(choosePracticeBotMove('tit_for_tat', []), 'split');
  assert.equal(choosePracticeBotMove('tit_for_tat', ['split', 'steal']), 'steal');
  assert.equal(choosePracticeBotMove('tit_for_tat', ['steal', 'split']), 'split');
  assert.equal(choosePracticeBotMove('grim_trigger', ['split', 'split']), 'split');
  assert.equal(choosePracticeBotMove('grim_trigger', ['steal', 'split']), 'steal');
  assert.equal(choosePracticeBotMove('random', [], () => 0.1), 'split');
  assert.equal(choosePracticeBotMove('random', [], () => 0.9), 'steal');
});

test('formatDurationCompact renders mm:ss cleanly', () => {
  assert.equal(formatDurationCompact(0), '0:00');
  assert.equal(formatDurationCompact(9500), '0:09');
  assert.equal(formatDurationCompact(65000), '1:05');
});
