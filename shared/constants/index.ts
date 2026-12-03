import type { CategoryId, CategoryMeta, RoomSettings } from '../types/index.ts';

export * from './modes.ts';

export const GAME_NAME = 'SOUL SYNC';
export const TAGLINE = 'Answer apart. Match together.';
export const SUB_TAGLINE = 'Two hearts, one answer?';

export const MAX_PLAYERS = 2; // engine is written for N players; v1 ships 2-player rooms
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const NAME_MAX = 20;
export const EXPLANATION_MAX = 140;
export const REVEAL_COUNTDOWN_MS = 3200;
export const MIN_ROUNDS = 5;
export const MAX_ROUNDS = 30;
export const TIMER_OPTIONS = [0, 15, 20, 30, 45, 60, 90] as const;

export const REACTION_EMOJIS = ['😍', '😂', '🔥', '💞', '🙈', '😏', '😮', '🤔', '👏', '🥺'] as const;

export const CATEGORIES: CategoryMeta[] = [
  { id: 'romance', name: 'Romance', emoji: '💌', description: 'Dates, surprises, love languages and butterflies.', color: '#FB7185' },
  { id: 'spicy', name: 'Spicy 18+', emoji: '🌶️', description: 'Flirty, cheeky and a little bit dangerous. Adults only.', color: '#EF4444', adult: true },
  { id: 'whos', name: 'Who’s More Likely', emoji: '👉', description: 'Point at the guilty one — you both have to agree.', color: '#F472B6' },
  { id: 'deep', name: 'Deep Talk', emoji: '💭', description: 'Values, dreams, fears and what love really means.', color: '#A78BFA' },
  { id: 'adulting', name: 'Adulting & After Hours', emoji: '🥂', description: 'Bills, hangovers, dating apps and other grown-up chaos.', color: '#F59E0B' },
  { id: 'everyday', name: 'Everyday Life', emoji: '☀️', description: 'Free days, chores, plans and tiny daily choices.', color: '#38BDF8' },
  { id: 'funny', name: 'Funny & Chaotic', emoji: '🤪', description: 'Who panics, who laughs, who accidentally goes viral.', color: '#E879F9' },
  { id: 'food', name: 'Food & Drink', emoji: '🍜', description: 'Midnight orders, street food and forever-snacks.', color: '#FB923C' },
  { id: 'family', name: 'Family', emoji: '🏡', description: 'Traditions, road trips and that one relative.', color: '#FBBF24' },
  { id: 'friendship', name: 'Friendship', emoji: '🤝', description: 'Loyalty, inside jokes and forgotten birthdays.', color: '#34D399' },
  { id: 'future', name: 'Future & Dreams', emoji: '🚀', description: 'Dream homes, careers and where life is heading.', color: '#818CF8' },
  { id: 'school', name: 'School & College', emoji: '🎓', description: 'Surprise tests, forgotten assignments and campus life.', color: '#60A5FA' },
  { id: 'personality', name: 'Personality', emoji: '🧠', description: 'How you react, recharge and handle change.', color: '#C084FC' },
  { id: 'travel', name: 'Travel', emoji: '✈️', description: 'Mountains vs beaches, road trips and first photos.', color: '#2DD4BF' },
  { id: 'entertainment', name: 'Movies, Shows & Anime', emoji: '🎬', description: 'Fictional worlds, roommates and superpowers.', color: '#F87171' },
  { id: 'music', name: 'Music & Vibes', emoji: '🎧', description: 'Playlists, concerts, karaoke and car songs.', color: '#22D3EE' },
  { id: 'darkfantasy', name: 'Dark Fantasy', emoji: '🏰', description: 'Haunted castles, wizards and enchanted forests.', color: '#6366F1' },
  { id: 'survival', name: 'Survival & Adventure', emoji: '🧭', description: 'Deserted islands and very fictional apocalypses.', color: '#84CC16' },
  { id: 'money', name: 'Money & Shopping', emoji: '💸', description: 'First paychecks, dream purchases and splurges.', color: '#22C55E' },
  { id: 'animals', name: 'Animals & Pets', emoji: '🐾', description: 'Dream pets, dragons and talking cats.', color: '#EAB308' },
  { id: 'quiz', name: 'Quiz & Knowledge', emoji: '🔭', description: 'Planets, eras, inventions — plus real trivia rounds.', color: '#0EA5E9' },
  { id: 'random', name: 'Random Unexpected', emoji: '🎲', description: 'Paused time, video-game worlds and phones with opinions.', color: '#D946EF' },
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

/** Categories that need the room's 18+ confirmation. */
export const ADULT_CATEGORIES: CategoryId[] = CATEGORIES.filter((c) => c.adult).map((c) => c.id);

export const DEFAULT_SETTINGS: RoomSettings = {
  mode: 'classic',
  rounds: 15,
  categories: ['romance', 'whos', 'everyday', 'funny', 'food', 'personality', 'travel', 'entertainment', 'music', 'future', 'adulting', 'animals', 'random'],
  specialRounds: true,
  timerSeconds: 45,
  explanation: 'optional',
  spicy: false,
};
