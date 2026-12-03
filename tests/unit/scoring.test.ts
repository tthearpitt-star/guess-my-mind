import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, resolveRules, verdictFor } from '../../shared/constants/index.ts';
import type { ChoiceIndex } from '../../shared/types/index.ts';
import { applyEvents, scoreRound, type ScoringSubmission } from '../../server/src/game/scoring.ts';

const sub = (choice: ChoiceIndex | null, elapsedMs = 5000): ScoringSubmission => ({ choice, explanation: '', elapsedMs });
const classic = resolveRules(DEFAULT_SETTINGS, null);
const sum = (events: { points: number }[]) => events.reduce((s, e) => s + e.points, 0);

function score(rules = classic, a: ChoiceIndex | null = 1, b: ChoiceIndex | null = 1, opts: { streak?: number; trivia?: ChoiceIndex | null; ea?: number; eb?: number } = {}) {
  return scoreRound({
    rules,
    playerIds: ['a', 'b'],
    submissions: { a: sub(a, opts.ea), b: sub(b, opts.eb) },
    canonical: { a: a === null ? null : `choice:${a}`, b: b === null ? null : `choice:${b}` },
    triviaAnswerIndex: opts.trivia ?? null,
    streakBefore: opts.streak ?? 0,
  });
}

describe('scoreRound (shared Sync Score)', () => {
  it('awards match points when both pick the same answer', () => {
    const r = score(classic, 2, 2);
    expect(r.matched).toBe(true);
    expect(sum(r.events)).toBe(10);
    expect(r.streak).toBe(1);
  });

  it('gives nothing (and no penalty) for different answers', () => {
    const r = score(classic, 0, 3, { streak: 4 });
    expect(r.matched).toBe(false);
    expect(r.events).toHaveLength(0);
    expect(r.streak).toBe(0);
  });

  it('adds growing streak bonuses, capped', () => {
    expect(sum(score(classic, 1, 1, { streak: 1 }).events)).toBe(12);
    expect(sum(score(classic, 1, 1, { streak: 2 }).events)).toBe(14);
    expect(sum(score(classic, 1, 1, { streak: 20 }).events)).toBe(20);
  });

  it('compares the meaning of an answer, not the button (who-questions)', () => {
    const r = scoreRound({
      rules: classic,
      playerIds: ['a', 'b'],
      submissions: { a: sub(0), b: sub(1) },
      canonical: { a: 'person:a', b: 'person:a' },
      triviaAnswerIndex: null,
      streakBefore: 0,
    });
    expect(r.matched).toBe(true);
  });

  it('handles double or nothing wins and losses', () => {
    const rules = resolveRules(DEFAULT_SETTINGS, 'double_or_nothing');
    expect(sum(score(rules, 1, 1).events)).toBe(20);
    expect(score(rules, 1, 2).events[0]!.points).toBe(-5);
  });

  it('triples the final sync', () => {
    const rules = resolveRules(DEFAULT_SETTINGS, 'final_battle');
    expect(sum(score(rules, 3, 3).events)).toBe(30);
  });

  it('adds a speed bonus when both match fast', () => {
    const rules = resolveRules({ ...DEFAULT_SETTINGS, mode: 'speed' }, null);
    expect(rules.timerSeconds).toBe(10);
    const r = score(rules, 0, 0, { ea: 1000, eb: 2000 });
    expect(r.events.find((e) => e.reason === 'SPEED')?.points).toBe(4);
  });

  it('adds a trivia bonus only when both are correct', () => {
    expect(score(classic, 2, 2, { trivia: 2 }).events.some((e) => e.reason === 'TRIVIA_BONUS')).toBe(true);
    expect(score(classic, 1, 1, { trivia: 2 }).events.some((e) => e.reason === 'TRIVIA_BONUS')).toBe(false);
  });

  it('never matches a timed-out answer', () => {
    expect(score(classic, null, null).matched).toBe(false);
    expect(score(classic, 1, null).events).toHaveLength(0);
  });
});

describe('applyEvents', () => {
  it('never lets the shared total drop below zero', () => {
    const { total, applied } = applyEvents(3, [{ points: -5, reason: 'DOUBLE_LOSS', label: '', playerId: null }]);
    expect(total).toBe(0);
    expect(applied[0]!.points).toBe(-3);
  });
});

describe('verdictFor', () => {
  it('maps compatibility to a verdict', () => {
    expect(verdictFor(95, 10).title).toBe('Soulmates');
    expect(verdictFor(50, 10).title).toBe('Sweet Chaos');
    expect(verdictFor(0, 10).title).toBe('Beautiful Strangers');
  });
});
