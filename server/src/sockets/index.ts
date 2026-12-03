import { randomUUID } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import type { z } from 'zod';
import {
  createRoomSchema,
  firstIssue,
  grantReasoningSchema,
  handshakeSchema,
  joinRoomSchema,
  nextRoundSchema,
  profileSchema,
  reactionSchema,
  readySchema,
  submitAnswerSchema,
  updateSettingsSchema,
} from '../../../shared/validation/index.ts';
import type { Ack, NoticeEvent } from '../../../shared/types/index.ts';
import type { Room } from '../game/Room.ts';
import type { RoomManager } from '../game/RoomManager.ts';
import { RateLimiter } from '../middleware/rateLimit.ts';
import type { Session, SessionStore } from '../services/sessions.ts';
import type { Result } from '../types/index.ts';
import type { Logger } from '../utils/logger.ts';

interface SocketData {
  playerId: string;
  ip: string;
}

/**
 * Routes Socket.IO traffic to the game engine and pushes per-player room views back out.
 * Private answers are protected structurally: every client receives `room.snapshotFor(itsOwnId)`,
 * never a shared broadcast of room state.
 */
export class SocketHub {
  private readonly io: Server;
  private readonly sessions: SessionStore;
  private readonly logger: Logger;
  private manager!: RoomManager;
  private sockets = new Map<string, Set<Socket>>();
  private pending = new Set<Room>();
  private flushScheduled = false;

  private general = new RateLimiter(30, 15);
  private joins = new RateLimiter(8, 8 / 60);
  private creates = new RateLimiter(6, 6 / 60);
  private reactions = new RateLimiter(4, 1.5);

  constructor(io: Server, sessions: SessionStore, logger: Logger) {
    this.io = io;
    this.sessions = sessions;
    this.logger = logger;
  }

  // ───────────── outbound ─────────────

  /** Coalesce changes within one tick, then send each player their own view. */
  broadcastRoom(room: Room): void {
    this.pending.add(room);
    if (this.flushScheduled) return;
    this.flushScheduled = true;
    queueMicrotask(() => {
      this.flushScheduled = false;
      const rooms = [...this.pending];
      this.pending.clear();
      for (const r of rooms) this.sendRoom(r);
    });
  }

  private sendRoom(room: Room): void {
    for (const p of room.players) {
      const set = this.sockets.get(p.id);
      if (!set || set.size === 0) continue;
      const snapshot = room.snapshotFor(p.id);
      for (const s of set) s.emit('room:state', snapshot);
    }
  }

  notice(room: Room, notice: NoticeEvent): void {
    for (const p of room.players) this.emitToPlayer(p.id, 'room:notice', notice);
  }

  emitToPlayer(playerId: string, event: string, payload: unknown): void {
    for (const s of this.sockets.get(playerId) ?? []) s.emit(event, payload);
  }

  // ───────────── inbound ─────────────

  attach(manager: RoomManager): void {
    this.manager = manager;

    this.io.use(async (socket, next) => {
      try {
        // Validate token and profile independently so a stale profile never costs a session.
        const raw = (socket.handshake.auth ?? {}) as Record<string, unknown>;
        const token = handshakeSchema.shape.sessionToken.safeParse(raw.sessionToken);
        const profile = profileSchema.safeParse(raw.profile);
        const resolved = await this.sessions.resolve(token.success ? token.data : undefined);
        const { session } = resolved;
        if (profile.success) this.sessions.setProfile(session, profile.data);
        const data = socket.data as SocketData & { token: string };
        data.playerId = session.playerId;
        data.ip = clientIp(socket);
        data.token = resolved.token;
        next();
      } catch (err) {
        this.logger.error('socket auth failed', { err });
        next(new Error('Could not start a session'));
      }
    });

    this.io.on('connection', (socket) => this.onConnection(socket));

    setInterval(() => {
      this.general.prune();
      this.joins.prune();
      this.creates.prune();
      this.reactions.prune();
    }, 5 * 60_000).unref();
  }

  private onConnection(socket: Socket): void {
    const data = socket.data as SocketData & { token: string };
    const session = this.sessions.byPlayerId(data.playerId)!;
    const playerId = session.playerId;
    let set = this.sockets.get(playerId);
    if (!set) this.sockets.set(playerId, (set = new Set()));
    set.add(socket);
    session.sockets = set.size;
    session.lastSeen = Date.now();

    socket.emit('session', { playerId, sessionToken: data.token, profile: session.profile });

    const room = this.manager.roomOf(playerId);
    if (room) {
      room.setConnected(playerId, true);
      socket.emit('room:state', room.snapshotFor(playerId));
    } else {
      socket.emit('room:cleared', { reason: null });
    }

    const on = this.binder(socket, session);
    const inRoom = (fn: (room: Room) => Result<unknown>): Result<unknown> => {
      const room = this.manager.roomOf(playerId);
      return room ? fn(room) : { ok: false, error: 'You are not in a room.' };
    };

    on('profile:update', profileSchema, (d) => {
      const profile = this.sessions.setProfile(session, d);
      this.manager.roomOf(playerId)?.updateProfile(profile);
      return { ok: true };
    });

    on(
      'room:create',
      createRoomSchema,
      (d) => {
        if (!session.profile) return { ok: false, error: 'Set up your player profile first.' };
        const created = this.manager.create(session.profile, d.settings);
        this.broadcastRoom(created);
        this.logger.info('room created', { code: created.code, mode: d.settings.mode });
        return { ok: true, data: { code: created.code } };
      },
      (s) => this.creates.take(s.data.ip),
    );

    on(
      'room:join',
      joinRoomSchema,
      (d) => {
        if (!session.profile) return { ok: false, error: 'Set up your player profile first.' };
        const res = this.manager.join(d.code, session.profile);
        if (!res.ok) return res;
        this.broadcastRoom(res.data!);
        return { ok: true, data: { code: d.code } };
      },
      (s) => this.joins.take(s.data.ip),
    );

    on('room:leave', null, () => {
      const left = this.manager.leave(playerId);
      if (left && !left.isEmpty()) this.broadcastRoom(left);
      this.emitToPlayer(playerId, 'room:cleared', { reason: null });
      return { ok: true };
    });

    on('room:ready', readySchema, (d) => inRoom((r) => r.setReady(playerId, d.ready)));
    on('room:settings', updateSettingsSchema, (d) => inRoom((r) => r.updateSettings(playerId, d.settings)));
    on('game:start', null, () => inRoom((r) => r.start(playerId)));
    on('round:submit', submitAnswerSchema, (d) => inRoom((r) => r.submit(playerId, d)));
    on('round:grant', grantReasoningSchema, (d) => inRoom((r) => r.grantReasoning(playerId, d.roundId, d.predictorId)));
    on('round:next', nextRoundSchema, (d) => inRoom((r) => r.next(playerId, d.roundId)));
    on('match:rematch', null, () => inRoom((r) => r.requestRematch(playerId)));

    on(
      'room:reaction',
      reactionSchema,
      (d) => {
        const room = this.manager.roomOf(playerId);
        if (!room) return { ok: false, error: 'Not in a room.' };
        const evt = { id: randomUUID(), from: playerId, emoji: d.emoji };
        for (const p of room.players) this.emitToPlayer(p.id, 'room:reaction', evt);
        return { ok: true };
      },
      (s) => this.reactions.take(s.id),
    );

    on('state:sync', null, () => {
      const room = this.manager.roomOf(playerId);
      if (room) socket.emit('room:state', room.snapshotFor(playerId));
      else socket.emit('room:cleared', { reason: null });
      return { ok: true };
    });

    socket.on('disconnect', () => {
      set!.delete(socket);
      session.sockets = set!.size;
      session.lastSeen = Date.now();
      if (set!.size === 0) {
        this.sockets.delete(playerId);
        this.manager.roomOf(playerId)?.setConnected(playerId, false);
      }
    });
  }

  /** Wrap a handler with rate limiting, zod validation, error handling and acks. */
  private binder(socket: Socket, session: Session) {
    return <S extends z.ZodTypeAny>(
      event: string,
      schema: S | null,
      handler: (data: z.infer<S>) => Result<unknown> | Promise<Result<unknown>>,
      extraLimit?: (s: Socket) => boolean,
    ) => {
      socket.on(event, async (payload: unknown, ack?: unknown) => {
        const reply = (r: Ack<unknown>) => {
          if (typeof ack === 'function') (ack as (r: Ack<unknown>) => void)(r);
        };
        if (!this.general.take(socket.id) || (extraLimit && !extraLimit(socket))) {
          reply({ ok: false, error: 'Too many requests — slow down a little.' });
          return;
        }
        let data: unknown = undefined;
        if (schema) {
          const parsed = schema.safeParse(payload ?? {});
          if (!parsed.success) {
            reply({ ok: false, error: firstIssue(parsed.error) });
            return;
          }
          data = parsed.data;
        }
        try {
          session.lastSeen = Date.now();
          const res = await handler(data as z.infer<S>);
          reply(res.ok ? { ok: true, data: res.data } : { ok: false, error: res.error });
        } catch (err) {
          this.logger.error(`handler failed: ${event}`, { err, playerId: session.playerId });
          reply({ ok: false, error: 'Something went wrong. Please try again.' });
        }
      });
    };
  }

  /** Close rooms the sweeper expired and tell anyone still attached. */
  handleClosed(closed: { code: string; playerIds: string[] }[]): void {
    for (const c of closed) {
      for (const id of c.playerIds) this.emitToPlayer(id, 'room:cleared', { reason: 'The room closed after a period of inactivity.' });
    }
  }

  get connectedPlayers(): number {
    return this.sockets.size;
  }
}

function clientIp(socket: Socket): string {
  const fwd = socket.handshake.headers['x-forwarded-for'];
  const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim();
  return first || socket.handshake.address || 'unknown';
}
