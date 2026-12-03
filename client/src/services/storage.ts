import type { AvatarConfig, FinalSummary } from '@shared/types/index.ts';

const KEYS = {
  token: 'gmm.session',
  profile: 'gmm.profile',
  settings: 'gmm.settings',
  stats: 'gmm.stats',
} as const;

// Storage can throw (private mode, disabled storage, embedded webviews) — never let that crash the game.
function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export interface StoredProfile {
  name: string;
  avatar: AvatarConfig;
}

export interface MatchRecord {
  matchId: string;
  date: number;
  mode: string;
  opponent: string;
  myScore: number;
  theirScore: number;
  result: 'win' | 'loss' | 'draw';
  accuracy: number;
}

export interface LocalStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  predictionsCorrect: number;
  predictionsTotal: number;
  bestStreak: number;
  totalPoints: number;
  reasoningBonuses: number;
  history: MatchRecord[];
}

export const EMPTY_STATS: LocalStats = {
  gamesPlayed: 0,
  wins: 0,
  losses: 0,
  draws: 0,
  predictionsCorrect: 0,
  predictionsTotal: 0,
  bestStreak: 0,
  totalPoints: 0,
  reasoningBonuses: 0,
  history: [],
};

export const storage = {
  getToken: () => read<string>(KEYS.token),
  setToken: (t: string) => write(KEYS.token, t),
  getProfile: () => read<StoredProfile>(KEYS.profile),
  setProfile: (p: StoredProfile) => write(KEYS.profile, p),
  getSettings: <T>() => read<T>(KEYS.settings),
  setSettings: (s: unknown) => write(KEYS.settings, s),
  getStats: (): LocalStats => ({ ...EMPTY_STATS, ...(read<LocalStats>(KEYS.stats) ?? {}) }),

  /** Fold a finished match into local stats exactly once per match id. */
  recordMatch(summary: FinalSummary, me: string): LocalStats {
    const stats = storage.getStats();
    if (stats.history.some((h) => h.matchId === summary.matchId)) return stats;
    const mine = summary.stats[me];
    const theirs = Object.values(summary.stats).find((s) => s.playerId !== me);
    if (!mine) return stats;
    const result: MatchRecord['result'] = summary.isDraw ? 'draw' : summary.winnerId === me ? 'win' : 'loss';
    const next: LocalStats = {
      gamesPlayed: stats.gamesPlayed + 1,
      wins: stats.wins + (result === 'win' ? 1 : 0),
      losses: stats.losses + (result === 'loss' ? 1 : 0),
      draws: stats.draws + (result === 'draw' ? 1 : 0),
      predictionsCorrect: stats.predictionsCorrect + mine.correctPredictions,
      predictionsTotal: stats.predictionsTotal + mine.predictionAttempts,
      bestStreak: Math.max(stats.bestStreak, mine.bestStreak),
      totalPoints: stats.totalPoints + mine.score,
      reasoningBonuses: stats.reasoningBonuses + mine.reasoningBonuses,
      history: [
        {
          matchId: summary.matchId,
          date: summary.completedAt,
          mode: summary.mode,
          opponent: theirs?.name ?? 'Opponent',
          myScore: mine.score,
          theirScore: theirs?.score ?? 0,
          result,
          accuracy: mine.accuracy,
        },
        ...stats.history,
      ].slice(0, 25),
    };
    write(KEYS.stats, next);
    return next;
  },

  clearAll() {
    try {
      for (const k of Object.values(KEYS)) localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};
