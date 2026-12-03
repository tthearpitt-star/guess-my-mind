import type { AvatarConfig, FinalSummary } from '@shared/types/index.ts';

const KEYS = {
  token: 'gmm.session',
  profile: 'gmm.profile',
  settings: 'gmm.settings',
  stats: 'soulsync.stats',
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
  partner: string;
  syncScore: number;
  compatibility: number;
  verdict: string;
}

export interface LocalStats {
  gamesPlayed: number;
  totalMatches: number;
  totalAnswered: number;
  bestCompatibility: number;
  bestStreak: number;
  bestSyncScore: number;
  heartsReceived: number;
  history: MatchRecord[];
}

export const EMPTY_STATS: LocalStats = {
  gamesPlayed: 0,
  totalMatches: 0,
  totalAnswered: 0,
  bestCompatibility: 0,
  bestStreak: 0,
  bestSyncScore: 0,
  heartsReceived: 0,
  history: [],
};

export const storage = {
  getToken: () => read<string>(KEYS.token),
  setToken: (t: string) => write(KEYS.token, t),
  getProfile: () => read<StoredProfile>(KEYS.profile),
  setProfile: (p: StoredProfile) => write(KEYS.profile, p),
  getSettings: <T>() => read<T>(KEYS.settings),
  setSettings: (s: unknown) => write(KEYS.settings, s),
  getStats: (): LocalStats => {
    const saved = read<LocalStats>(KEYS.stats);
    return { ...EMPTY_STATS, ...(saved ?? {}), history: Array.isArray(saved?.history) ? saved.history : [] };
  },

  /** Fold a finished match into local stats exactly once per match id. */
  recordMatch(summary: FinalSummary, me: string): LocalStats {
    const stats = storage.getStats();
    if (stats.history.some((h) => h.matchId === summary.matchId)) return stats;
    const partnerId = Object.keys(summary.names).find((id) => id !== me);
    const { sync } = summary;
    const next: LocalStats = {
      gamesPlayed: stats.gamesPlayed + 1,
      totalMatches: stats.totalMatches + sync.matches,
      totalAnswered: stats.totalAnswered + sync.answered,
      bestCompatibility: Math.max(stats.bestCompatibility, sync.compatibility),
      bestStreak: Math.max(stats.bestStreak, sync.bestStreak),
      bestSyncScore: Math.max(stats.bestSyncScore, sync.score),
      heartsReceived: stats.heartsReceived + (summary.hearts[me] ?? 0),
      history: [
        {
          matchId: summary.matchId,
          date: summary.completedAt,
          mode: summary.mode,
          partner: (partnerId && summary.names[partnerId]) || 'Partner',
          syncScore: sync.score,
          compatibility: sync.compatibility,
          verdict: `${summary.verdict.emoji} ${summary.verdict.title}`,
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
