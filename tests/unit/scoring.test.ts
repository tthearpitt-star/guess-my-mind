import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, resolveRules } from '../../shared/constants/index.ts';
import type { ChoiceIndex } from '../../shared/types/index.ts';
import { applyEvents, scoreRound, type ScoringSubmission } from '../../server/src/game/scoring.ts';

const sub = (personal: ChoiceIndex | null, predicted: ChoiceIndex | null, extra: Partial<ScoringSubmission> = {}): ScoringSubmission => ({
  personalChoice: personal,
  predictedChoice: predicted,
  explanation: '',
  doubleDown: false,
  elapsedMs: 5000,
  ...extra,
});
const classic = resolveRules(DEFAULT_SETTINGS, null);
const total = (events: { playerId: string; points: number }[], id: string) =>
  events.filter((e) => e.playerId === id).reduce((s, e) => s + e.points, 0);

describe('scoreRound', () => {
  it('awards 10 points to each correct prediction', () => {
    const r = scoreRound({ rules: classic, playerIds: ['a', 'b'], submissions: { a: sub(0, 1), b: sub(1, 0) }, triviaAnswerIndex: null });
    expect(r.correctPrediction).toEqual({ a: true, b: true });
    expect(total(r.events, 'a')).toBe(10);
    expect(total(r.events, 'b')).toBe(10);
  });

  it('never awards points just because personal answers match in classic mode', () => {
    const r = scoreRound({ rules: classic, playerIds: ['a', 'b'], submissions: { a: sub(2, 0), b: sub(2, 1) }, triviaAnswerIndex: null });
    expect(r.matched).toBe(true);
    expect(r.events).toHaveLength(0);
  });

  it('does not punish different personal preferences', () => {
    const r = scoreRound({ rules: classic, playerIds: ['a', 'b'], submissions: { a: sub(0, 3), b: sub(3, 2) }, triviaAnswerIndex: null });
    expect(r.events.every((e) => e.points >= 0)).toBe(true);
  });

  it('gives the Mind Shield bonus to a player who reads their opponent while staying unreadable', () => {
    // a predicts b correctly (b chose 1); b predicts a wrongly (a chose 0, b guessed 2).
    const r = scoreRound({ rules: classic, playerIds: ['a', 'b'], submissions: { a: sub(0, 1), b: sub(1, 2) }, triviaAnswerIndex: null });
    expect(r.events.map((e) => `${e.playerId}:${e.reason}`).sort()).toEqual(['a:PREDICTION_CORRECT', 'a:SURPRISE']);
    expect(total(r.events, 'a')).toBe(13);
    expect(total(r.events, 'b')).toBe(0);
  });

  it('handles double or nothing wins and losses', () => {
    const rules = resolveRules(DEFAULT_SETTINGS, 'double_or_nothing');
    const win = scoreRound({ rules, playerIds: ['a', 'b'], submissions: { a: sub(0, 1, { doubleDown: true }), b: sub(1, 3) }, triviaAnswerIndex: null });
    expect(win.events.find((e) => e.playerId === 'a')?.reason).toBe('DOUBLE_WIN');
    expect(win.events.find((e) => e.playerId === 'a')?.points).toBe(20);
    const loss = scoreRound({ rules, playerIds: ['a', 'b'], submissions: { a: sub(0, 2, { doubleDown: true }), b: sub(1, 3) }, triviaAnswerIndex: null });
    expect(loss.events.find((e) => e.playerId === 'a')?.points).toBe(-5);
  });

  it('ignores double-down outside double-or-nothing rounds', () => {
    const r = scoreRound({ rules: classic, playerIds: ['a', 'b'], submissions: { a: sub(0, 1, { doubleDown: true }), b: sub(1, 1) }, triviaAnswerIndex: null });
    expect(r.events.find((e) => e.playerId === 'a')?.points).toBe(10);
  });

  it('adds a speed bonus for fast correct predictions in speed mode', () => {
    const rules = resolveRules({ ...DEFAULT_SETTINGS, mode: 'speed' }, null);
    expect(rules.timerSeconds).toBe(10);
    const r = scoreRound({ rules, playerIds: ['a', 'b'], submissions: { a: sub(0, 1, { elapsedMs: 1000 }), b: sub(1, 3, { elapsedMs: 9000 }) }, triviaAnswerIndex: null });
    const speed = r.events.find((e) => e.reason === 'SPEED');
    expect(speed?.playerId).toBe('a');
    expect(speed?.points).toBe(5);
  });

  it('rewards both players for matching in Perfect Match mode', () => {
    const rules = resolveRules({ ...DEFAULT_SETTINGS, mode: 'perfect_match' }, null);
    expect(rules.requiresPrediction).toBe(false);
    const r = scoreRound({ rules, playerIds: ['a', 'b'], submissions: { a: sub(2, null), b: sub(2, null) }, triviaAnswerIndex: null });
    expect(total(r.events, 'a')).toBe(15);
    expect(total(r.events, 'b')).toBe(15);
  });

  it('scores trivia from the separate answer key without mixing it into predictions', () => {
    const r = scoreRound({ rules: classic, playerIds: ['a', 'b'], submissions: { a: sub(3, 0), b: sub(0, 0) }, triviaAnswerIndex: 3 });
    expect(r.events.filter((e) => e.reason === 'TRIVIA_CORRECT').map((e) => e.playerId)).toEqual(['a']);
    expect(r.correctPrediction.a).toBe(true);
    expect(r.correctPrediction.b).toBe(false);
  });

  it('gives nothing for timed-out (null) answers', () => {
    const r = scoreRound({ rules: classic, playerIds: ['a', 'b'], submissions: { a: sub(null, null), b: sub(1, 0) }, triviaAnswerIndex: null });
    expect(r.events).toHaveLength(0);
  });

  it('final battle is worth 25', () => {
    const rules = resolveRules(DEFAULT_SETTINGS, 'final_battle');
    const r = scoreRound({ rules, playerIds: ['a', 'b'], submissions: { a: sub(0, 1), b: sub(1, 3) }, triviaAnswerIndex: null });
    expect(r.events.find((e) => e.reason === 'PREDICTION_CORRECT')?.points).toBe(25);
  });
});

describe('applyEvents', () => {
  it('never lets a total drop below zero', () => {
    const { totals, applied } = applyEvents({ a: 3 }, [{ playerId: 'a', points: -5, reason: 'DOUBLE_LOSS', label: '' }]);
    expect(totals.a).toBe(0);
    expect(applied[0]!.points).toBe(-3);
  });
});
