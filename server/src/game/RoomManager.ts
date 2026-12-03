import { randomInt } from 'node:crypto';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '../../../shared/constants/index.ts';
import type { RoomSettings } from '../../../shared/types/index.ts';
import type { PlayerProfile, Result } from '../types/index.ts';
import { Room, type RoomDeps } from './Room.ts';

export interface SweepLimits {
  lobbyIdleMs: number;
  allDisconnectedMs: number;
  finishedMs: number;
}

export const DEFAULT_SWEEP: SweepLimits = {
  lobbyIdleMs: 60 * 60_000,
  allDisconnectedMs: 15 * 60_000,
  finishedMs: 30 * 60_000,
};

/** Owns every live room and the player → room index. */
export class RoomManager {
  private rooms = new Map<string, Room>();
  private playerRoom = new Map<string, string>();
  private readonly deps: RoomDeps;

  constructor(deps: RoomDeps) {
    this.deps = deps;
  }

  get size(): number {
    return this.rooms.size;
  }

  private newCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Could not allocate a room code');
  }

  roomOf(playerId: string): Room | undefined {
    const code = this.playerRoom.get(playerId);
    return code ? this.rooms.get(code) : undefined;
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  create(host: PlayerProfile, settings: RoomSettings): Room {
    this.leave(host.id);
    const room = new Room(this.newCode(), host, settings, this.deps);
    this.rooms.set(room.code, room);
    this.playerRoom.set(host.id, room.code);
    return room;
  }

  join(code: string, profile: PlayerProfile): Result<Room> {
    const room = this.rooms.get(code);
    if (!room || room.status === 'abandoned') return { ok: false, error: 'No room with that code.' };
    const current = this.roomOf(profile.id);
    if (current && current !== room) this.leave(profile.id);
    const res = room.addPlayer(profile);
    if (!res.ok) return res;
    this.playerRoom.set(profile.id, room.code);
    return { ok: true, data: room };
  }

  leave(playerId: string): Room | undefined {
    const room = this.roomOf(playerId);
    if (!room) return undefined;
    this.playerRoom.delete(playerId);
    room.removePlayer(playerId);
    if (room.isEmpty()) this.close(room);
    return room;
  }

  close(room: Room): string[] {
    room.dispose();
    this.rooms.delete(room.code);
    const affected = room.players.map((p) => p.id);
    for (const id of affected) if (this.playerRoom.get(id) === room.code) this.playerRoom.delete(id);
    return affected;
  }

  /** Remove abandoned and idle rooms. Returns closed rooms with the players that were still inside. */
  sweep(now: number, limits: SweepLimits = DEFAULT_SWEEP): { code: string; playerIds: string[] }[] {
    const closed: { code: string; playerIds: string[] }[] = [];
    for (const room of [...this.rooms.values()]) {
      const idle = now - room.lastActivity;
      const anyoneHere = room.players.some((p) => p.connected);
      const expire =
        room.isEmpty() ||
        (room.status === 'abandoned' && idle > 60_000) ||
        (!anyoneHere && idle > limits.allDisconnectedMs) ||
        (room.status === 'lobby' && idle > limits.lobbyIdleMs) ||
        (room.status === 'finished' && idle > limits.finishedMs);
      if (expire) {
        if (!room.isEmpty() && room.status === 'playing') {
          this.deps.persistence.roomStatus(room.id, 'ABANDONED');
        }
        closed.push({ code: room.code, playerIds: this.close(room) });
      }
    }
    return closed;
  }
}
