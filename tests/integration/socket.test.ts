import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { DEFAULT_AVATAR } from '../../shared/constants/index.ts';
import type { Ack, RoomSnapshot } from '../../shared/types/index.ts';
import { startServer } from '../../server/src/index.ts';

let server: Awaited<ReturnType<typeof startServer>>;
let url: string;

beforeAll(async () => {
  server = await startServer({ port: 0, quiet: true, clientDir: '/nonexistent' });
  url = `http://127.0.0.1:${server.port}`;
});
afterAll(async () => {
  await server.close();
});

interface Client {
  socket: Socket;
  states: RoomSnapshot[];
  raw: string[];
  token: string | null;
  playerId: string | null;
}

function client(name: string, token?: string): Promise<Client> {
  const c: Client = { socket: null as unknown as Socket, states: [], raw: [], token: null, playerId: null };
  c.socket = io(url, {
    transports: ['websocket'],
    forceNew: true,
    auth: { sessionToken: token, profile: { name, avatar: DEFAULT_AVATAR } },
  });
  c.socket.onAny((event, payload) => c.raw.push(`${event}:${JSON.stringify(payload)}`));
  c.socket.on('room:state', (s: RoomSnapshot) => c.states.push(s));
  return new Promise((resolve) => {
    c.socket.on('session', (s: { playerId: string; sessionToken: string }) => {
      c.token = s.sessionToken;
      c.playerId = s.playerId;
      resolve(c);
    });
  });
}

const ask = <T = unknown>(c: Client, event: string, payload: object = {}) =>
  new Promise<Ack<T>>((resolve) => c.socket.emit(event, payload, resolve));

async function waitFor<T>(fn: () => T | undefined | null | false, timeout = 8000): Promise<T> {
  const start = Date.now();
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() - start > timeout) throw new Error('waitFor timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
}

const last = (c: Client) => c.states[c.states.length - 1];

describe('two-player Soul Sync match over Socket.IO', () => {
  it('runs create → join → ready → start → private answers → simultaneous reveal', async () => {
    const a = await client('Alice');
    const b = await client('Bob');

    const created = await ask<{ code: string }>(a, 'room:create', {
      settings: { mode: 'classic', rounds: 5, categories: ['everyday'], specialRounds: false, timerSeconds: 60, explanation: 'optional', spicy: false },
    });
    expect(created.ok).toBe(true);
    const code = created.data!.code;

    expect((await ask(b, 'room:join', { code: 'ZZZZZZ' })).ok).toBe(false);
    expect((await ask(b, 'room:join', { code })).ok).toBe(true);
    await waitFor(() => last(a)?.players.length === 2);

    expect((await ask(a, 'game:start')).ok).toBe(false); // not ready yet
    await ask(a, 'room:ready', { ready: true });
    await ask(b, 'room:ready', { ready: true });
    expect((await ask(b, 'game:start')).ok).toBe(false); // only host
    expect((await ask(a, 'game:start')).ok).toBe(true);

    const ra = await waitFor(() => last(a)?.round);
    const rb = await waitFor(() => last(b)?.round);
    expect(ra.question.id).toBe(rb.question.id);
    expect(ra.id).toBe(rb.id);

    // Clients cannot smuggle scores or extra fields.
    const smuggle = await ask(a, 'round:submit', { roundId: ra.id, questionId: ra.question.id, choice: 0, explanation: '', score: 999 });
    expect(smuggle.ok).toBe(false);

    const secret = 'ULTRA-SECRET-REASON';
    const submitA = { roundId: ra.id, questionId: ra.question.id, choice: 2, explanation: secret };
    expect((await ask(a, 'round:submit', submitA)).ok).toBe(true);
    const dup = await ask<{ duplicate: boolean }>(a, 'round:submit', submitA);
    expect(dup.ok && dup.data?.duplicate).toBe(true);

    await waitFor(() => last(b)?.round?.submitted[a.playerId!]);
    // Nothing Bob has received contains Alice's private answer.
    expect(b.raw.join('\n')).not.toContain(secret);
    expect(last(b)!.round!.you).toBeNull();

    expect(
      (await ask(b, 'round:submit', { roundId: rb.id, questionId: rb.question.id, choice: 2, explanation: '' })).ok,
    ).toBe(true);

    const lockedA = await waitFor(() => (last(a)?.round?.phase === 'locked' ? last(a)!.round : null));
    const lockedB = await waitFor(() => (last(b)?.round?.phase === 'locked' ? last(b)!.round : null));
    expect(lockedA.syncCode).toBe(lockedB.syncCode);
    expect(b.raw.join('\n')).not.toContain(secret);

    const revA = await waitFor(() => last(a)?.round?.reveal);
    const revB = await waitFor(() => last(b)?.round?.reveal);
    expect(revA).toEqual(revB);
    expect(revB.answers[a.playerId!]!.explanation).toBe(secret);
    expect(revA.matched).toBe(true); // both picked answer 2
    expect(last(a)!.sync.score).toBe(10);

    // Bob hearts Alice's reason: +3 to the shared score.
    expect((await ask(b, 'round:heart', { roundId: rb.id })).ok).toBe(true);
    await waitFor(() => last(a)?.sync.score === 13);

    // Both move on to round 2.
    await ask(a, 'round:next', { roundId: ra.id });
    await ask(b, 'round:next', { roundId: rb.id });
    await waitFor(() => last(a)?.round?.number === 2 && last(b)?.round?.number === 2);

    // Bob refreshes: reconnects with the same token and lands back in the match.
    const bobToken = b.token!;
    b.socket.disconnect();
    await waitFor(() => last(a)?.players.find((p) => p.id === b.playerId)?.connected === false);
    const b2 = await client('Bob', bobToken);
    expect(b2.playerId).toBe(b.playerId);
    const restored = await waitFor(() => last(b2)?.round);
    expect(restored.number).toBe(2);
    await waitFor(() => last(a)?.players.find((p) => p.id === b.playerId)?.connected === true);

    a.socket.disconnect();
    b2.socket.disconnect();
  }, 20_000);

  it('rejects unauthenticated room actions and bad payloads', async () => {
    const c = await client('Mallory');
    expect((await ask(c, 'game:start')).ok).toBe(false);
    expect((await ask(c, 'room:join', { code: '!!' })).ok).toBe(false);
    expect((await ask(c, 'room:create', { settings: { mode: 'nope' } })).ok).toBe(false);
    const spicyNoConsent = await ask(c, 'room:create', {
      settings: { mode: 'spicy', rounds: 10, categories: ['spicy'], specialRounds: false, timerSeconds: 30, explanation: 'optional', spicy: false },
    });
    expect(spicyNoConsent.ok).toBe(false);
    c.socket.disconnect();
  });
});

describe('HTTP API', () => {
  it('serves health and metadata', async () => {
    const health = (await fetch(`${url}/api/health`).then((r) => r.json())) as { status: string };
    expect(health.status).toBe('ok');
    const meta = (await fetch(`${url}/api/meta`).then((r) => r.json())) as { totalQuestions: number };
    expect(meta.totalQuestions).toBeGreaterThanOrEqual(500);
    expect(JSON.stringify(meta)).not.toContain('answerIndex');
  });
});
