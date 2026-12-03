import { useEffect, useState } from 'react';
import { serverNow } from '../stores/gameStore';

/** Milliseconds remaining until a server timestamp, re-rendering a few times per second. */
export function useCountdown(target: number | null, intervalMs = 200): number | null {
  const calc = () => (target === null ? null : Math.max(0, target - serverNow()));
  const [left, setLeft] = useState<number | null>(calc);
  useEffect(() => {
    setLeft(calc());
    if (target === null) return;
    const id = window.setInterval(() => setLeft(calc()), intervalMs);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, intervalMs]);
  return left;
}
