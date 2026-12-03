type Level = 'debug' | 'info' | 'warn' | 'error';
const ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export interface Logger {
  debug(msg: string, meta?: Record<string, unknown>): void;
  info(msg: string, meta?: Record<string, unknown>): void;
  warn(msg: string, meta?: Record<string, unknown>): void;
  error(msg: string, meta?: Record<string, unknown>): void;
}

function serialise(meta?: Record<string, unknown>): string {
  if (!meta) return '';
  const safe: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    safe[k] = v instanceof Error ? { message: v.message, stack: v.stack?.split('\n').slice(0, 5).join('\n') } : v;
  }
  try {
    return ' ' + JSON.stringify(safe);
  } catch {
    return '';
  }
}

/** Minimal structured logger — one line per event, friendly to Render's log viewer. */
export function createLogger(level: Level = 'info'): Logger {
  const min = ORDER[level] ?? 20;
  const out = (l: Level, msg: string, meta?: Record<string, unknown>) => {
    if (ORDER[l] < min) return;
    const line = `${new Date().toISOString()} ${l.toUpperCase().padEnd(5)} ${msg}${serialise(meta)}`;
    if (l === 'error' || l === 'warn') console.error(line);
    else console.log(line);
  };
  return {
    debug: (m, meta) => out('debug', m, meta),
    info: (m, meta) => out('info', m, meta),
    warn: (m, meta) => out('warn', m, meta),
    error: (m, meta) => out('error', m, meta),
  };
}

export const silentLogger: Logger = { debug() {}, info() {}, warn() {}, error() {} };
