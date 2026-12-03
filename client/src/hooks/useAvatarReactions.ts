import type { RoomSnapshot } from '@shared/types/index.ts';
import type { AvatarReaction } from '../stores/gameStore';

/** Derive what each avatar should be doing from the authoritative room state. */
export function reactionFor(room: RoomSnapshot | null, playerId: string): AvatarReaction {
  if (!room) return 'idle';
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return 'idle';
  if (!player.connected) return 'confused';
  if (room.status === 'finished' && room.summary) {
    if (room.summary.isDraw) return 'celebrating';
    return room.summary.winnerId === playerId ? 'victory' : 'laughing';
  }
  if (room.status === 'lobby') return player.ready ? 'celebrating' : 'idle';
  const r = room.round;
  if (!r) return 'idle';
  if (r.phase === 'answering') return r.submitted[playerId] ? 'idle' : 'thinking';
  if (r.phase === 'locked') return 'surprised';
  if (r.reveal) {
    if (r.reveal.correctPrediction[playerId]) return 'celebrating';
    if (r.reveal.matched) return 'laughing';
    return r.number % 2 ? 'facepalm' : 'confused';
  }
  return 'idle';
}
