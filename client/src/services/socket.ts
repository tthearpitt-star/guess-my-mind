import { io, type Socket } from 'socket.io-client';
import type { Ack, NoticeEvent, ReactionEvent, RoomSnapshot } from '@shared/types/index.ts';
import { useGame, type AvatarReaction } from '../stores/gameStore';
import { useUi } from '../stores/uiStore';
import { audio } from './audio';
import { storage, type StoredProfile } from './storage';

let socket: Socket | null = null;

const EMOJI_REACTION: Record<string, AvatarReaction> = {
  '😂': 'laughing',
  '😅': 'laughing',
  '😮': 'surprised',
  '🤯': 'surprised',
  '🤔': 'thinking',
  '🙈': 'facepalm',
  '🔥': 'celebrating',
  '👏': 'celebrating',
  '😎': 'victory',
  '💜': 'celebrating',
};

/** Connect once; Socket.IO handles reconnection with backoff automatically. */
export function connect(): Socket {
  if (socket) return socket;
  const url = import.meta.env.VITE_SERVER_URL as string | undefined;
  const opts = {
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 600,
    reconnectionDelayMax: 5000,
    transports: ['websocket', 'polling'],
    // Called on every (re)connection attempt so the latest token/profile is always sent.
    auth: (cb: (data: object) => void) => {
      const profile = useUi.getState().profile;
      cb({ sessionToken: storage.getToken() ?? undefined, profile: profile ?? undefined });
    },
  };
  socket = url ? io(url, opts) : io(opts);
  const game = useGame.getState;
  game().setConnection('connecting');

  socket.on('connect', () => game().setConnection('connected'));
  socket.on('disconnect', () => game().setConnection('reconnecting'));
  socket.io.on('reconnect_attempt', () => game().setConnection('reconnecting'));
  socket.on('connect_error', () => game().setConnection(navigator.onLine ? 'reconnecting' : 'offline'));

  socket.on('session', (s: { playerId: string; sessionToken: string }) => {
    storage.setToken(s.sessionToken);
    game().setPlayerId(s.playerId);
  });

  socket.on('room:state', (room: RoomSnapshot) => {
    const prev = game().room;
    if (prev && prev.players.length < room.players.length) audio.play('join');
    game().setRoom(room);
  });

  socket.on('room:cleared', (p: { reason: string | null }) => {
    const hadRoom = !!game().room;
    game().clearRoom();
    if (hadRoom && p?.reason) useUi.getState().toast(p.reason, 'warning');
    if (hadRoom) {
      clearInviteUrl();
      useUi.getState().go('menu');
    }
  });

  socket.on('room:notice', (n: NoticeEvent) => useUi.getState().toast(n.message, n.kind));

  socket.on('room:reaction', (r: ReactionEvent) => {
    game().addReaction(r);
    const reaction = EMOJI_REACTION[r.emoji];
    if (reaction) game().emote(r.from, reaction);
    audio.play('pop');
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && socket?.connected) socket.emit('state:sync', {});
  });
  window.addEventListener('online', () => socket?.connect());

  return socket;
}

/** Emit with an acknowledgement and a timeout, resolving to a uniform Ack. */
export function emitAck<T = unknown>(event: string, payload: object = {}, timeoutMs = 8000): Promise<Ack<T>> {
  const s = connect();
  return new Promise((resolve) => {
    if (!s.connected) {
      resolve({ ok: false, error: 'Not connected — reconnecting…' });
      return;
    }
    s.timeout(timeoutMs).emit(event, payload, (err: Error | null, res: Ack<T>) => {
      if (err) resolve({ ok: false, error: 'The server took too long to respond.' });
      else resolve(res ?? { ok: false, error: 'No response' });
    });
  });
}

export function emit(event: string, payload: object = {}) {
  connect().emit(event, payload);
}

export async function pushProfile(profile: StoredProfile) {
  if (socket?.connected) await emitAck('profile:update', profile);
}

export function clearInviteUrl() {
  if (location.pathname.startsWith('/r/')) history.replaceState(null, '', '/');
}
