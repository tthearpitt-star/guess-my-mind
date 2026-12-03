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
  matchPoints: 10,
  streakBonus: 2,
  streakCap: 10,
  speedBonusMax: 0,
  heartBonus: 3,
  doubleOrNothing: false,
  doubleLoss: 5,
  explanation: 'optional',
  triviaBonus: 5,
};

const ALL_SPECIALS: SpecialRoundId[] = [
  'heart_to_heart', 'double_or_nothing', 'speed_sync', 'impossible', 'memory', 'chaos', 'mystery', 'final_battle',
];

const CORE_RULES = [
  'You each pick ONE answer — whatever is true for you.',
  'Same answer = +10 to your shared Sync Score.',
  'Match in a row for streak bonuses (+2, +4, +6…).',
  'Love their reason? Heart it for +3.',
];

export const GAME_MODES: ModeConfig[] = [
  {
    id: 'classic',
    name: 'Classic Sync',
    tagline: 'The full Soul Sync experience.',
    description: 'A bit of everything — romance, chaos, food, futures and “who’s more likely”, with special rounds sprinkled in.',
    icon: 'Sparkles',
    accent: '#C084FC',
    defaultRounds: 15,
    roundOptions: [10, 15, 20, 25],
    defaultCategories: ['romance', 'whos', 'everyday', 'funny', 'food', 'personality', 'travel', 'entertainment', 'music', 'future', 'adulting', 'animals', 'random'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES },
    specialRounds: ALL_SPECIALS,
    specialEvery: 4,
    rulesText: CORE_RULES,
  },
  {
    id: 'romance',
    name: 'Romance',
    tagline: 'Butterflies included.',
    description: 'Dates, love languages, sweet gestures and relationship “who’s more likely”. Made for couples and crushes.',
    icon: 'Heart',
    accent: '#FB7185',
    defaultRounds: 15,
    roundOptions: [10, 15, 20, 25],
    defaultCategories: ['romance', 'whos', 'deep', 'memories', 'future'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES, heartBonus: 5 },
    specialRounds: ['heart_to_heart', 'double_or_nothing', 'memory', 'final_battle'],
    specialEvery: 3,
    rulesText: [...CORE_RULES.slice(0, 3), 'Hearts are worth +5 in Romance mode.'],
  },
  {
    id: 'spicy',
    name: 'Spicy 18+',
    tagline: 'Turn up the heat. 🌶️',
    description: 'Flirty, cheeky, adult questions for couples who can handle the truth. Adults only — the host confirms everyone is 18+.',
    icon: 'Flame',
    accent: '#EF4444',
    adult: true,
    defaultRounds: 15,
    roundOptions: [10, 15, 20, 25],
    defaultCategories: ['spicy', 'romance', 'whos', 'awkward'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES, timerSeconds: 30, heartBonus: 4 },
    specialRounds: ['double_or_nothing', 'heart_to_heart', 'speed_sync', 'final_battle'],
    specialEvery: 3,
    rulesText: [...CORE_RULES.slice(0, 3), 'Adults only. No judgement, just honesty.'],
  },
  {
    id: 'deep_talk',
    name: 'Deep Talk',
    tagline: 'Slow down. Open up.',
    description: 'Big questions about love, values, fears and dreams. Explanations required — the reasons are the best part.',
    icon: 'MessageCircleHeart',
    accent: '#A78BFA',
    defaultRounds: 10,
    roundOptions: [6, 10, 14],
    defaultCategories: ['deep', 'romance', 'future', 'personality'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES, timerSeconds: 90, explanation: 'required', heartBonus: 5 },
    fixedExplanation: 'required',
    specialRounds: ['heart_to_heart', 'final_battle'],
    specialEvery: 4,
    rulesText: ['Pick one answer and explain why.', 'Same answer = +10.', 'Heart each other’s reasons for +5.'],
  },
  {
    id: 'chaos',
    name: 'Chaos Mode',
    tagline: 'Logic has left the building.',
    description: 'Ridiculous imaginary scenarios and even more ridiculous answers. Matching here is pure telepathy.',
    icon: 'Tornado',
    accent: '#E879F9',
    defaultRounds: 12,
    roundOptions: [8, 12, 16, 20],
    defaultCategories: ['funny', 'random', 'darkfantasy', 'survival', 'adulting'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES, timerSeconds: 30 },
    specialRounds: ['chaos', 'double_or_nothing', 'mystery', 'final_battle'],
    specialEvery: 3,
    rulesText: CORE_RULES,
  },
  {
    id: 'memory',
    name: 'Memory Lane',
    tagline: 'Do you remember it the same way?',
    description: 'Questions about your shared history. Explain the memory — and heart the ones you remember too.',
    icon: 'Camera',
    accent: '#FDE68A',
    defaultRounds: 10,
    roundOptions: [6, 10, 14],
    defaultCategories: ['memories', 'whos', 'romance'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES, timerSeconds: 60, explanation: 'required', heartBonus: 5 },
    fixedExplanation: 'required',
    specialRounds: ['heart_to_heart', 'final_battle'],
    specialEvery: 4,
    rulesText: ['Answer about your shared memories.', 'Same answer = +10.', 'Heart a reason you remember too: +5.'],
  },
  {
    id: 'speed',
    name: 'Speed Sync',
    tagline: 'Ten seconds. No overthinking.',
    description: 'A 10-second clock. Gut instinct only — and a speed bonus when you match fast.',
    icon: 'Zap',
    accent: '#FBBF24',
    defaultRounds: 15,
    roundOptions: [10, 15, 20, 25],
    defaultCategories: ['everyday', 'food', 'personality', 'travel', 'animals', 'entertainment', 'music', 'romance', 'whos'],
    difficulties: [1, 2],
    rules: { ...BASE_RULES, timerSeconds: 10, explanation: 'off', speedBonusMax: 5, heartBonus: 0 },
    fixedTimer: 10,
    fixedExplanation: 'off',
    specialRounds: ['double_or_nothing', 'final_battle'],
    specialEvery: 5,
    rulesText: ['10 seconds per round.', 'Same answer = +10.', 'Speed bonus: up to +5 when you both lock in fast.'],
  },
  {
    id: 'friendship',
    name: 'Bestie Mode',
    tagline: 'Besties under pressure.',
    description: 'Friendship, habits, inside jokes, adulting fails and “who’s more likely”.',
    icon: 'Users',
    accent: '#34D399',
    defaultRounds: 15,
    roundOptions: [10, 15, 20],
    defaultCategories: ['friendship', 'whos', 'funny', 'everyday', 'school', 'awkward', 'adulting', 'memories', 'music'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES },
    specialRounds: ['memory', 'chaos', 'double_or_nothing', 'speed_sync', 'final_battle'],
    specialEvery: 4,
    rulesText: CORE_RULES,
  },
  {
    id: 'family',
    name: 'Family Mode',
    tagline: 'Traditions, chaos and that one uncle.',
    description: 'Family-friendly questions about traditions, food, celebrations and childhood memories.',
    icon: 'Home',
    accent: '#FBBF24',
    defaultRounds: 12,
    roundOptions: [8, 12, 16],
    defaultCategories: ['family', 'food', 'everyday', 'memories', 'funny', 'animals'],
    difficulties: [1, 2],
    rules: { ...BASE_RULES },
    specialRounds: ['memory', 'speed_sync', 'final_battle'],
    specialEvery: 4,
    rulesText: CORE_RULES,
  },
  {
    id: 'future',
    name: 'Future Together',
    tagline: 'Where are you two heading?',
    description: 'Dream homes, travel, money, careers and the life you might build together.',
    icon: 'Rocket',
    accent: '#818CF8',
    defaultRounds: 12,
    roundOptions: [8, 12, 16],
    defaultCategories: ['future', 'travel', 'money', 'deep', 'romance'],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES },
    specialRounds: ['heart_to_heart', 'impossible', 'mystery', 'final_battle'],
    specialEvery: 4,
    rulesText: CORE_RULES,
  },
  {
    id: 'impossible',
    name: 'Impossible Sync',
    tagline: 'Good luck. Seriously.',
    description: 'Only the hardest, weirdest questions. Every match is worth 15.',
    icon: 'Brain',
    accent: '#38BDF8',
    defaultRounds: 10,
    roundOptions: [6, 10, 14, 18],
    defaultCategories: [
      'romance', 'whos', 'deep', 'everyday', 'funny', 'food', 'personality', 'travel', 'entertainment', 'future',
      'friendship', 'money', 'animals', 'random', 'school', 'quiz', 'darkfantasy', 'survival', 'awkward',
    ],
    difficulties: [3],
    rules: { ...BASE_RULES, matchPoints: 15 },
    specialRounds: ['double_or_nothing', 'final_battle'],
    specialEvery: 4,
    rulesText: ['Hard questions only.', 'Same answer = +15.', 'Streak bonuses still apply.'],
  },
  {
    id: 'random_chaos',
    name: 'Random Chaos',
    tagline: 'Anything. Can. Happen.',
    description: 'Every category in the box and a special round every other turn.',
    icon: 'Dices',
    accent: '#F472B6',
    defaultRounds: 14,
    roundOptions: [10, 14, 20],
    defaultCategories: [
      'romance', 'whos', 'deep', 'adulting', 'everyday', 'funny', 'food', 'family', 'friendship', 'future', 'school',
      'personality', 'travel', 'entertainment', 'music', 'darkfantasy', 'survival', 'money', 'animals', 'quiz', 'random', 'awkward',
    ],
    difficulties: [1, 2, 3],
    rules: { ...BASE_RULES, timerSeconds: 30 },
    specialRounds: ['heart_to_heart', 'double_or_nothing', 'speed_sync', 'impossible', 'chaos', 'mystery', 'final_battle'],
    specialEvery: 2,
    rulesText: [...CORE_RULES.slice(0, 2), 'Special rounds every other turn. Brace yourselves.'],
  },
];

export const SPECIAL_ROUNDS: SpecialRoundConfig[] = [
  {
    id: 'heart_to_heart',
    name: 'Heart to Heart',
    description: 'A deep or romantic question. Tell each other why.',
    rulesText: 'Explanation required. Hearts are worth double.',
    icon: 'Heart',
  },
  {
    id: 'double_or_nothing',
    name: 'Double or Nothing',
    description: 'Feeling in sync? Prove it.',
    rulesText: 'Match = double points. Miss = −5 from your Sync Score (never below 0).',
    icon: 'Coins',
  },
  {
    id: 'speed_sync',
    name: 'Speed Sync',
    description: 'Eight seconds. Trust your gut.',
    rulesText: '8-second timer. Match fast for up to +5 bonus.',
    icon: 'Zap',
  },
  {
    id: 'impossible',
    name: 'The Impossible One',
    description: 'A hard, unusual question. Matching this is pure telepathy.',
    rulesText: 'Match = +15.',
    icon: 'Brain',
  },
  {
    id: 'memory',
    name: 'Memory Lane',
    description: 'A question about something you two shared.',
    rulesText: 'Explanation required. Hearts are worth double.',
    icon: 'Camera',
  },
  {
    id: 'chaos',
    name: 'The Chaos Round',
    description: 'A ridiculous fictional situation.',
    rulesText: 'Match = +12.',
    icon: 'Tornado',
  },
  {
    id: 'mystery',
    name: 'The Mystery Card',
    description: 'A surprise category from outside your selection.',
    rulesText: 'Match = +15.',
    icon: 'CircleHelp',
  },
  {
    id: 'final_battle',
    name: 'The Final Sync',
    description: 'The last question. Everything on the line.',
    rulesText: 'Match = triple points (+30).',
    icon: 'Trophy',
  },
];

export const modeById = (id: GameModeId): ModeConfig => GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0]!;
export const specialById = (id: SpecialRoundId): SpecialRoundConfig =>
  SPECIAL_ROUNDS.find((s) => s.id === id) ?? SPECIAL_ROUNDS[0]!;

/** Categories a round may draw from for a special round (null = the room's own selection). */
export function specialCategories(special: SpecialRoundId | null): CategoryId[] | null {
  switch (special) {
    case 'heart_to_heart':
      return ['deep', 'romance'];
    case 'memory':
      return ['memories'];
    case 'chaos':
      return ['funny', 'random'];
    default:
      return null;
  }
}

/** Resolve the rules for one round from the mode, the host's settings and an optional special round. */
export function resolveRules(settings: RoomSettings, special: SpecialRoundId | null): RoundRules {
  const mode = modeById(settings.mode);
  const rules: RoundRules = {
    ...mode.rules,
    timerSeconds: mode.fixedTimer ?? settings.timerSeconds,
    explanation: mode.fixedExplanation ?? settings.explanation,
  };
  switch (special) {
    case 'heart_to_heart':
    case 'memory':
      rules.explanation = 'required';
      rules.heartBonus = Math.max(rules.heartBonus, 3) * 2;
      if (rules.timerSeconds > 0) rules.timerSeconds = Math.max(rules.timerSeconds, 60);
      break;
    case 'double_or_nothing':
      rules.doubleOrNothing = true;
      break;
    case 'speed_sync':
      rules.timerSeconds = 8;
      rules.speedBonusMax = 5;
      rules.explanation = 'off';
      break;
    case 'impossible':
    case 'mystery':
      rules.matchPoints = Math.max(rules.matchPoints, 15);
      break;
    case 'chaos':
      rules.matchPoints = Math.max(rules.matchPoints, 12);
      break;
    case 'final_battle':
      rules.matchPoints *= 3;
      break;
    default:
      break;
  }
  return rules;
}

/**
 * Decide which rounds are special. Deterministic for a given random source so the
 * server can pre-plan the match. Returns an array indexed by round number - 1.
 */
export function planSpecialRounds(settings: RoomSettings, random: () => number): (SpecialRoundId | null)[] {
  const mode = modeById(settings.mode);
  const plan: (SpecialRoundId | null)[] = Array.from({ length: settings.rounds }, () => null);
  if (!settings.specialRounds || mode.specialEvery <= 0 || mode.specialRounds.length === 0) return plan;
  const usable = mode.specialRounds.filter((s) => s !== 'final_battle');
  let last: SpecialRoundId | null = null;
  for (let n = 1; n < settings.rounds; n++) {
    if (n % mode.specialEvery !== 0 || usable.length === 0) continue;
    const options = usable.filter((s) => s !== last);
    const pool = options.length ? options : usable;
    const pick = pool[Math.floor(random() * pool.length)]!;
    plan[n - 1] = pick;
    last = pick;
  }
  if (mode.specialRounds.includes('final_battle') && settings.rounds >= 3) {
    plan[settings.rounds - 1] = 'final_battle';
  }
  return plan;
}

/** How in-sync a pair is, as a playful verdict. */
export function verdictFor(compatibility: number, answered: number): { title: string; emoji: string; line: string } {
  if (answered === 0) return { title: 'Mystery Pair', emoji: '❔', line: 'You didn’t answer enough to tell. Play again!' };
  if (compatibility >= 90) return { title: 'Soulmates', emoji: '💞', line: 'Same heart, two bodies. Honestly a little suspicious.' };
  if (compatibility >= 75) return { title: 'Twin Flames', emoji: '🔥', line: 'You finish each other’s… answers.' };
  if (compatibility >= 60) return { title: 'Perfect Pair', emoji: '💜', line: 'Seriously in sync — with just enough surprises.' };
  if (compatibility >= 45) return { title: 'Sweet Chaos', emoji: '🌪️', line: 'Half telepathy, half beautiful confusion.' };
  if (compatibility >= 30) return { title: 'Opposites Attract', emoji: '🧲', line: 'Different answers, same energy. It works.' };
  return { title: 'Beautiful Strangers', emoji: '👀', line: 'Plot twist: you’re still getting to know each other.' };
}
