import type { CategoryMeta, GameModeId, ModeConfig, SpecialRoundConfig } from '@shared/types/index.ts';
import { storage } from './storage';

const BASE = (import.meta.env.VITE_SERVER_URL as string | undefined) ?? '';

export interface CategoryInfo extends CategoryMeta {
  count: number;
  byDifficulty: number[];
  samples: string[];
}

export interface Meta {
  modes: ModeConfig[];
  specials: SpecialRoundConfig[];
  categories: CategoryInfo[];
  totalQuestions: number;
}

let metaPromise: Promise<Meta> | null = null;

export function fetchMeta(): Promise<Meta> {
  metaPromise ??= fetch(`${BASE}/api/meta`).then((r) => {
    if (!r.ok) throw new Error('meta');
    return r.json() as Promise<Meta>;
  });
  metaPromise.catch(() => (metaPromise = null));
  return metaPromise;
}

export interface RoomPreview {
  exists: boolean;
  joinable?: boolean;
  hostName?: string;
  mode?: GameModeId;
  spicy?: boolean;
  players?: number;
}

export async function fetchRoomPreview(code: string): Promise<RoomPreview> {
  try {
    const r = await fetch(`${BASE}/api/rooms/${encodeURIComponent(code)}`);
    if (r.status === 404) return { exists: false };
    return (await r.json()) as RoomPreview;
  } catch {
    return { exists: false };
  }
}

export interface ServerMatch {
  id: string;
  mode: string;
  completedAt: string;
  syncScore: number;
  compatibility: number;
  verdict: string;
  names: Record<string, string>;
}

export async function fetchServerHistory(): Promise<{ enabled: boolean; playerId?: string; matches: ServerMatch[] }> {
  const token = storage.getToken();
  if (!token) return { enabled: false, matches: [] };
  try {
    const r = await fetch(`${BASE}/api/me/matches`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return { enabled: false, matches: [] };
    return await r.json();
  } catch {
    return { enabled: false, matches: [] };
  }
}
