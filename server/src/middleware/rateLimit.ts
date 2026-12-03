import type { NextFunction, Request, Response } from 'express';

interface Bucket {
  tokens: number;
  updated: number;
}

/** Token-bucket limiter keyed by any string (socket id, IP, …). */
export class RateLimiter {
  private buckets = new Map<string, Bucket>();
  private readonly capacity: number;
  private readonly refillPerMs: number;

  constructor(capacity: number, refillPerSecond: number) {
    this.capacity = capacity;
    this.refillPerMs = refillPerSecond / 1000;
  }

  take(key: string, cost = 1, now = Date.now()): boolean {
    const b = this.buckets.get(key) ?? { tokens: this.capacity, updated: now };
    b.tokens = Math.min(this.capacity, b.tokens + (now - b.updated) * this.refillPerMs);
    b.updated = now;
    const ok = b.tokens >= cost;
    if (ok) b.tokens -= cost;
    this.buckets.set(key, b);
    return ok;
  }

  /** Drop buckets that have fully refilled, to keep memory flat. */
  prune(now = Date.now()): void {
    for (const [k, b] of this.buckets) {
      if (b.tokens + (now - b.updated) * this.refillPerMs >= this.capacity) this.buckets.delete(k);
    }
  }
}

export function httpRateLimit(limiter: RateLimiter) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? 'unknown';
    if (!limiter.take(key)) {
      res.setHeader('Retry-After', '10');
      res.status(429).json({ ok: false, error: 'Too many requests — slow down a little.' });
      return;
    }
    next();
  };
}
