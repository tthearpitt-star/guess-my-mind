// Shared types used by both the client and the server.
// Everything here is plain data (no classes) so it can travel over Socket.IO.

export type CategoryId =
  | 'everyday'
  | 'funny'
  | 'food'
  | 'family'
  | 'friendship'
  | 'romance'
  | 'future'
  | 'school'
  | 'personality'
  | 'travel'
  | 'entertainment'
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
  | 'perfect_match'
  | 'chaos'
  | 'memory'
  | 'reverse'
  | 'impossible'
  | 'speed'
  | 'friendship'
  | 'couple'
  | 'future'
  | 'family'
  | 'random_chaos';

export type SpecialRoundId =
  | 'impossible'
  | 'memory'
  | 'reverse'
  | 'perfect_match'
  | 'chaos'
  | 'double_or_nothing'
  | 'mystery'
  | 'final_battle';

export type ExplanationMode = 'off' | 'optional' | 'required';
export type QuestionKind = 'prediction' | 'trivia';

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

/** Fully resolved scoring + flow rules for one round. */
export interface RoundRules {
  timerSeconds: number; // 0 = untimed
  requiresPrediction: boolean;
  perspective: 'self' | 'reverse';
  predictionPoints: number;
  reasoningBonus: number;
  surpriseBonus: number;
  matchReward: number;
  speedBonusMax: number;
  memoryBonus: number;
  doubleOrNothing: boolean;
  doubleLoss: number;
  explanation: ExplanationMode;
  triviaPoints: number;
}

export interface ModeConfig {
  id: GameModeId;
  name: string;
  tagline: string;
  description: string;
  icon: string; // lucide icon name
  accent: string;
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
  categoryPool?: CategoryId[];
  difficulties?: Difficulty[];
}

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  emoji: string;
  description: string;
  color: string;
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
}

export type RoomStatus = 'lobby' | 'playing' | 'finished' | 'abandoned';
export type RoundPhase = 'answering' | 'locked' | 'revealed';

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: AvatarConfig;
  connected: boolean;
  ready: boolean;
  score: number;
  isHost: boolean;
  wantsRematch: boolean;
}

export interface OwnSubmission {
  personalChoice: ChoiceIndex | null;
  predictedChoice: ChoiceIndex | null;
  explanation: string;
  doubleDown: boolean;
}

export type ScoreReason =
  | 'PREDICTION_CORRECT'
  | 'REASONING_MATCH'
  | 'MEMORY_BONUS'
  | 'SURPRISE'
  | 'PERFECT_MATCH'
  | 'SPEED'
  | 'DOUBLE_WIN'
  | 'DOUBLE_LOSS'
  | 'TRIVIA_CORRECT';

export interface ScoreEventPublic {
  playerId: string;
  points: number;
  reason: ScoreReason;
  label: string;
}

export interface RevealedAnswer {
  personalChoice: ChoiceIndex | null;
  predictedChoice: ChoiceIndex | null;
  explanation: string;
  doubleDown: boolean;
  timedOut: boolean;
  elapsedMs: number | null;
}

export interface RevealPayload {
  roundId: string;
  syncCode: string;
  answers: Record<string, RevealedAnswer>;
  correctPrediction: Record<string, boolean>;
  matched: boolean;
  triviaAnswerIndex: ChoiceIndex | null;
  scoreEvents: ScoreEventPublic[];
  roundPoints: Record<string, number>;
  totals: Record<string, number>;
  commentary: string;
  /** predictorId -> true once the predicted player confirmed the reasoning. */
  reasoningGranted: Record<string, boolean>;
  /** predictorId -> whether the predicted player can still grant a bonus. */
  reasoningEligible: Record<string, boolean>;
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

export interface PlayerMatchStats {
  playerId: string;
  name: string;
  score: number;
  correctPredictions: number;
  predictionAttempts: number;
  accuracy: number; // 0-100
  reasoningBonuses: number;
  surpriseBonuses: number;
  matches: number;
  bestStreak: number;
  timesReadCorrectly: number;
}

export interface Highlight {
  roundNumber: number;
  questionText: string;
  playerId: string | null;
  detail: string;
}

export interface FinalSummary {
  matchId: string;
  winnerId: string | null;
  isDraw: boolean;
  stats: Record<string, PlayerMatchStats>;
  mostPredictableId: string | null;
  mostUnpredictableId: string | null;
  funniestAnswer: Highlight | null;
  biggestSurprise: Highlight | null;
  unexpectedMatch: Highlight | null;
  totalRounds: number;
  mode: GameModeId;
  completedAt: number;
}

export interface RoomSnapshot {
  code: string;
  status: RoomStatus;
  hostId: string;
  settings: RoomSettings;
  players: PublicPlayer[];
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
