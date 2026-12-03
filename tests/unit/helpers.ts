import { DEFAULT_AVATAR, DEFAULT_SETTINGS } from '../../shared/constants/index.ts';
import type { RoomSettings, RoomSnapshot } from '../../shared/types/index.ts';
import { loadQuestionBank } from '../../server/src/game/questions/index.ts';
import { Room } from '../../server/src/game/Room.ts';
import { RoomManager } from '../../server/src/game/RoomManager.ts';
import { noopPersistence, type Clock, type PlayerProfile } from '../../server/src/types/index.ts';

interface Timer {
  at: number;
  fn: () => void;
}

/** Deterministic clock: timers only fire when the test advances time. */
export class FakeClock implements Clock {
  t = 1_700_000_000_000;
  private timers: Timer[] = [];
  now() {
    return this.t;
  }
  setTimeout(fn: () => void, ms: number) {
    const timer = { at: this.t + ms, fn };
    this.timers.push(timer);
    return timer;
  }
  clearTimeout(handle: unknown) {
    this.timers = this.timers.filter((x) => x !== handle);
  }
  advance(ms: number) {
    const end = this.t + ms;
    for (;;) {
      const due = this.timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      this.timers = this.timers.filter((x) => x !== due);
      this.t = due.at;
      due.fn();
    }
    this.t = end;
  }
}

export function seededRandom(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export const alice: PlayerProfile = { id: 'player-alice', name: 'Alice', avatar: { ...DEFAULT_AVATAR } };
export const bob: PlayerProfile = { id: 'player-bob', name: 'Bob', avatar: { ...DEFAULT_AVATAR, hair: 2 } };

export function setup(settings: Partial<RoomSettings> = {}) {
  const clock = new FakeClock();
  let n = 0;
  /** Every snapshot each player would have been sent, in order. */
  const sent: Record<string, RoomSnapshot[]> = { [alice.id]: [], [bob.id]: [] };
  const manager = new RoomManager({
    clock,
    random: seededRandom(7),
    newId: () => `id-${++n}`,
    questions: loadQuestionBank(),
    persistence: noopPersistence,
    onChange: (room: Room) => {
      for (const p of room.players) sent[p.id]?.push(room.snapshotFor(p.id));
    },
  });
  const room = manager.create(alice, { ...DEFAULT_SETTINGS, ...settings });
  return { clock, manager, room, sent };
}

/** Create, join, ready up and start. */
export function startedGame(settings: Partial<RoomSettings> = {}) {
  const ctx = setup(settings);
  const joined = ctx.manager.join(ctx.room.code, bob);
  if (!joined.ok) throw new Error(joined.error);
  ctx.room.setReady(alice.id, true);
  ctx.room.setReady(bob.id, true);
  const started = ctx.room.start(alice.id);
  if (!started.ok) throw new Error(started.error);
  return ctx;
}

export function answer(room: Room, playerId: string, choice: number, explanation = '') {
  const r = room.round!;
  return room.submit(playerId, { roundId: r.id, questionId: r.question.id, choice, explanation });
}

/** Force a specific question into the current round (for deterministic who/trivia tests). */
export function forceQuestion(room: Room, id: string) {
  const q = loadQuestionBank().find((x) => x.id === id);
  if (!q) throw new Error(`no question ${id}`);
  room.round!.question = q;
}
