import { AnimatePresence, motion } from 'framer-motion';
import { CircleAlert, CircleCheck, Info, WifiOff } from 'lucide-react';
import { useMemo } from 'react';
import { useT } from '../i18n';
import { useGame } from '../stores/gameStore';
import { useUi } from '../stores/uiStore';

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            type="button"
            key={t.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            onClick={() => dismiss(t.id)}
            className="glass-strong pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl px-4 py-3 text-left text-sm font-semibold"
          >
            {t.kind === 'success' ? (
              <CircleCheck size={18} className="shrink-0 text-good" />
            ) : t.kind === 'info' ? (
              <Info size={18} className="shrink-0 text-electric" />
            ) : (
              <CircleAlert size={18} className="shrink-0 text-bad" />
            )}
            {t.message}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function ConnectionBanner() {
  const status = useGame((s) => s.connection);
  const t = useT();
  const show = status === 'reconnecting' || status === 'offline';
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
          className="safe-top fixed inset-x-0 top-0 z-[70] flex justify-center px-4"
          role="status"
        >
          <div className="flex items-center gap-2 rounded-b-2xl bg-amber-500/90 px-4 py-2 text-sm font-bold text-[#1b1203] shadow-lg">
            <WifiOff size={16} />
            {status === 'offline' ? t('common.offline') : t('common.reconnecting')}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Confetti({ count = 60 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: `${(i * 37) % 100}%`,
        delay: `${(i % 12) * 0.12}s`,
        duration: `${2.6 + (i % 7) * 0.35}s`,
        color: ['#9333ea', '#38bdf8', '#f472b6', '#fbbf24', '#34d399'][i % 5],
        dx: `${((i * 29) % 120) - 60}px`,
      })),
    [count],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{ left: p.left, background: p.color, animationDelay: p.delay, animationDuration: p.duration, ['--dx' as string]: p.dx }}
        />
      ))}
    </div>
  );
}
