import { Router } from 'express';
import { CATEGORIES, GAME_MODES, SPECIAL_ROUNDS } from '../../../shared/constants/index.ts';
import type { QuestionRecord } from '../../../shared/types/index.ts';
import { roomCodeSchema } from '../../../shared/validation/index.ts';
import type { RoomManager } from '../game/RoomManager.ts';
import type { PersistenceService } from '../services/persistence.ts';
import { hashToken, type SessionStore } from '../services/sessions.ts';

export interface ApiDeps {
  manager: RoomManager;
  persistence: PersistenceService;
  sessions: SessionStore;
  questions: QuestionRecord[];
  version: string;
  startedAt: number;
  connectedPlayers: () => number;
}

export function apiRouter(deps: ApiDeps): Router {
  const router = Router();

  // Category metadata is static — compute once.
  const categories = CATEGORIES.map((c) => {
    const qs = deps.questions.filter((q) => q.category === c.id);
    return {
      ...c,
      count: qs.length,
      byDifficulty: [1, 2, 3].map((d) => qs.filter((q) => q.difficulty === d).length),
      // Adult samples are only shown inside an 18+ room, never on the public browse page.
      samples: c.adult ? [] : qs.filter((q) => q.kind !== 'trivia').slice(0, 3).map((q) => q.text),
    };
  });
  const meta = { modes: GAME_MODES, specials: SPECIAL_ROUNDS, categories, totalQuestions: deps.questions.length };

  router.get('/health', async (_req, res) => {
    const db = deps.persistence.enabled ? ((await deps.persistence.healthy()) ? 'connected' : 'error') : 'disabled';
    res.setHeader('Cache-Control', 'no-store');
    res.status(db === 'error' ? 503 : 200).json({
      status: db === 'error' ? 'degraded' : 'ok',
      version: deps.version,
      uptimeSeconds: Math.round((Date.now() - deps.startedAt) / 1000),
      rooms: deps.manager.size,
      players: deps.connectedPlayers(),
      database: db,
    });
  });

  router.get('/meta', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json(meta);
  });

  /** Lightweight preview for invite links (who is waiting, which mode). Rate-limited upstream. */
  router.get('/rooms/:code', (req, res) => {
    const parsed = roomCodeSchema.safeParse(req.params.code);
    const room = parsed.success ? deps.manager.get(parsed.data) : undefined;
    res.setHeader('Cache-Control', 'no-store');
    if (!room || room.status === 'abandoned') {
      res.status(404).json({ exists: false });
      return;
    }
    const host = room.player(room.hostId);
    res.json({
      exists: true,
      joinable: room.status === 'lobby' && room.players.length < 2,
      hostName: host?.name ?? 'Someone',
      mode: room.settings.mode,
      spicy: room.settings.spicy,
      players: room.players.length,
    });
  });

  /** Match history for the caller's own session (Bearer token). */
  router.get('/me/matches', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = req.header('authorization') ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    if (!/^[A-Za-z0-9_-]{20,128}$/.test(token)) {
      res.status(401).json({ ok: false, error: 'Missing session' });
      return;
    }
    if (!deps.persistence.enabled) {
      res.json({ ok: true, enabled: false, matches: [] });
      return;
    }
    const resolved = await deps.persistence.lookupSession(hashToken(token));
    if (!resolved) {
      res.json({ ok: true, enabled: true, matches: [] });
      return;
    }
    const matches = await deps.persistence.recentMatches(resolved.id);
    res.json({ ok: true, enabled: true, playerId: resolved.id, matches });
  });

  return router;
}
