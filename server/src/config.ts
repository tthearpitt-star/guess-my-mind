const env = process.env;

function list(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export const config = {
  env: env.NODE_ENV ?? 'development',
  isProd: env.NODE_ENV === 'production',
  port: Number(env.PORT ?? 3001),
  host: env.HOST ?? '0.0.0.0',
  /** Extra origins allowed to connect (only needed when the client is hosted elsewhere). */
  clientOrigins: list(env.CLIENT_ORIGIN),
  /** Public base URL, used for invite links in logs/health. Render sets RENDER_EXTERNAL_URL. */
  publicUrl: env.PUBLIC_URL ?? env.RENDER_EXTERNAL_URL ?? '',
  databaseUrl: env.DATABASE_URL || undefined,
  logLevel: (env.LOG_LEVEL ?? (env.NODE_ENV === 'production' ? 'info' : 'debug')) as 'debug' | 'info' | 'warn' | 'error',
  /** Days to keep finished/abandoned room records in the database. */
  retentionDays: Math.max(1, Number(env.DATA_RETENTION_DAYS ?? 30)),
  trustProxy: env.TRUST_PROXY ?? '1',
  version: env.RENDER_GIT_COMMIT?.slice(0, 7) ?? env.npm_package_version ?? 'dev',
};

export type AppConfig = typeof config;
