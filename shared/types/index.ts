// Shared types used by both the client and the server.
// Everything here is plain data (no classes) so it can travel over Socket.IO.

export type CategoryId =
  | 'romance'
  | 'spicy'
  | 'whos'
  | 'deep'
  | 'adulting'
  | 'everyday'
  | 'funny'
  | 'food'
  | 'family'
  | 'friendship'
  | 'future'
  | 'school'
  | 'personality'
  | 'travel'
  | 'entertainment'
  | 'music'
  | 'darkfantasy'
  | 'survival'
  | 'money'
  | 'animals'
  | 'quiz'
  | 'random'
  | 'awkward'
  | 'memories';

export type Difficulty = 1 | 2 | 3;
export type ChoiceIndex = 0 | 1 | 2 | 3;

export type GameModeId =
  | 'classic'
  | 'romance'
  | 'spicy'
  | 'deep_talk'
  | 'chaos'
  | 'memory'
  | 'speed'
  | 'friendship'
  | 'family'
  | 'future'
  | 'impossible'
  | 'random_chaos';

export type SpecialRoundId =
  | 'heart_to_heart'
  | 'double_or_nothing'
  | 'speed_sync'
  | 'impossible'
  | 'memory'
  | 'chaos'
  | 'mystery'
  | 'final_battle';

export type ExplanationMode = 'off' | 'optional' | 'required';

/**
 * - choice:  everyone picks the option that's true for them.
 * - who:     "Who's more likely to…?" — choice 0 = "Me", 1 = "You", so the server compares
 *            the PERSON each player pointed at (Alice→"Me" matches Bob→"You").
 * - trivia:  a real fact question; the answer key stays on the server.
 */
export type QuestionKind = 'choice' | 'who' | 'trivia';

/** A question as clients see it. Trivia answer keys never appear here. */
export interface PublicQuestion {
  id: string;
  category: CategoryId;
  difficulty: Difficulty;
  text: string;
  choices: [string, string, string, string];
  kind: QuestionKind;
  explanationPrompt?: string;
  tags: string[];
}

/** Server-side question record (adds the optional trivia key). */
export interface QuestionRecord extends PublicQuestion {
  specialRounds: SpecialRoundId[];
  /** Only for kind === 'trivia'. Kept server-side until the reveal. */
  answerIndex?: ChoiceIndex;
}

/** Fully resolved scoring + flow rules for one round. All points go to the shared Sync Score. */
export interface RoundRules {
  timerSeconds: number; // 0 = untimed
  matchPoints: number;
  streakBonus: number; // extra points per consecutive match after the first
  streakCap: number;
  speedBonusMax: number;
  heartBonus: number; // a player "hearts" their partner's reason
  doubleOrNothing: boolean;
  doubleLoss: number;
  explanation: ExplanationMode;
  triviaBonus: number; // both picked the correct trivia answer
}

export interface ModeConfig {
  id: GameModeId;
  name: string;
  tagline: string;
  description: string;
  icon: string; // lucide icon name
  accent: string;
  /** Spicy modes need the host to confirm everyone is 18+. */
  adult?: boolean;
  defaultRounds: number;
  roundOptions: number[];
  defaultCategories: CategoryId[];
  difficulties: Difficulty[];
  rules: RoundRules;
  fixedTimer?: number;
  fixedExplanation?: ExplanationMode;
  specialRounds: SpecialRoundId[];
  specialEvery: number; // a special round every N rounds (0 = never)
  rulesText: string[];
}

export interface SpecialRoundConfig {
  id: SpecialRoundId;
  name: string;
  description: string;
  rulesText: string;
  icon: string;
}

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  emoji: string;
  description: string;
  color: string;
  adult?: boolean;
}

export interface AvatarConfig {
  hair: number;
  hairColor: number;
  outfit: number;
  accessory: number;
  color: string;
  skin: number;
  expression: number;
}

export interface RoomSettings {
  mode: GameModeId;
  rounds: number;
  categories: CategoryId[];
  specialRounds: boolean;
  timerSeconds: number;
  explanation: ExplanationMode;
  /** Host confirmed everyone is 18+ — unlocks the Spicy category and mode. */
  spicy: boolean;
}

export type RoomStatus = 'lobby' | 'playing' | 'finished' | 'abandoned';
export type RoundPhase = 'answering' | 'locked' | 'revealed';

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: AvatarConfig;
  connected: boolean;
  ready: boolean;
  /** Hearts this player's reasons received from their partner this match. */
  hearts: number;
  isHost: boolean;
  wantsRematch: boolean;
}

export interface OwnSubmission {
  choice: ChoiceIndex | null;
  explanation: string;
}

export type ScoreReason = 'MATCH' | 'STREAK' | 'SPEED' | 'HEART' | 'DOUBLE_WIN' | 'DOUBLE_LOSS' | 'TRIVIA_BONUS' | 'FINAL_SYNC';

/** A change to the shared Sync Score. `playerId` is set for hearts (who received it). */
export interface ScoreEventPublic {
  points: number;
  reason: ScoreReason;
  label: string;
  playerId: string | null;
}

export interface RevealedAnswer {
  choice: ChoiceIndex | null;
  explanation: string;
  timedOut: boolean;
  elapsedMs: number | null;
}

export interface RevealPayload {
  roundId: string;
  syncCode: string;
  answers: Record<string, RevealedAnswer>;
  matched: boolean;
  triviaAnswerIndex: ChoiceIndex | null;
  scoreEvents: ScoreEventPublic[];
  roundPoints: number;
  total: number;
  streak: number;
  commentary: string;
  /** giverId → true once that player hearted their partner's reason this round. */
  hearted: Record<string, boolean>;
  /** giverId → whether they can still heart their partner's reason. */
  canHeart: Record<string, boolean>;
}

export interface PublicRound {
  id: string;
  number: number;
  total: number;
  question: PublicQuestion;
  special: SpecialRoundId | null;
  rules: RoundRules;
  phase: RoundPhase;
  startedAt: number;
  deadline: number | null;
  paused: boolean;
  submitted: Record<string, boolean>;
  revealAt: number | null;
  syncCode: string | null;
  you: OwnSubmission | null;
  reveal: RevealPayload | null;
  nextReady: Record<string, boolean>;
}

/** The shared, cooperative score of the pair. */
export interface SyncState {
  score: number;
  matches: number;
  answered: number;
  streak: number;
  bestStreak: number;
  /** matches / answered rounds, 0-100. */
  compatibility: number;
}

export interface Highlight {
  roundNumber: number;
  questionText: string;
  playerId: string | null;
  detail: string;
}

export interface Verdict {
  title: string;
  emoji: string;
  line: string;
}

export interface CategorySync {
  category: CategoryId;
  matches: number;
  rounds: number;
}

export interface FinalSummary {
  matchId: string;
  mode: GameModeId;
  totalRounds: number;
  sync: SyncState;
  verdict: Verdict;
  names: Record<string, string>;
  hearts: Record<string, number>;
  avgSpeedMs: Record<string, number | null>;
  mostRomanticId: string | null;
  quickestId: string | null;
  bestCategory: CategorySync | null;
  worstCategory: CategorySync | null;
  sweetestMatch: Highlight | null;
  biggestMismatch: Highlight | null;
  funniestAnswer: Highlight | null;
  completedAt: number;
}

export interface RoomSnapshot {
  code: string;
  status: RoomStatus;
  hostId: string;
  settings: RoomSettings;
  players: PublicPlayer[];
  sync: SyncState;
  round: PublicRound | null;
  summary: FinalSummary | null;
  matchId: string | null;
  serverNow: number;
  youId: string;
}

export interface Ack<T = Record<string, never>> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface SessionInfo {
  playerId: string;
  sessionToken: string;
}

export interface ReactionEvent {
  id: string;
  from: string;
  emoji: string;
}

export interface NoticeEvent {
  kind: 'info' | 'warning' | 'success';
  message: string;
}
