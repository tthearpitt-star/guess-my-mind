import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { LogoMark, Wordmark } from '../components/Logo';
import { useT } from '../i18n';

/** Animated logo while the 3D chunk and fonts load in the background. */
export default function Splash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const t = useT();
  const [progress, setProgress] = useState(8);
  useEffect(() => {
    const id = window.setInterval(() => setProgress((p) => (ready ? 100 : Math.min(92, p + Math.random() * 12))), 160);
    return () => window.clearInterval(id);
  }, [ready]);
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(onDone, 1100);
    return () => window.clearTimeout(id);
  }, [ready, onDone]);

  return (
    <button
      type="button"
      onClick={() => ready && onDone()}
      className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-6 px-6 text-center"
      aria-label={t('splash.tap')}
    >
      <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 14 }}>
        <LogoMark size={96} />
      </motion.div>
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.25 }}>
        <Wordmark size="xl" />
      </motion.div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="max-w-xs text-base text-muted">
        {t('app.subTagline')}
      </motion.p>
      <div className="mt-4 w-56">
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,#9333ea,#38bdf8,#f472b6)] transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-3 text-xs text-muted">{ready ? t('splash.tap') : t('splash.loading')}</p>
      </div>
    </button>
  );
}
