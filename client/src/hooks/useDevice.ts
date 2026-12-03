import { useEffect, useMemo, useState } from 'react';
import { useUi } from '../stores/uiStore';

export type RenderTier = 'high' | 'low' | '2d';

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function autoTier(): RenderTier {
  if (!hasWebGL()) return '2d';
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent);
  if (nav.connection?.saveData) return 'low';
  if (memory <= 2 || cores <= 2) return '2d';
  if (mobile || memory <= 4 || cores <= 4) return 'low';
  return 'high';
}

let cachedAuto: RenderTier | null = null;

/** Resolved rendering tier: user preference first, then device heuristics. */
export function useRenderTier(): RenderTier {
  const pref = useUi((s) => s.settings.graphics);
  return useMemo(() => {
    if (pref === '2d') return '2d';
    if (pref === 'high' || pref === 'low') return hasWebGL() ? pref : '2d';
    cachedAuto ??= autoTier();
    return cachedAuto;
  }, [pref]);
}

/** True when motion should be minimised (OS setting or in-game setting). */
export function useReducedMotion(): boolean {
  const reduced = useUi((s) => s.settings.reducedMotion || s.settings.animation === 'minimal');
  const [os, setOs] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const fn = () => setOs(mq.matches);
    mq.addEventListener?.('change', fn);
    return () => mq.removeEventListener?.('change', fn);
  }, []);
  return reduced || os;
}
