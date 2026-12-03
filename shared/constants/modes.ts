import type {
  CategoryId,
  GameModeId,
  ModeConfig,
  RoomSettings,
  RoundRules,
  SpecialRoundConfig,
  SpecialRoundId,
} from '../types/index.ts';

const BASE_RULES: RoundRules = {
  timerSeconds: 45,
  requiresPrediction: true,
  perspective: 'self',
  predictionPoints: 10,
  reasoningBonus: 5,
  surpriseBonus: 3,
  matchReward: 0,
  speedBonusMax: 0,
  memoryBonus: 0,
  doubleOrNothing: false,
  doubleLoss: 5,
  explanation: 'optional',
  triviaPoints: 5,
};

const ALL_SPECIALS: SpecialRoundId[] = [
  'impossible', 'memory', 'reverse', 'perfect_match', 'chaos', 'double_or_nothing', 'mystery', 'final_battle',
];

const BALANCED: CategoryId[] = [
  'everyday', 'funny', 'food', 'personality', 'travel', 'entertainment', 'future', 'friendship',
  'money', 'animals', 'random', 'school', 'quiz', 'darkfantasy', 'survival',
];

const PREDICTION_RULES = [
  'Pick your own answer privately, then predict theirs.',
  'Correct prediction: +10. Your reasoning confirmed by them: +5.',
  'Read them while staying unreadable yourself: +3 Mind Shield bonus.',
  'Different tastes never cost points — only predictions score.',
];

export const GAME_MODES: ModeConfig[] = [
  {
    id: 'classic',
    name: 'Classic Mind Reading',
    tagline: 'The full experience.',
    description: 'Twenty rounds across a balanced mix of categories with special rounds sprinkled in.',
    icon: 'Brain',
    accent: '#9333EA',
    defaultRounds: 20,
    roundOptions: [10, 15, 20, 25],
    defaultCategories: BALANCED,
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES },
    specialRounds: ALL_SPECIALS,
    specialEvery: 4,
    rulesText: PREDICTION_RULES,
  },
  {
    id: 'perfect_match',
    name: 'Perfect Match',
    tagline: 'Same brain, same answer.',
    description: 'No predictions — just pick the answer you think you BOTH will pick. Match to score together.',
    icon: 'Link2',
    accent: '#F472B6',
    defaultRounds: 12,
    roundOptions: [8, 12, 16, 20],
    defaultCategories: ['everyday', 'food', 'travel', 'personality', 'entertainment', 'animals', 'random', 'funny'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES, requiresPrediction: false, reasoningBonus: 0, surpriseBonus: 0, matchReward: 15, timerSeconds: 30 },
    specialRounds: ['mystery', 'chaos', 'final_battle'],
    specialEvery: 4,
    rulesText: [
      'Each player picks one answer privately.',
      'If your answers match, you BOTH get +15.',
      'Final battle doubles the match reward.',
    ],
  },
  {
    id: 'chaos',
    name: 'Chaos Mode',
    tagline: 'Logic has left the building.',
    description: 'Ridiculous imaginary scenarios with even more ridiculous answer choices.',
    icon: 'Tornado',
    accent: '#F472B6',
    defaultRounds: 12,
    roundOptions: [8, 12, 16, 20],
    defaultCategories: ['funny', 'random', 'darkfantasy', 'survival', 'entertainment'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES, surpriseBonus: 5, timerSeconds: 30 },
    specialRounds: ['chaos', 'double_or_nothing', 'mystery', 'final_battle'],
    specialEvery: 3,
    rulesText: [...PREDICTION_RULES.slice(0, 2), 'Mind Shield bonus is boosted to +5 — chaos rewards the unreadable.'],
  },
  {
    id: 'memory',
    name: 'Memory Test',
    tagline: 'Do you remember it the same way?',
    description: 'Questions about your shared experiences, conversations and memories. Explanations required.',
    icon: 'Camera',
    accent: '#FDE68A',
    defaultRounds: 10,
    roundOptions: [6, 10, 14],
    defaultCategories: ['memories', 'friendship', 'family'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES, explanation: 'required', reasoningBonus: 0, memoryBonus: 8, timerSeconds: 60 },
    fixedExplanation: 'required',
    specialRounds: ['reverse', 'final_battle'],
    specialEvery: 5,
    rulesText: [
      'Predict their answer and explain the memory behind it.',
      'Correct prediction: +10.',
      'If they confirm you remembered it right: +8 Memory Bonus.',
    ],
  },
  {
    id: 'reverse',
    name: 'Reverse Round',
    tagline: 'Become your opponent.',
    description: 'Answer AS the other person first, then give your own real answer. Predictions are worth more.',
    icon: 'Repeat',
    accent: '#38BDF8',
    defaultRounds: 12,
    roundOptions: [8, 12, 16, 20],
    defaultCategories: BALANCED,
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES, perspective: 'reverse', predictionPoints: 15 },
    specialRounds: ['double_or_nothing', 'mystery', 'final_battle'],
    specialEvery: 4,
    rulesText: [
      'Step 1: answer as if you were them.',
      'Step 2: give your own honest answer.',
      'Getting them right is worth +15.',
    ],
  },
  {
    id: 'impossible',
    name: 'Impossible Prediction',
    tagline: 'Good luck. Seriously.',
    description: 'Only the hardest, weirdest questions. Every correct read is worth 15.',
    icon: 'Sparkles',
    accent: '#A78BFA',
    defaultRounds: 10,
    roundOptions: [6, 10, 14, 18],
    defaultCategories: [
      'everyday', 'funny', 'food', 'personality', 'travel', 'entertainment', 'future', 'friendship', 'money', 'animals',
      'random', 'school', 'quiz', 'darkfantasy', 'survival', 'awkward',
    ],
    difficulties: [3],
    rules: { ...BASE_RULES, predictionPoints: 15 },
    specialRounds: ['double_or_nothing', 'final_battle'],
    specialEvery: 4,
    rulesText: ['Hard questions only.', 'Correct prediction: +15.', 'Mind Shield bonus still applies.'],
  },
  {
    id: 'speed',
    name: 'Speed Round',
    tagline: 'Ten seconds. No overthinking.',
    description: 'A 10-second clock and a speed bonus for fast correct predictions.',
    icon: 'Zap',
    accent: '#FBBF24',
    defaultRounds: 15,
    roundOptions: [10, 15, 20, 25],
    defaultCategories: ['everyday', 'food', 'personality', 'travel', 'animals', 'entertainment', 'money'],
    difficulties: [1, 2],
    rules: { ...BASE_RULES, timerSeconds: 10, explanation: 'off', reasoningBonus: 0, speedBonusMax: 5 },
    fixedTimer: 10,
    fixedExplanation: 'off',
    specialRounds: ['double_or_nothing', 'final_battle'],
    specialEvery: 5,
    rulesText: ['10 seconds per round.', 'Correct prediction: +10.', 'Speed bonus: up to +5 for locking in fast.'],
  },
  {
    id: 'friendship',
    name: 'Friendship Mode',
    tagline: 'Besties under pressure.',
    description: 'Friendship, habits, trust, memories and funny situations.',
    icon: 'Users',
    accent: '#34D399',
    defaultRounds: 15,
    roundOptions: [10, 15, 20],
    defaultCategories: ['friendship', 'funny', 'everyday', 'school', 'survival', 'awkward', 'memories'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES },
    specialRounds: ['memory', 'perfect_match', 'chaos', 'double_or_nothing', 'final_battle'],
    specialEvery: 4,
    rulesText: PREDICTION_RULES,
  },
  {
    id: 'couple',
    name: 'Couple Mode',
    tagline: 'Sweet, thoughtful, a little competitive.',
    description: 'Romantic, wholesome, relationship-themed questions.',
    icon: 'Heart',
    accent: '#FB7185',
    defaultRounds: 15,
    roundOptions: [10, 15, 20],
    defaultCategories: ['romance', 'personality', 'future', 'food', 'travel', 'memories'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES },
    specialRounds: ['memory', 'perfect_match', 'reverse', 'final_battle'],
    specialEvery: 4,
    rulesText: PREDICTION_RULES,
  },
  {
    id: 'future',
    name: 'Future Mode',
    tagline: 'Where are you two heading?',
    description: 'Dreams, ambitions, travel, careers and future lifestyle.',
    icon: 'Rocket',
    accent: '#A78BFA',
    defaultRounds: 12,
    roundOptions: [8, 12, 16],
    defaultCategories: ['future', 'travel', 'money', 'personality'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES },
    specialRounds: ['impossible', 'reverse', 'mystery', 'final_battle'],
    specialEvery: 4,
    rulesText: PREDICTION_RULES,
  },
  {
    id: 'family',
    name: 'Family Mode',
    tagline: 'Traditions, chaos and that one uncle.',
    description: 'Family traditions, funny relatives, celebrations and childhood memories.',
    icon: 'Home',
    accent: '#FBBF24',
    defaultRounds: 12,
    roundOptions: [8, 12, 16],
    defaultCategories: ['family', 'food', 'everyday', 'memories', 'funny'],
    difficulties: [1, 2],
    rules: { ...BASE_RULES },
    specialRounds: ['memory', 'perfect_match', 'final_battle'],
    specialEvery: 4,
    rulesText: PREDICTION_RULES,
  },
  {
    id: 'random_chaos',
    name: 'Random Chaos',
    tagline: 'Anything. Can. Happen.',
    description: 'Every category, a special round every other turn, totally unpredictable.',
    icon: 'Dices',
    accent: '#E879F9',
    defaultRounds: 14,
    roundOptions: [10, 14, 20],
    defaultCategories: [
      'everyday', 'funny', 'food', 'family', 'friendship', 'future', 'school', 'personality', 'travel', 'entertainment',
      'darkfantasy', 'survival', 'money', 'animals', 'quiz', 'random', 'awkward',
    ],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES, surpriseBonus: 4, timerSeconds: 30 },
    specialRounds: ['impossible', 'reverse', 'perfect_match', 'chaos', 'double_or_nothing', 'mystery', 'final_battle'],
    specialEvery: 2,
    rulesText: [...PREDICTION_RULES.slice(0, 2), 'Special rounds every other turn. Brace yourself.'],
  },
];

export const SPECIAL_ROUNDS: SpecialRoundConfig[] = [
  {
    id: 'impossible',
    name: 'The Impossible Prediction',
    description: 'A hard, unusual scenario. Nobody saw this one coming.',
    rulesText: 'Correct prediction worth +15.',
    icon: 'Sparkles',
    difficulties: [3],
  },
  {
    id: 'memory',
    name: 'The Memory Test',
    description: 'A question about something you two shared.',
    rulesText: 'Explain the memory. If they confirm it: +8.',
    icon: 'Camera',
    categoryPool: ['memories'],
  },
  {
    id: 'reverse',
    name: 'The Reverse Round',
    description: 'Answer as your opponent first, then as yourself.',
    rulesText: 'Correct prediction worth +15.',
    icon: 'Repeat',
  },
  {
    id: 'perfect_match',
    name: 'The Perfect Match',
    description: 'Bonus if you both independently pick the same answer.',
    rulesText: 'Matching personal answers: +12 each.',
    icon: 'Link2',
  },
  {
    id: 'chaos',
    name: 'The Chaos Round',
    description: 'A ridiculous fictional situation.',
    rulesText: 'Mind Shield bonus boosted to +6.',
    icon: 'Tornado',
    categoryPool: ['funny', 'random'],
  },
  {
    id: 'double_or_nothing',
    name: 'Double or Nothing',
    description: 'Feeling confident? Double down on your prediction.',
    rulesText: 'Opt in: correct = double points, wrong = −5. Totals never drop below 0.',
    icon: 'Coins',
  },
  {
    id: 'mystery',
    name: 'The Mystery Card',
    description: 'A surprise category from outside your selection.',
    rulesText: 'Correct prediction worth +15.',
    icon: 'HelpCircle',
  },
  {
    id: 'final_battle',
    name: 'The Final Mind Battle',
    description: 'The last round. Everything on the line.',
    rulesText: 'Correct prediction worth +25. Reasoning bonus +10.',
    icon: 'Trophy',
  },
];

export const modeById = (id: GameModeId): ModeConfig => GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0]!;
export const specialById = (id: SpecialRoundId): SpecialRoundConfig =>
  SPECIAL_ROUNDS.find((s) => s.id === id) ?? SPECIAL_ROUNDS[0]!;

/** Resolve the rules for one round from the mode, the host's settings and an optional special round. */
export function resolveRules(settings: RoomSettings, special: SpecialRoundId | null): RoundRules {
  const mode = modeById(settings.mode);
  const rules: RoundRules = {
    ...mode.rules,
    timerSeconds: mode.fixedTimer ?? settings.timerSeconds,
    explanation: mode.fixedExplanation ?? settings.explanation,
  };
  switch (special) {
    case 'impossible':
      rules.predictionPoints = Math.max(rules.predictionPoints, 15);
      break;
    case 'memory':
      rules.explanation = 'required';
      rules.memoryBonus = 8;
      rules.reasoningBonus = 0;
      break;
    case 'reverse':
      rules.perspective = 'reverse';
      rules.predictionPoints = Math.max(rules.predictionPoints, 15);
      break;
    case 'perfect_match':
      rules.matchReward = Math.max(rules.matchReward, 12);
      break;
    case 'chaos':
      rules.surpriseBonus = 6;
      break;
    case 'double_or_nothing':
      rules.doubleOrNothing = rules.requiresPrediction;
      break;
    case 'mystery':
      rules.predictionPoints = Math.max(rules.predictionPoints, 15);
      break;
    case 'final_battle':
      rules.predictionPoints = 25;
      if (rules.reasoningBonus > 0) rules.reasoningBonus = 10;
      if (rules.memoryBonus > 0) rules.memoryBonus = 12;
      if (rules.matchReward > 0) rules.matchReward *= 2;
      break;
    default:
      break;
  }
  if (!rules.requiresPrediction) {
    rules.perspective = 'self';
    rules.doubleOrNothing = false;
  }
  return rules;
}

/**
 * Decide which rounds are special. Deterministic for a given random source so the
 * server can pre-plan the match. Returns an array indexed by round number - 1.
 */
export function planSpecialRounds(
  settings: RoomSettings,
  random: () => number,
): (SpecialRoundId | null)[] {
  const mode = modeById(settings.mode);
  const plan: (SpecialRoundId | null)[] = Array.from({ length: settings.rounds }, () => null);
  if (!settings.specialRounds || mode.specialEvery <= 0 || mode.specialRounds.length === 0) return plan;
  const usable = mode.specialRounds.filter((s) => s !== 'final_battle');
  let last: SpecialRoundId | null = null;
  for (let n = 1; n < settings.rounds; n++) {
    if (n % mode.specialEvery !== 0 || usable.length === 0) continue;
    const options = usable.filter((s) => s !== last);
    const pick = (options.length ? options : usable)[Math.floor(random() * (options.length || usable.length))]!;
    plan[n - 1] = pick;
    last = pick;
  }
  if (mode.specialRounds.includes('final_battle') && settings.rounds >= 3) {
    plan[settings.rounds - 1] = 'final_battle';
  }
  return plan;
}
