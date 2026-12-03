import type { Logger } from '../utils/logger.ts';

/**
 * Lazily load the generated Prisma client. Importing it dynamically means the server
 * still boots (in memory-only mode) when no DATABASE_URL is configured or when
 * `prisma generate` has not been run locally.
 */
// The generated client's types only exist after `prisma generate`; keep this module loosely typed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type PrismaClientLike = any;

export async function connectPrisma(databaseUrl: string | undefined, logger: Logger): Promise<PrismaClientLike | null> {
  if (!databaseUrl) {
    logger.info('DATABASE_URL not set — running in memory-only mode (match history disabled)');
    return null;
  }
  try {
    const mod = (await import('@prisma/client')) as unknown as { PrismaClient: new (opts?: unknown) => PrismaClientLike };
    const client = new mod.PrismaClient({ log: ['warn', 'error'] });
    await client.$connect();
    logger.info('Connected to PostgreSQL');
    return client;
  } catch (err) {
    logger.error('Could not connect to the database — continuing in memory-only mode', { err });
    return null;
  }
}
