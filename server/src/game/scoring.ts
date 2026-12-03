import type { ChoiceIndex, RoundRules, ScoreEventPublic, ScoreReason } from '../../../shared/types/index.ts';

export interface ScoringSubmission {
  personalChoice: ChoiceIndex | null;
  predictedChoice: ChoiceIndex | null;
  explanation: string;
  doubleDown: boolean;
  elapsedMs: number | null;
}

export interface ScoringInput {
  rules: RoundRules;
  playerIds: string[];
  submissions: Record<string, ScoringSubmission>;
  /** Present only for trivia questions. */
  triviaAnswerIndex: ChoiceIndex | null;
}

export interface ScoringResult {
  events: ScoreEventPublic[];
  correctPrediction: Record<string, boolean>;
  matched: boolean;
}

export const REASON_LABELS: Record<ScoreReason, string> = {
  PREDICTION_CORRECT: 'Read their mind',
  REASONING_MATCH: 'Nailed the reasoning',
  MEMORY_BONUS: 'Remembered it right',
  SURPRISE: 'Mind Shield',
  PERFECT_MATCH: 'Perfect match',
  SPEED: 'Speed bonus',
  DOUBLE_WIN: 'Double or nothing — won',
  DOUBLE_LOSS: 'Double or nothing — lost',
  TRIVIA_CORRECT: 'Trivia correct',
};

const ev = (playerId: string, points: number, reason: ScoreReason): ScoreEventPublic => ({
  playerId,
  points,
  reason,
  label: REASON_LABELS[reason],
});

/**
 * Pure, deterministic round scoring. Never depends on which personal answer is "right"
 * for subjective questions: only predictions (and, for trivia, the separate answer key) score.
 * Built for N players: each player predicts "the other player" in 2-player rooms; with more
 * players the prediction target is the next player in seat order (future party modes).
 */
export function scoreRound(input: ScoringInput): ScoringResult {
  const { rules, playerIds, submissions } = input;
  const events: ScoreEventPublic[] = [];
  const correctPrediction: Record<string, boolean> = {};

  const targetOf = (i: number) => playerIds[(i + 1) % playerIds.length]!;

  playerIds.forEach((pid, i) => {
    const me = submissions[pid];
    const target = submissions[targetOf(i)];
    const correct =
      rules.requiresPrediction &&
      !!me &&
      !!target &&
      me.predictedChoice !== null &&
      target.personalChoice !== null &&
      me.predictedChoice === target.personalChoice;
    correctPrediction[pid] = correct;

    if (rules.requiresPrediction && me && me.predictedChoice !== null) {
      const doubled = rules.doubleOrNothing && me.doubleDown;
      if (correct) {
        if (doubled) events.push(ev(pid, rules.predictionPoints * 2, 'DOUBLE_WIN'));
        else events.push(ev(pid, rules.predictionPoints, 'PREDICTION_CORRECT'));
        if (rules.speedBonusMax > 0 && rules.timerSeconds > 0 && me.elapsedMs !== null) {
          const ratio = 1 - me.elapsedMs / (rules.timerSeconds * 1000);
          const bonus = Math.max(1, Math.round(rules.speedBonusMax * Math.max(0, Math.min(1, ratio))));
          events.push(ev(pid, bonus, 'SPEED'));
        }
      } else if (doubled && target && target.personalChoice !== null) {
        events.push(ev(pid, -rules.doubleLoss, 'DOUBLE_LOSS'));
      }
    }
  });

  // Mind Shield: you read your target AND whoever predicts you got you wrong.
  if (rules.requiresPrediction && rules.surpriseBonus > 0) {
    playerIds.forEach((pid, i) => {
      const me = submissions[pid];
      if (!me || me.personalChoice === null || !correctPrediction[pid]) return;
      const predictorId = playerIds[(i - 1 + playerIds.length) % playerIds.length]!;
      const predictor = submissions[predictorId];
      if (predictor && predictor.predictedChoice !== null && predictor.predictedChoice !== me.personalChoice) {
        events.push(ev(pid, rules.surpriseBonus, 'SURPRISE'));
      }
    });
  }

  const personal = playerIds.map((pid) => submissions[pid]?.personalChoice ?? null);
  const matched = personal.every((c) => c !== null) && personal.every((c) => c === personal[0]);
  if (rules.matchReward > 0 && matched) {
    playerIds.forEach((pid) => events.push(ev(pid, rules.matchReward, 'PERFECT_MATCH')));
  }

  if (input.triviaAnswerIndex !== null && rules.triviaPoints > 0) {
    playerIds.forEach((pid) => {
      if (submissions[pid]?.personalChoice === input.triviaAnswerIndex) {
        events.push(ev(pid, rules.triviaPoints, 'TRIVIA_CORRECT'));
      }
    });
  }

  return { events, correctPrediction, matched };
}

/** Bonus a predicted player may grant to the player who predicted them correctly. */
export function reasoningBonusFor(rules: RoundRules): ScoreEventPublic | null {
  if (rules.memoryBonus > 0) return { playerId: '', points: rules.memoryBonus, reason: 'MEMORY_BONUS', label: REASON_LABELS.MEMORY_BONUS };
  if (rules.reasoningBonus > 0) return { playerId: '', points: rules.reasoningBonus, reason: 'REASONING_MATCH', label: REASON_LABELS.REASONING_MATCH };
  return null;
}

/** Apply events to running totals; totals never drop below zero (double-or-nothing losses are clamped). */
export function applyEvents(
  totals: Record<string, number>,
  events: ScoreEventPublic[],
): { totals: Record<string, number>; applied: ScoreEventPublic[] } {
  const next = { ...totals };
  const applied: ScoreEventPublic[] = [];
  for (const e of events) {
    const current = next[e.playerId] ?? 0;
    const points = e.points < 0 ? -Math.min(current, -e.points) : e.points;
    next[e.playerId] = current + points;
    applied.push({ ...e, points });
  }
  return { totals: next, applied };
}
