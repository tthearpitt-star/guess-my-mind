import { create } from 'zustand';
import type { PublicPlayer, RoomSnapshot } from '@shared/types/index.ts';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'offline';
export type AvatarReaction = 'idle' | 'thinking' | 'confused' | 'laughing' | 'surprised' | 'celebrating' | 'facepalm' | 'victory';

export interface FloatingReaction {
  id: string;
  from: string;
  emoji: string;
  at: number;
}

interface GameState {
  connection: ConnectionStatus;
  playerId: string | null;
  room: RoomSnapshot | null;
  /** serverNow - Date.now(), used to display server-authoritative timers. */
  clockOffset: number;
  reactions: FloatingReaction[];
  /** Short-lived avatar reactions triggered by emoji (playerId → reaction). */
  emotes: Record<string, { reaction: AvatarReaction; until: number }>;
  revealSeen: Record<string, boolean>;
  setConnection: (c: ConnectionStatus) => void;
  setPlayerId: (id: string) => void;
  setRoom: (room: RoomSnapshot) => void;
  clearRoom: () => void;
  addReaction: (r: Omit<FloatingReaction, 'at'>) => void;
  emote: (playerId: string, reaction: AvatarReaction, ms?: number) => void;
  markRevealSeen: (roundId: string) => void;
}

export const useGame = create<GameState>((set, get) => ({
  connection: 'idle',
  playerId: null,
  room: null,
  clockOffset: 0,
  reactions: [],
  emotes: {},
  revealSeen: {},
  setConnection: (connection) => set({ connection }),
  setPlayerId: (playerId) => set({ playerId }),
  setRoom: (room) => {
    // Smooth the offset so a single slow packet doesn't make timers jump.
    const sample = room.serverNow - Date.now();
    const prev = get().clockOffset;
    const clockOffset = get().room ? prev * 0.6 + sample * 0.4 : sample;
    set({ room, clockOffset });
  },
  clearRoom: () => set({ room: null, reactions: [], emotes: {} }),
  addReaction: (r) => {
    const at = Date.now();
    set({ reactions: [...get().reactions.filter((x) => at - x.at < 3000).slice(-10), { ...r, at }] });
  },
  emote: (playerId, reaction, ms = 2200) =>
    set({ emotes: { ...get().emotes, [playerId]: { reaction, until: Date.now() + ms } } }),
  markRevealSeen: (roundId) => set({ revealSeen: { ...get().revealSeen, [roundId]: true } }),
}));

// ───────────── selectors ─────────────

export function me(room: RoomSnapshot | null): PublicPlayer | undefined {
  return room?.players.find((p) => p.id === room.youId);
}

export function opponent(room: RoomSnapshot | null): PublicPlayer | undefined {
  return room?.players.find((p) => p.id !== room.youId);
}

export const serverNow = () => Date.now() + useGame.getState().clockOffset;
