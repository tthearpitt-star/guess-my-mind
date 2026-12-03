import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { createApp } from './app.ts';
import { config } from './config.ts';
import { connectPrisma } from './database/prisma.ts';
import { loadQuestionBank } from './game/questions/index.ts';
import { RoomManager } from './game/RoomManager.ts';
import { createPrismaPersistence, memoryOnly, type PersistenceService } from './services/persistence.ts';
import { SessionStore } from './services/sessions.ts';
import { SocketHub } from './sockets/index.ts';
import { systemClock } from './types/index.ts';
import { createLogger } from './utils/logger.ts';

export async function startServer(opts: { port?: number; clientDir?: string; quiet?: boolean } = {}) {
  const logger = createLogger(opts.quiet ? 'error' : config.logLevel);
  const questions = loadQuestionBank();
  logger.info(`Loaded ${questions.length} questions`);

  let persistence: PersistenceService = memoryOnly;
  const prisma = await connectPrisma(config.databaseUrl, logger);
  if (prisma) {
    try {
      persistence = await createPrismaPersistence(prisma, questions, logger);
    } catch (err) {
      logger.error('Database setup failed — continuing in memory-only mode', { err });
    }
  }

  const sessions = new SessionStore(persistence);
  const httpServer = createServer();
  const io = new Server(httpServer, {
    maxHttpBufferSize: 16_000,
    pingInterval: 20_000,
    pingTimeout: 20_000,
    cors: config.clientOrigins.length ? { origin: config.clientOrigins, credentials: false } : undefined,
    connectionStateRecovery: undefined,
  });

  const hub = new SocketHub(io, sessions, logger);
  const manager = new RoomManager({
    clock: systemClock,
    random: Math.random,
    newId: randomUUID,
    questions,
    persistence,
    onChange: (room) => hub.broadcastRoom(room),
    onNotice: (room, notice) => hub.notice(room, notice),
  });
  hub.attach(manager);

  const here = path.dirname(fileURLToPath(import.meta.url));
  const clientDir = opts.clientDir ?? path.resolve(here, '../../dist/client');
  const app = createApp(
    config,
    {
      manager,
      persistence,
      sessions,
      questions,
      version: config.version,
      startedAt: Date.now(),
      connectedPlayers: () => hub.connectedPlayers,
    },
    logger,
    clientDir,
  );
  httpServer.on('request', app);

  const sweeper = setInterval(() => {
    hub.handleClosed(manager.sweep(Date.now()));
    sessions.prune((id) => !!manager.roomOf(id));
  }, 60_000);
  sweeper.unref();

  const cleanup = setInterval(() => {
    persistence.cleanup(config.retentionDays).catch((err) => logger.warn('cleanup failed', { err }));
  }, 6 * 3_600_000);
  cleanup.unref();

  await new Promise<void>((resolve) => httpServer.listen(opts.port ?? config.port, config.host, resolve));
  const address = httpServer.address();
  const port = typeof address === 'object' && address ? address.port : config.port;
  logger.info(`Guess My Mind listening on :${port}`, { env: config.env, db: persistence.enabled });

  const close = async () => {
    clearInterval(sweeper);
    clearInterval(cleanup);
    io.close();
    await new Promise<void>((r) => httpServer.close(() => r()));
    await persistence.close();
  };
  return { port, close, manager, io };
}

// Start when executed directly (not when imported by tests).
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain || process.env.GMM_FORCE_START === '1') {
  const logger = createLogger(config.logLevel);
  startServer()
    .then(({ close }) => {
      const shutdown = (signal: string) => {
        logger.info(`${signal} received — shutting down`);
        close()
          .catch((err) => logger.error('shutdown error', { err }))
          .finally(() => process.exit(0));
        setTimeout(() => process.exit(0), 8000).unref();
      };
      process.on('SIGTERM', () => shutdown('SIGTERM'));
      process.on('SIGINT', () => shutdown('SIGINT'));
    })
    .catch((err) => {
      logger.error('Failed to start server', { err });
      process.exit(1);
    });
  process.on('unhandledRejection', (reason) => logger.error('unhandledRejection', { reason: String(reason) }));
  process.on('uncaughtException', (err) => logger.error('uncaughtException', { err }));
}
