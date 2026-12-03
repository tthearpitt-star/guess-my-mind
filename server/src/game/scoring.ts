import type { ChoiceIndex, RoundRules, ScoreEventPublic, ScoreReason } from '../../../shared/types/index.ts';

export interface ScoringSubmission {
  choice: ChoiceIndex | null;
  explanation: string;
  elapsedMs: number | null;
}

export interface ScoringInput {
  rules: RoundRules;
  playerIds: string[];
  submissions: Record<string, ScoringSubmission>;
  /**
   * What each answer MEANS, so answers can be compared fairly. For normal questions this is
   * the choice index; for "who's more likely" questions it is the id of the person chosen.
   */
  canonical: Record<string, string | null>;
  /** Present only for trivia questions. */
  triviaAnswerIndex: ChoiceIndex | null;
  /** Consecutive matches before this round. */
  streakBefore: number;
  /** The last round of the match (labelled "Final Sync"). */
  final?: boolean;
}

export interface ScoringResult {
  events: ScoreEventPublic[];
  matched: boolean;
  streak: number;
}

export const REASON_LABELS: Record<ScoreReason, string> = {
  MATCH: 'Same answer!',
  STREAK: 'Sync streak',
  SPEED: 'Speed bonus',
  HEART: 'Hearted reason',
  DOUBLE_WIN: 'Double or nothing — won',
  DOUBLE_LOSS: 'Double or nothing — lost',
  TRIVIA_BONUS: 'Both got the trivia right',
  FINAL_SYNC: 'Final Sync',
};

export const ev = (points: number, reason: ScoreReason, playerId: string | null = null): ScoreEventPublic => ({
  points,
  reason,
  label: REASON_LABELS[reason],
  playerId,
});

/**
 * Pure, deterministic round scoring for the shared Sync Score.
 * Points only come from MATCHING — there is no "right" personal answer, and nobody predicts anybody.
 */
export function scoreRound(input: ScoringInput): ScoringResult {
  const { rules, playerIds, submissions, canonical } = input;
  const events: ScoreEventPublic[] = [];
  const values = playerIds.map((id) => canonical[id] ?? null);
  const everyoneAnswered = values.every((v) => v !== null);
  const matched = everyoneAnswered && values.length > 1 && values.every((v) => v === values[0]);

  if (!matched) {
    if (rules.doubleOrNothing && everyoneAnswered) events.push(ev(-rules.doubleLoss, 'DOUBLE_LOSS'));
    return { events, matched: false, streak: 0 };
  }

  const streak = input.streakBefore + 1;
  if (rules.doubleOrNothing) events.push(ev(rules.matchPoints * 2, 'DOUBLE_WIN'));
  else events.push(ev(rules.matchPoints, input.final ? 'FINAL_SYNC' : 'MATCH'));

  if (streak >= 2 && rules.streakBonus > 0) {
    events.push(ev(Math.min(rules.streakCap, (streak - 1) * rules.streakBonus), 'STREAK'));
  }

  if (rules.speedBonusMax > 0 && rules.timerSeconds > 0) {
    const slowest = Math.max(...playerIds.map((id) => submissions[id]?.elapsedMs ?? rules.timerSeconds * 1000));
    const ratio = 1 - slowest / (rules.timerSeconds * 1000);
    const bonus = Math.round(rules.speedBonusMax * Math.max(0, Math.min(1, ratio)));
    if (bonus > 0) events.push(ev(bonus, 'SPEED'));
  }

  if (input.triviaAnswerIndex !== null && rules.triviaBonus > 0) {
    if (playerIds.every((id) => submissions[id]?.choice === input.triviaAnswerIndex)) {
      events.push(ev(rules.triviaBonus, 'TRIVIA_BONUS'));
    }
  }

  return { events, matched: true, streak };
}

/** Apply events to the shared total; it never drops below zero. */
export function applyEvents(total: number, events: ScoreEventPublic[]): { total: number; applied: ScoreEventPublic[] } {
  let next = total;
  const applied: ScoreEventPublic[] = [];
  for (const e of events) {
    const points = e.points < 0 ? -Math.min(next, -e.points) : e.points;
    next += points;
    applied.push({ ...e, points });
  }
  return { total: next, applied };
}
