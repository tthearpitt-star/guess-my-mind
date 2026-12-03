import type { SpecialRoundId } from '../../../shared/types/index.ts';

export interface CommentaryInput {
  names: [string, string];
  correct: [boolean, boolean];
  matched: boolean;
  timedOut: [boolean, boolean];
  doubleLoss: [boolean, boolean];
  special: SpecialRoundId | null;
  requiresPrediction: boolean;
  random: () => number;
}

const pick = (arr: string[], random: () => number) => arr[Math.floor(random() * arr.length)]!;
const fill = (s: string, a: string, b: string) => s.replaceAll('{a}', a).replaceAll('{b}', b);

const BOTH_RIGHT = [
  'Two minds, one brain cell. Respect.',
  'Telepathy confirmed. Scientists are on their way.',
  'Okay, are you two secretly sharing a group chat with the server?',
  "That's not guessing anymore, that's surveillance.",
  'Perfect read on both sides. Suspiciously perfect.',
  'Mind-meld successful. Please return the shared brain by midnight.',
];
const BOTH_WRONG = [
  'Strangers. Absolute strangers.',
  'Neither of you saw that coming. Beautiful chaos.',
  'Zero for two. The friendship is being reviewed by a committee.',
  'Bold of you both to assume anything.',
  'Two confident guesses, two magnificent misses.',
  "Plot twist: you've never actually met.",
];
const ONE_RIGHT = [
  '{a} reads minds. {b} reads… the room, maybe.',
  '{a} called it. {b} is currently recalculating.',
  "{a} cracked the code. {b}, it's okay, the code was hard.",
  '{a} saw right through that. {b} saw a completely different movie.',
  '{a} wins the staring contest of the soul.',
  '{a} knew. {b} hoped.',
];
const MATCHED = [
  'Same answer! Great minds, or one very shared mind?',
  'You picked the same thing. Adorable. Slightly creepy.',
  'Twin energy detected.',
];
const TIMED_OUT = [
  '{a} let the clock win this one.',
  "{a} is still thinking. We'll wait. (We didn't wait.)",
];
const DOUBLE_LOSS = [
  '{a} went double or nothing and chose… nothing.',
  'The double-down did not pay off for {a}. Bold, though.',
];
const FINAL = ['The Final Mind Battle has spoken.', 'What a way to end it.'];

export function commentaryFor(input: CommentaryInput): string {
  const [n0, n1] = input.names;
  const r = input.random;
  if (input.timedOut[0] && input.timedOut[1]) return 'Both clocks ran out. A moment of silence for the unanswered question.';
  if (input.timedOut[0]) return fill(pick(TIMED_OUT, r), n0, n1);
  if (input.timedOut[1]) return fill(pick(TIMED_OUT, r), n1, n0);
  if (input.doubleLoss[0]) return fill(pick(DOUBLE_LOSS, r), n0, n1);
  if (input.doubleLoss[1]) return fill(pick(DOUBLE_LOSS, r), n1, n0);

  let line: string;
  if (!input.requiresPrediction) {
    line = input.matched ? pick(MATCHED, r) : pick(BOTH_WRONG, r);
  } else if (input.correct[0] && input.correct[1]) {
    line = pick(BOTH_RIGHT, r);
  } else if (!input.correct[0] && !input.correct[1]) {
    line = input.matched ? 'You both picked the same answer and STILL predicted wrong. Iconic.' : pick(BOTH_WRONG, r);
  } else {
    line = input.correct[0] ? fill(pick(ONE_RIGHT, r), n0, n1) : fill(pick(ONE_RIGHT, r), n1, n0);
  }
  if (input.special === 'final_battle') line = `${pick(FINAL, r)} ${line}`;
  return line;
}
