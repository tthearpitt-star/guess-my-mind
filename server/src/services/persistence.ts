import type { AvatarConfig, QuestionRecord } from '../../../shared/types/index.ts';
import type { PrismaClientLike } from '../database/prisma.ts';
import { noopPersistence, type Persistence, type PlayerProfile } from '../types/index.ts';
import type { Logger } from '../utils/logger.ts';

export interface MatchHistoryEntry {
  id: string;
  mode: string;
  completedAt: string;
  syncScore: number;
  compatibility: number;
  verdict: string;
  names: Record<string, string>;
}

export interface PersistenceService extends Persistence {
  lookupSession(hash: string): Promise<{ id: string; profile: PlayerProfile | null } | null>;
  recentMatches(playerId: string, limit?: number): Promise<MatchHistoryEntry[]>;
  healthy(): Promise<boolean>;
  cleanup(retentionDays: number): Promise<void>;
  close(): Promise<void>;
}

export const memoryOnly: PersistenceService = {
  ...noopPersistence,
  lookupSession: async () => null,
  recentMatches: async () => [],
  healthy: async () => true,
  cleanup: async () => {},
  close: async () => {},
};

function parseAvatar(json: string): AvatarConfig | null {
  try {
    const a = JSON.parse(json) as AvatarConfig;
    return typeof a === 'object' && a ? a : null;
  } catch {
    return null;
  }
}

/**
 * Prisma-backed persistence. Writes run through one sequential queue so foreign keys are
 * always satisfied (user → room → round → answer) and a slow database never blocks gameplay.
 */
export async function createPrismaPersistence(
  prisma: PrismaClientLike,
  questions: QuestionRecord[],
  logger: Logger,
): Promise<PersistenceService> {
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = (label: string, fn: () => Promise<unknown>) => {
    queue = queue.then(fn).catch((err: unknown) => logger.warn(`db write failed: ${label}`, { err }));
  };

  // Keep the Question table in sync with the bundled question bank (idempotent).
  await prisma.question.createMany({
    data: questions.map((q) => ({
      id: q.id,
      category: q.category,
      difficulty: q.difficulty,
      kind: q.kind,
      questionText: q.text,
      choices: q.choices,
      explanationPrompt: q.explanationPrompt ?? null,
      tags: q.tags,
      specialRounds: q.specialRounds,
      answerIndex: q.answerIndex ?? null,
    })),
    skipDuplicates: true,
  });
  logger.info(`Question table synced (${questions.length} questions)`);

  return {
    enabled: true,
    upsertUser(p, sessionHash) {
      enqueue('upsertUser', () =>
        prisma.user.upsert({
          where: { id: p.id },
          create: { id: p.id, displayName: p.name, avatarId: JSON.stringify(p.avatar), sessionHash: sessionHash ?? null },
          update: { displayName: p.name, avatarId: JSON.stringify(p.avatar), ...(sessionHash ? { sessionHash } : {}) },
        }),
      );
    },
    roomOpened(room) {
      enqueue('roomOpened', () =>
        prisma.gameRoom.create({
          data: { id: room.id, roomCode: room.code, hostId: room.hostId, settings: room.settings, status: 'LOBBY' },
        }),
      );
    },
    roomStatus(roomId, status) {
      enqueue('roomStatus', () => prisma.gameRoom.updateMany({ where: { id: roomId }, data: { status } }));
    },
    roomPlayer(roomId, playerId, ready, connected) {
      enqueue('roomPlayer', () =>
        prisma.roomPlayer.upsert({
          where: { roomId_playerId: { roomId, playerId } },
          create: { roomId, playerId, ready, connected },
          update: { ready, connected },
        }),
      );
    },
    roundStarted(r) {
      enqueue('roundStarted', () =>
        prisma.gameRound.create({
          data: {
            id: r.id,
            roomId: r.roomId,
            matchId: r.matchId,
            roundNumber: r.roundNumber,
            questionId: r.questionId,
            special: r.special,
            status: 'ANSWERING',
          },
        }),
      );
    },
    answerLocked(a) {
      enqueue('answerLocked', () =>
        prisma.playerAnswer.upsert({
          where: { roundId_playerId: { roundId: a.roundId, playerId: a.playerId } },
          create: {
            roundId: a.roundId,
            playerId: a.playerId,
            choice: a.choice,
            explanation: a.explanation,
            submittedAt: new Date(a.submittedAt),
          },
          update: {},
        }),
      );
    },
    roundRevealed(roundId, syncCode) {
      enqueue('roundRevealed', () =>
        prisma.gameRound.updateMany({ where: { id: roundId }, data: { status: 'REVEALED', syncCode, revealedAt: new Date() } }),
      );
    },
    scoreEvents(roundId, events) {
      if (events.length === 0) return;
      enqueue('scoreEvents', () =>
        prisma.scoreEvent.createMany({
          data: events.map((e) => ({ roundId, playerId: e.playerId, points: e.points, reason: e.reason })),
          skipDuplicates: true,
        }),
      );
    },
    matchCompleted(m) {
      enqueue('matchCompleted', () =>
        prisma.matchHistory.create({
          data: {
            id: m.summary.matchId,
            roomId: m.roomId,
            playerIds: m.playerIds,
            syncScore: m.summary.sync.score,
            compatibility: m.summary.sync.compatibility,
            summary: m.summary,
            mode: m.summary.mode,
            completedAt: new Date(m.summary.completedAt),
          },
        }),
      );
    },
    async lookupSession(hash) {
      const user = await prisma.user.findUnique({ where: { sessionHash: hash } });
      if (!user) return null;
      const avatar = parseAvatar(user.avatarId);
      return { id: user.id, profile: avatar ? { id: user.id, name: user.displayName, avatar } : null };
    },
    async recentMatches(playerId, limit = 20) {
      const rows = await prisma.matchHistory.findMany({
        where: { playerIds: { has: playerId } },
        orderBy: { completedAt: 'desc' },
        take: Math.min(limit, 50),
      });
      return rows.map(
        (r: {
          id: string;
          mode: string;
          completedAt: Date;
          syncScore: number;
          compatibility: number;
          summary: { names?: Record<string, string>; verdict?: { title: string; emoji: string } };
        }) => ({
          id: r.id,
          mode: r.mode,
          completedAt: r.completedAt.toISOString(),
          syncScore: r.syncScore,
          compatibility: r.compatibility,
          verdict: r.summary?.verdict ? `${r.summary.verdict.emoji} ${r.summary.verdict.title}` : '',
          names: r.summary?.names ?? {},
        }),
      );
    },
    async healthy() {
      try {
        await prisma.$queryRaw`SELECT 1`;
        return true;
      } catch {
        return false;
      }
    },
    async cleanup(retentionDays) {
      const cutoff = new Date(Date.now() - retentionDays * 86_400_000);
      const rooms = await prisma.gameRoom.deleteMany({ where: { updatedAt: { lt: cutoff } } });
      const users = await prisma.user.deleteMany({ where: { updatedAt: { lt: cutoff } } });
      if (rooms.count || users.count) logger.info('Retention cleanup', { rooms: rooms.count, users: users.count });
    },
    async close() {
      await queue.catch(() => undefined);
      await prisma.$disconnect();
    },
  };
}
