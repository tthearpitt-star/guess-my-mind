import type {
  AvatarConfig,
  ChoiceIndex,
  FinalSummary,
  RoomSettings,
  ScoreEventPublic,
} from '../../../shared/types/index.ts';

export interface Clock {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const systemClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => {
    const t = setTimeout(fn, ms);
    // Never keep the process alive just for a game timer.
    if (typeof t === 'object' && t && 'unref' in t) (t as { unref: () => void }).unref();
    return t;
  },
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export interface PlayerProfile {
  id: string;
  name: string;
  avatar: AvatarConfig;
}

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

/**
 * Persistence is optional and fire-and-forget: the live game is always served from memory
 * (server-authoritative), and the database keeps a durable record when DATABASE_URL is set.
 */
export interface Persistence {
  readonly enabled: boolean;
  upsertUser(p: PlayerProfile, sessionHash?: string): void;
  roomOpened(room: { id: string; code: string; hostId: string; settings: RoomSettings }): void;
  roomStatus(roomId: string, status: 'LOBBY' | 'PLAYING' | 'FINISHED' | 'ABANDONED'): void;
  roomPlayer(roomId: string, playerId: string, ready: boolean, connected: boolean): void;
  roundStarted(r: { id: string; roomId: string; matchId: string; roundNumber: number; questionId: string; special: string | null }): void;
  answerLocked(a: {
    roundId: string;
    playerId: string;
    personalChoice: ChoiceIndex | null;
    predictedChoice: ChoiceIndex | null;
    explanation: string;
    doubleDown: boolean;
    submittedAt: number;
  }): void;
  roundRevealed(roundId: string, syncCode: string): void;
  scoreEvents(roundId: string, events: ScoreEventPublic[]): void;
  matchCompleted(m: { roomId: string; summary: FinalSummary; finalScores: Record<string, number> }): void;
}

export const noopPersistence: Persistence = {
  enabled: false,
  upsertUser: () => {},
  roomOpened: () => {},
  roomStatus: () => {},
  roomPlayer: () => {},
  roundStarted: () => {},
  answerLocked: () => {},
  roundRevealed: () => {},
  scoreEvents: () => {},
  matchCompleted: () => {},
};
