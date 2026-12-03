import { describe, expect, it } from 'vitest';
import { REVEAL_COUNTDOWN_MS } from '../../shared/constants/index.ts';
import { alice, answer, bob, setup, startedGame } from './helpers.ts';

const plain = { specialRounds: false, rounds: 5, categories: ['everyday' as const], timerSeconds: 45 };

describe('room lifecycle', () => {
  it('lets a second player join with the code and blocks a third', () => {
    const { manager, room } = setup(plain);
    expect(manager.join(room.code, bob).ok).toBe(true);
    const third = manager.join(room.code, { ...bob, id: 'player-carol', name: 'Carol' });
    expect(third.ok).toBe(false);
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

  it('sends both players the same question', () => {
    const { room } = startedGame(plain);
    const a = room.snapshotFor(alice.id).round!;
    const b = room.snapshotFor(bob.id).round!;
    expect(a.id).toBe(b.id);
    expect(a.question.id).toBe(b.question.id);
    expect(a.phase).toBe('answering');
  });
});

describe('private answers', () => {
  it('never shows an opponent’s answer before both players lock in', () => {
    const { room, sent, clock } = startedGame(plain);
    const secret = 'SECRET-REASON-FROM-ALICE';
    expect(answer(room, alice.id, 2, 1, secret).ok).toBe(true);

    const bobView = room.snapshotFor(bob.id);
    expect(bobView.round!.submitted[alice.id]).toBe(true);
    expect(bobView.round!.you).toBeNull();
    expect(bobView.round!.reveal).toBeNull();
    expect(JSON.stringify(bobView)).not.toContain(secret);

    // Alice sees her own locked answer.
    expect(room.snapshotFor(alice.id).round!.you?.personalChoice).toBe(2);

    // Nothing Bob received so far contains Alice's private data.
    for (const snap of sent[bob.id]!) expect(JSON.stringify(snap)).not.toContain(secret);

    // Bob locks in → countdown, still nothing revealed.
    expect(answer(room, bob.id, 1, 0).ok).toBe(true);
    const locked = room.snapshotFor(bob.id).round!;
    expect(locked.phase).toBe('locked');
    expect(locked.reveal).toBeNull();
    expect(JSON.stringify(room.snapshotFor(bob.id))).not.toContain(secret);

    clock.advance(REVEAL_COUNTDOWN_MS);
    const revealed = room.snapshotFor(bob.id).round!;
    expect(revealed.phase).toBe('revealed');
    expect(revealed.reveal!.answers[alice.id]!.explanation).toBe(secret);
  });

  it('reveals to both players at the same server stage with the same sync code', () => {
    const { room, clock } = startedGame(plain);
    answer(room, alice.id, 0, 1);
    answer(room, bob.id, 1, 0);
    const a = room.snapshotFor(alice.id).round!;
    const b = room.snapshotFor(bob.id).round!;
    expect(a.syncCode).toBeTruthy();
    expect(a.syncCode).toBe(b.syncCode);
    expect(a.revealAt).toBe(b.revealAt);
    clock.advance(REVEAL_COUNTDOWN_MS - 1);
    expect(room.round!.phase).toBe('locked');
    clock.advance(1);
    expect(room.snapshotFor(alice.id).round!.reveal).toEqual(room.snapshotFor(bob.id).round!.reveal);
  });
});

describe('scoring and idempotency', () => {
  it('calculates scores server-side and ignores duplicate submissions', () => {
    const { room, clock } = startedGame(plain);
    expect(answer(room, alice.id, 0, 1).ok).toBe(true);
    const dup = answer(room, alice.id, 0, 1);
    expect(dup.ok).toBe(true);
    expect(dup.ok && dup.data?.duplicate).toBe(true);
    expect(answer(room, alice.id, 3, 3).ok).toBe(false); // can't change a locked answer
    answer(room, bob.id, 1, 2); // bob guessed wrong
    clock.advance(REVEAL_COUNTDOWN_MS);
    const reveal = room.round!.reveal!;
    expect(reveal.correctPrediction[alice.id]).toBe(true);
    expect(reveal.correctPrediction[bob.id]).toBe(false);
    expect(room.player(alice.id)!.score).toBe(13); // 10 + Mind Shield
    expect(room.player(bob.id)!.score).toBe(0);
    // late duplicate after the reveal still changes nothing
    answer(room, alice.id, 0, 1);
    expect(room.player(alice.id)!.score).toBe(13);
  });

  it('lets only the predicted player grant the reasoning bonus, once', () => {
    const { room, clock } = startedGame(plain);
    answer(room, alice.id, 0, 1, 'You always pick the cozy option');
    answer(room, bob.id, 1, 0);
    clock.advance(REVEAL_COUNTDOWN_MS);
    const rid = room.round!.id;
    expect(room.grantReasoning(alice.id, rid, alice.id).ok).toBe(false);
    expect(room.grantReasoning(bob.id, rid, alice.id).ok).toBe(true);
    expect(room.grantReasoning(bob.id, rid, alice.id).ok).toBe(true); // idempotent
    expect(room.player(alice.id)!.score).toBe(15);
    // Bob wrote no explanation, so there is nothing for Alice to grant.
    expect(room.grantReasoning(alice.id, rid, bob.id).ok).toBe(false);
  });

  it('rejects answers for stale rounds and invalid questions', () => {
    const { room, clock } = startedGame(plain);
    const first = room.round!;
    answer(room, alice.id, 0, 1);
    answer(room, bob.id, 1, 0);
    clock.advance(REVEAL_COUNTDOWN_MS);
    room.next(alice.id, first.id);
    room.next(bob.id, first.id);
    expect(room.round!.number).toBe(2);
    const stale = room.submit(alice.id, { roundId: first.id, questionId: first.question.id, personalChoice: 0, predictedChoice: 1, explanation: '', doubleDown: false });
    expect(stale.ok).toBe(false);
    const wrongQ = room.submit(alice.id, { roundId: room.round!.id, questionId: 'NOPE', personalChoice: 0, predictedChoice: 1, explanation: '', doubleDown: false });
    expect(wrongQ.ok).toBe(false);
  });

  it('requires a prediction and a required explanation', () => {
    const { room } = startedGame({ ...plain, explanation: 'required' });
    expect(answer(room, alice.id, 0, null, 'because').ok).toBe(false);
    expect(answer(room, alice.id, 0, 1, '').ok).toBe(false);
    expect(answer(room, alice.id, 0, 1, 'because').ok).toBe(true);
  });
});

describe('timers and disconnects', () => {
  it('auto-locks connected players when the server timer runs out', () => {
    const { room, clock } = startedGame(plain);
    answer(room, alice.id, 0, 1);
    clock.advance(45_000);
    expect(room.round!.phase).toBe('locked');
    clock.advance(REVEAL_COUNTDOWN_MS);
    const r = room.round!.reveal!;
    expect(r.answers[bob.id]!.timedOut).toBe(true);
    expect(room.player(alice.id)!.score).toBe(0); // bob gave no answer to predict
  });

  it('pauses instead of revealing while a player who owes an answer is disconnected', () => {
    const { room, clock } = startedGame(plain);
    answer(room, alice.id, 0, 1);
    room.setConnected(bob.id, false);
    expect(room.snapshotFor(alice.id).round!.paused).toBe(true);
    clock.advance(10 * 60_000);
    expect(room.round!.phase).toBe('answering');
    // Alice's answer is preserved.
    expect(room.snapshotFor(alice.id).round!.you?.personalChoice).toBe(0);
    room.setConnected(bob.id, true);
    const view = room.snapshotFor(bob.id).round!;
    expect(view.paused).toBe(false);
    expect(view.deadline).toBeGreaterThan(clock.now());
    answer(room, bob.id, 1, 0);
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
  it('plays to the end, builds a summary and supports a rematch', () => {
    const { room, clock } = startedGame(plain);
    for (let i = 0; i < 5; i++) {
      const r = room.round!;
      answer(room, alice.id, 0, 1, 'lol classic you');
      answer(room, bob.id, 1, i % 2 === 0 ? 0 : 2);
      clock.advance(REVEAL_COUNTDOWN_MS);
      room.next(alice.id, r.id);
      room.next(bob.id, r.id);
    }
    expect(room.status).toBe('finished');
    const s = room.summary!;
    expect(s.totalRounds).toBe(5);
    expect(s.winnerId).toBe(alice.id);
    expect(s.stats[alice.id]!.correctPredictions).toBe(5);
    expect(s.stats[bob.id]!.correctPredictions).toBe(3);
    expect(s.mostPredictableId).toBe(bob.id);
    expect(s.funniestAnswer).not.toBeNull();

    expect(room.requestRematch(alice.id).ok).toBe(true);
    expect(room.status).toBe('finished');
    expect(room.requestRematch(bob.id).ok).toBe(true);
    expect(room.status).toBe('lobby');
    expect(room.players.every((p) => p.score === 0 && !p.ready)).toBe(true);
  });

  it('plans special rounds including the final mind battle', () => {
    const { room, clock } = startedGame({ rounds: 8, specialRounds: true, categories: ['everyday', 'funny'] });
    const specials: (string | null)[] = [];
    for (let i = 0; i < 8; i++) {
      const r = room.round!;
      specials.push(r.special);
      answer(room, alice.id, 0, 1, r.rules.explanation === 'required' ? 'memory' : '');
      answer(room, bob.id, 1, 0, r.rules.explanation === 'required' ? 'memory' : '');
      clock.advance(REVEAL_COUNTDOWN_MS);
      room.next(alice.id, r.id);
      room.next(bob.id, r.id);
    }
    expect(specials[3]).not.toBeNull();
    expect(specials[7]).toBe('final_battle');
    expect(room.status).toBe('finished');
  });
});
