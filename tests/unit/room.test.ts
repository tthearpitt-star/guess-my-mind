import { describe, expect, it } from 'vitest';
import { REVEAL_COUNTDOWN_MS } from '../../shared/constants/index.ts';
import { alice, answer, bob, forceQuestion, setup, startedGame } from './helpers.ts';

const plain = { specialRounds: false, rounds: 5, categories: ['everyday' as const], timerSeconds: 45 };

describe('room lifecycle', () => {
  it('lets a second player join with the code and blocks a third', () => {
    const { manager, room } = setup(plain);
    expect(manager.join(room.code, bob).ok).toBe(true);
    expect(manager.join(room.code, { ...bob, id: 'player-carol', name: 'Carol' }).ok).toBe(false);
    expect(manager.join('ZZZZZZ', bob).ok).toBe(false);
  });

  it('only lets the host start, and only when both players are ready', () => {
    const { manager, room } = setup(plain);
    manager.join(room.code, bob);
    expect(room.start(alice.id).ok).toBe(false);
    room.setReady(alice.id, true);
    room.setReady(bob.id, true);
    expect(room.start(bob.id).ok).toBe(false);
    expect(room.start(alice.id).ok).toBe(true);
    expect(room.status).toBe('playing');
  });

  it('refuses Spicy mode without the 18+ confirmation', () => {
    const { manager, room } = setup({ ...plain, mode: 'spicy', spicy: false });
    manager.join(room.code, bob);
    room.setReady(alice.id, true);
    room.setReady(bob.id, true);
    expect(room.start(alice.id).ok).toBe(false);
  });

  it('sends both players the same question', () => {
    const { room } = startedGame(plain);
    const a = room.snapshotFor(alice.id).round!;
    const b = room.snapshotFor(bob.id).round!;
    expect(a.id).toBe(b.id);
    expect(a.question.id).toBe(b.question.id);
    expect(a.phase).toBe('answering');
  });
});

describe('private answers and simultaneous reveal', () => {
  it('never shows a partner’s answer before both lock in', () => {
    const { room, sent, clock } = startedGame(plain);
    const secret = 'SECRET-REASON-FROM-ALICE';
    expect(answer(room, alice.id, 2, secret).ok).toBe(true);

    const bobView = room.snapshotFor(bob.id);
    expect(bobView.round!.submitted[alice.id]).toBe(true);
    expect(bobView.round!.you).toBeNull();
    expect(bobView.round!.reveal).toBeNull();
    expect(JSON.stringify(bobView)).not.toContain(secret);
    expect(room.snapshotFor(alice.id).round!.you?.choice).toBe(2);
    for (const snap of sent[bob.id]!) expect(JSON.stringify(snap)).not.toContain(secret);

    expect(answer(room, bob.id, 1).ok).toBe(true);
    const locked = room.snapshotFor(bob.id).round!;
    expect(locked.phase).toBe('locked');
    expect(locked.reveal).toBeNull();
    expect(JSON.stringify(room.snapshotFor(bob.id))).not.toContain(secret);

    clock.advance(REVEAL_COUNTDOWN_MS);
    const revealed = room.snapshotFor(bob.id).round!;
    expect(revealed.phase).toBe('revealed');
    expect(revealed.reveal!.answers[alice.id]!.explanation).toBe(secret);
  });

  it('reveals the same thing to both players with the same sync code', () => {
    const { room, clock } = startedGame(plain);
    answer(room, alice.id, 0);
    answer(room, bob.id, 0);
    const a = room.snapshotFor(alice.id).round!;
    const b = room.snapshotFor(bob.id).round!;
    expect(a.syncCode).toBeTruthy();
    expect(a.syncCode).toBe(b.syncCode);
    clock.advance(REVEAL_COUNTDOWN_MS - 1);
    expect(room.round!.phase).toBe('locked');
    clock.advance(1);
    expect(room.snapshotFor(alice.id).round!.reveal).toEqual(room.snapshotFor(bob.id).round!.reveal);
  });
});

describe('sync scoring', () => {
  it('scores a match for the pair and ignores duplicate submissions', () => {
    const { room, clock } = startedGame(plain);
    expect(answer(room, alice.id, 3).ok).toBe(true);
    const dup = answer(room, alice.id, 3);
    expect(dup.ok && dup.data?.duplicate).toBe(true);
    expect(answer(room, alice.id, 1).ok).toBe(false); // can't change a locked answer
    answer(room, bob.id, 3);
    clock.advance(REVEAL_COUNTDOWN_MS);
    expect(room.round!.reveal!.matched).toBe(true);
    expect(room.sync.score).toBe(10);
    expect(room.sync.matches).toBe(1);
    expect(room.sync.compatibility).toBe(100);
    answer(room, alice.id, 3);
    expect(room.sync.score).toBe(10);
  });

  it('gives no points for different answers', () => {
    const { room, clock } = startedGame(plain);
    answer(room, alice.id, 0);
    answer(room, bob.id, 1);
    clock.advance(REVEAL_COUNTDOWN_MS);
    expect(room.round!.reveal!.matched).toBe(false);
    expect(room.sync.score).toBe(0);
    expect(room.sync.answered).toBe(1);
    expect(room.sync.compatibility).toBe(0);
  });

  it('matches “who’s more likely” answers by the person picked', () => {
    const { room, clock } = startedGame(plain);
    forceQuestion(room, 'WHO-E01');
    answer(room, alice.id, 0); // Alice: "Me"  → Alice
    answer(room, bob.id, 1); // Bob:   "You" → Alice
    clock.advance(REVEAL_COUNTDOWN_MS);
    expect(room.round!.reveal!.matched).toBe(true);
    expect(room.round!.reveal!.commentary).toContain('Alice');
  });

  it('does not match two players who both say “Me”', () => {
    const { room, clock } = startedGame(plain);
    forceQuestion(room, 'WHO-E02');
    answer(room, alice.id, 0);
    answer(room, bob.id, 0);
    clock.advance(REVEAL_COUNTDOWN_MS);
    expect(room.round!.reveal!.matched).toBe(false);
  });

  it('lets each player heart their partner’s reason once', () => {
    const { room, clock } = startedGame(plain);
    answer(room, alice.id, 0, 'Because naps are sacred');
    answer(room, bob.id, 2);
    clock.advance(REVEAL_COUNTDOWN_MS);
    const rid = room.round!.id;
    expect(room.heart(bob.id, rid).ok).toBe(true);
    expect(room.heart(bob.id, rid).ok).toBe(true); // idempotent
    expect(room.sync.score).toBe(3);
    expect(room.player(alice.id)!.hearts).toBe(1);
    expect(room.heart(alice.id, rid).ok).toBe(false); // Bob gave no reason
  });

  it('rejects answers for stale rounds and invalid questions', () => {
    const { room, clock } = startedGame(plain);
    const first = room.round!;
    answer(room, alice.id, 0);
    answer(room, bob.id, 1);
    clock.advance(REVEAL_COUNTDOWN_MS);
    room.next(alice.id, first.id);
    room.next(bob.id, first.id);
    expect(room.round!.number).toBe(2);
    expect(room.submit(alice.id, { roundId: first.id, questionId: first.question.id, choice: 0, explanation: '' }).ok).toBe(false);
    expect(room.submit(alice.id, { roundId: room.round!.id, questionId: 'NOPE', choice: 0, explanation: '' }).ok).toBe(false);
  });

  it('requires a reason when the round asks for one', () => {
    const { room } = startedGame({ ...plain, explanation: 'required' });
    expect(answer(room, alice.id, 0, '').ok).toBe(false);
    expect(answer(room, alice.id, 0, 'because').ok).toBe(true);
  });
});

describe('18+ content', () => {
  it('never serves spicy questions unless the room confirmed 18+', () => {
    const { room, clock } = startedGame({ ...plain, rounds: 20, categories: ['spicy', 'everyday'], spicy: false });
    for (let i = 0; i < 20; i++) {
      const r = room.round!;
      expect(r.question.category).not.toBe('spicy');
      answer(room, alice.id, 0);
      answer(room, bob.id, 0);
      clock.advance(REVEAL_COUNTDOWN_MS);
      room.next(alice.id, r.id);
      room.next(bob.id, r.id);
    }
  });

  it('serves spicy questions once 18+ is confirmed', () => {
    const { room } = startedGame({ ...plain, categories: ['spicy'], spicy: true, mode: 'spicy' });
    expect(room.round!.question.category).toBe('spicy');
  });
});

describe('timers and disconnects', () => {
  it('auto-locks connected players when the server timer runs out', () => {
    const { room, clock } = startedGame(plain);
    answer(room, alice.id, 0);
    clock.advance(45_000);
    expect(room.round!.phase).toBe('locked');
    clock.advance(REVEAL_COUNTDOWN_MS);
    expect(room.round!.reveal!.answers[bob.id]!.timedOut).toBe(true);
    expect(room.sync.score).toBe(0);
  });

  it('pauses instead of revealing while a player who owes an answer is disconnected', () => {
    const { room, clock } = startedGame(plain);
    answer(room, alice.id, 0);
    room.setConnected(bob.id, false);
    expect(room.snapshotFor(alice.id).round!.paused).toBe(true);
    clock.advance(10 * 60_000);
    expect(room.round!.phase).toBe('answering');
    expect(room.snapshotFor(alice.id).round!.you?.choice).toBe(0);
    room.setConnected(bob.id, true);
    const view = room.snapshotFor(bob.id).round!;
    expect(view.paused).toBe(false);
    expect(view.deadline).toBeGreaterThan(clock.now());
    answer(room, bob.id, 0);
    clock.advance(REVEAL_COUNTDOWN_MS);
    expect(room.round!.phase).toBe('revealed');
  });

  it('abandons the match if a player leaves mid-game', () => {
    const { room, manager } = startedGame(plain);
    manager.leave(bob.id);
    expect(room.status).toBe('abandoned');
  });
});

describe('full match', () => {
  it('plays to the end, builds a compatibility summary and supports a rematch', () => {
    const { room, clock } = startedGame(plain);
    for (let i = 0; i < 5; i++) {
      const r = room.round!;
      answer(room, alice.id, 1, 'lol obviously');
      answer(room, bob.id, i < 4 ? 1 : 2);
      clock.advance(REVEAL_COUNTDOWN_MS);
      if (i === 0) room.heart(bob.id, r.id);
      room.next(alice.id, r.id);
      room.next(bob.id, r.id);
    }
    expect(room.status).toBe('finished');
    const s = room.summary!;
    expect(s.totalRounds).toBe(5);
    expect(s.sync.matches).toBe(4);
    expect(s.sync.compatibility).toBe(80);
    expect(s.sync.bestStreak).toBe(4);
    // 4 matches (10 each) + streak bonuses 2+4+6 + 1 heart (3)
    expect(s.sync.score).toBe(40 + 12 + 3);
    expect(s.verdict.title).toBe('Twin Flames');
    expect(s.mostRomanticId).toBe(alice.id);
    expect(s.biggestMismatch).not.toBeNull();
    expect(s.funniestAnswer).not.toBeNull();

    expect(room.requestRematch(alice.id).ok).toBe(true);
    expect(room.status).toBe('finished');
    expect(room.requestRematch(bob.id).ok).toBe(true);
    expect(room.status).toBe('lobby');
    expect(room.sync.score).toBe(0);
  });

  it('plans special rounds including the final sync', () => {
    const { room, clock } = startedGame({ rounds: 8, specialRounds: true, categories: ['everyday', 'funny'] });
    const specials: (string | null)[] = [];
    for (let i = 0; i < 8; i++) {
      const r = room.round!;
      specials.push(r.special);
      const why = r.rules.explanation === 'required' ? 'because' : '';
      answer(room, alice.id, 0, why);
      answer(room, bob.id, 0, why);
      clock.advance(REVEAL_COUNTDOWN_MS);
      room.next(alice.id, r.id);
      room.next(bob.id, r.id);
    }
    expect(specials[3]).not.toBeNull();
    expect(specials[7]).toBe('final_battle');
    expect(room.status).toBe('finished');
  });
});
