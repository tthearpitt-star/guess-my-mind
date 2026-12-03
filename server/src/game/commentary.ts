import type { CategoryId, SpecialRoundId } from '../../../shared/types/index.ts';

export interface CommentaryInput {
  names: [string, string];
  matched: boolean;
  streak: number;
  timedOut: [boolean, boolean];
  doubleLoss: boolean;
  special: SpecialRoundId | null;
  category: CategoryId;
  /** For "who's more likely" matches: the name both players pointed at. */
  agreedOn: string | null;
  random: () => number;
}

const pick = (arr: string[], random: () => number) => arr[Math.floor(random() * arr.length)]!;
const fill = (s: string, a: string, b: string) => s.replaceAll('{a}', a).replaceAll('{b}', b);

const MATCH = [
  'Same brain, same heart. 💞',
  'In sync! Do you two share a Wi-Fi password AND a brain?',
  'Perfect match. The universe approves.',
  'That’s not a coincidence, that’s chemistry.',
  'Synced like your favourite playlist.',
  'Two minds, one answer. Adorable. Slightly creepy.',
  'Telepathy confirmed. Scientists are on their way.',
  'Matching answers? Matching souls.',
];
const ROMANTIC_MATCH = ['Cupid just high-fived the server. 💘', 'Okay, that’s actually cute. Same answer!', 'Butterflies detected. 🦋'];
const SPICY_MATCH = ['Same answer… things are heating up. 🌶️', 'Okay, that’s hot. Perfectly in sync. 😏', 'No notes. Just matching energy. 🔥'];
const MISS = [
  '{a} said one thing, {b} said another. Love is a journey.',
  'Opposites attract… right? Right??',
  'Different answers, same chaos.',
  'Not today, Cupid.',
  'Out of sync — but adorably.',
  'Plot twist: {a} and {b} live in parallel universes.',
  'That’s what makes you interesting. Probably.',
  'Agree to disagree. Then discuss loudly.',
];
const SPICY_MISS = ['Spicy disagreement detected. Discuss later. 😏', 'Different tastes… this conversation isn’t over. 🌶️'];
const STREAK = ['{n} in a row! 🔥 Getting spooky.', '{n} matches straight — are you reading each other’s screens?', 'Streak of {n}! Soul sync levels rising. 📈'];
const TIMED_OUT = ['{a} let the clock win this one. ⏰', '{a} is still thinking. We didn’t wait.'];
const FINAL = ['The Final Sync has spoken.', 'What a way to end it.'];

export function commentaryFor(input: CommentaryInput): string {
  const [n0, n1] = input.names;
  const r = input.random;
  if (input.timedOut[0] && input.timedOut[1]) return 'Both clocks ran out. A moment of silence for the unanswered question.';
  if (input.timedOut[0]) return fill(pick(TIMED_OUT, r), n0, n1);
  if (input.timedOut[1]) return fill(pick(TIMED_OUT, r), n1, n0);
  if (input.doubleLoss) return 'Double or nothing… and you got nothing. 💔';

  let line: string;
  if (input.matched) {
    if (input.agreedOn) line = `You both agree: it’s ${input.agreedOn}. Case closed. 👉`;
    else if (input.category === 'spicy') line = pick(SPICY_MATCH, r);
    else if (input.category === 'romance' || input.category === 'deep') line = pick(ROMANTIC_MATCH, r);
    else line = pick(MATCH, r);
    if (input.streak >= 3) line = `${pick(STREAK, r).replace('{n}', String(input.streak))} ${line}`;
  } else {
    line = fill(input.category === 'spicy' ? pick(SPICY_MISS, r) : pick(MISS, r), n0, n1);
  }
  if (input.special === 'final_battle') line = `${pick(FINAL, r)} ${line}`;
  return line;
}
