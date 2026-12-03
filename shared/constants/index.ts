import type { CategoryId, CategoryMeta, RoomSettings } from '../types/index.ts';

export * from './modes.ts';

export const GAME_NAME = 'GUESS MY MIND';
export const TAGLINE = "Let's see how well you actually know each other's minds.";
export const SUB_TAGLINE = 'You think you know them? Prove it.';

export const MAX_PLAYERS = 2; // engine is written for N players; v1 ships 2-player rooms
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const NAME_MAX = 20;
export const EXPLANATION_MAX = 140;
export const REVEAL_COUNTDOWN_MS = 3200;
export const MIN_ROUNDS = 5;
export const MAX_ROUNDS = 30;
export const TIMER_OPTIONS = [0, 15, 20, 30, 45, 60, 90] as const;

export const REACTION_EMOJIS = ['😂', '😮', '🤔', '🔥', '💜', '🙈', '👏', '😅', '🤯', '😎'] as const;

export const CATEGORIES: CategoryMeta[] = [
  { id: 'everyday', name: 'Everyday Life', emoji: '☀️', description: 'Free days, chores, plans and tiny daily choices.', color: '#38BDF8' },
  { id: 'funny', name: 'Funny & Chaotic', emoji: '🤪', description: 'Who panics, who laughs, who accidentally goes viral.', color: '#F472B6' },
  { id: 'food', name: 'Food & Drink', emoji: '🍜', description: 'Midnight orders, street food and forever-snacks.', color: '#FB923C' },
  { id: 'family', name: 'Family', emoji: '🏡', description: 'Traditions, road trips and that one relative.', color: '#FBBF24' },
  { id: 'friendship', name: 'Friendship', emoji: '🤝', description: 'Loyalty, inside jokes and forgotten birthdays.', color: '#34D399' },
  { id: 'romance', name: 'Romance', emoji: '💌', description: 'Sweet gestures, dates and surprises. Always wholesome.', color: '#FB7185' },
  { id: 'future', name: 'Future & Dreams', emoji: '🚀', description: 'Dream homes, careers and where life is heading.', color: '#A78BFA' },
  { id: 'school', name: 'School & College', emoji: '🎓', description: 'Surprise tests, forgotten assignments and campus life.', color: '#60A5FA' },
  { id: 'personality', name: 'Personality', emoji: '🧠', description: 'How you react, recharge and handle change.', color: '#C084FC' },
  { id: 'travel', name: 'Travel', emoji: '✈️', description: 'Mountains vs beaches, road trips and first photos.', color: '#2DD4BF' },
  { id: 'entertainment', name: 'Entertainment & Anime', emoji: '🎬', description: 'Fictional worlds, roommates and superpowers.', color: '#F87171' },
  { id: 'darkfantasy', name: 'Dark Fantasy', emoji: '🏰', description: 'Haunted castles, wizards and enchanted forests.', color: '#818CF8' },
  { id: 'survival', name: 'Survival & Adventure', emoji: '🧭', description: 'Deserted islands and very fictional apocalypses.', color: '#84CC16' },
  { id: 'money', name: 'Money & Shopping', emoji: '💸', description: 'First paychecks, dream purchases and splurges.', color: '#22C55E' },
  { id: 'animals', name: 'Animals & Pets', emoji: '🐾', description: 'Dream pets, dragons and talking cats.', color: '#F59E0B' },
  { id: 'quiz', name: 'Quiz & Knowledge', emoji: '🔭', description: 'Planets, eras, inventions — plus a few real trivia rounds.', color: '#0EA5E9' },
  { id: 'random', name: 'Random Unexpected', emoji: '🎲', description: 'Paused time, video-game worlds and phones with opinions.', color: '#E879F9' },
  { id: 'awkward', name: 'Awkward & Bold', emoji: '🙈', description: 'Harmless habits, blushing moments and wrong-chat texts.', color: '#F43F5E' },
  { id: 'memories', name: 'Shared Memories', emoji: '📸', description: 'Your history together — the stuff only you two know.', color: '#FDE68A' },
];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as CategoryId[];

export const categoryById = (id: CategoryId): CategoryMeta =>
  CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0]!;

// Avatar options. Indices are validated on the server.
export const AVATAR_COLORS = ['#9333EA', '#38BDF8', '#F472B6', '#FBBF24', '#34D399', '#F87171', '#A78BFA', '#2DD4BF'] as const;
export const SKIN_TONES = ['#FFE0C7', '#F5C9A3', '#E0A877', '#C68650', '#8D5A34', '#5C3A21'] as const;
export const HAIR_STYLES = ['Spiky', 'Bob', 'Bun', 'Mohawk', 'Curly', 'Long', 'Buzz', 'Cap'] as const;
export const OUTFITS = ['Hoodie', 'Jacket', 'Robe', 'Tee', 'Armor', 'Sweater'] as const;
export const ACCESSORIES = ['None', 'Glasses', 'Headphones', 'Crown', 'Cat Ears', 'Halo', 'Star Visor'] as const;
export const EXPRESSIONS = ['Smile', 'Smirk', 'Wide-eyed', 'Chill'] as const;
export const HAIR_COLORS = ['#1F1235', '#3B2416', '#7C4A1E', '#E2B048', '#C0C0D0', '#F472B6', '#38BDF8', '#9333EA'] as const;

export const DEFAULT_AVATAR = {
  hair: 0,
  hairColor: 0,
  outfit: 0,
  accessory: 0,
  color: AVATAR_COLORS[0],
  skin: 1,
  expression: 0,
};

export const DEFAULT_SETTINGS: RoomSettings = {
  mode: 'classic',
  rounds: 20,
  categories: [
    'everyday', 'funny', 'food', 'personality', 'travel', 'entertainment', 'future', 'friendship',
    'money', 'animals', 'random', 'school', 'quiz', 'darkfantasy', 'survival',
  ],
  specialRounds: true,
  timerSeconds: 45,
  explanation: 'optional',
};
