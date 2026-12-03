import { motion } from 'framer-motion';

const HEART = 'M12 21 C12 21 2 14.6 2 7.9 C2 4.6 4.6 2 7.7 2 C9.6 2 11.2 3.1 12 4.6 C12.8 3.1 14.4 2 16.3 2 C19.4 2 22 4.6 22 7.9 C22 14.6 12 21 12 21Z';

/** Two hearts drifting together — the Soul Sync mark. */
export function LogoMark({ size = 56, animate = true }: { size?: number; animate?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="lm-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c084fc" />
          <stop offset="1" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <motion.g initial={animate ? { x: 16 } : false} animate={{ x: 6 }} transition={{ duration: 0.9, ease: 'easeOut' }}>
        <path d={HEART} transform="translate(0 14) scale(1.45)" fill="none" stroke="url(#lm-g)" strokeWidth="3.2" />
      </motion.g>
      <motion.g initial={animate ? { x: 16 } : false} animate={{ x: 24 }} transition={{ duration: 0.9, ease: 'easeOut' }}>
        <path d={HEART} transform="translate(0 14) scale(1.45)" fill="none" stroke="#fb7185" strokeWidth="3.2" />
      </motion.g>
      <motion.circle
        cx="32"
        cy="30"
        r="3.5"
        fill="#fbbf24"
        initial={animate ? { scale: 0 } : false}
        animate={{ scale: 1 }}
        transition={{ delay: 0.7, type: 'spring', stiffness: 300 }}
      />
    </svg>
  );
}

export function Wordmark({ size = 'lg' }: { size?: 'md' | 'lg' | 'xl' }) {
  const cls = { md: 'text-2xl', lg: 'text-5xl sm:text-6xl', xl: 'text-6xl sm:text-7xl' }[size];
  return (
    <h1 className={`font-display font-black leading-[0.92] tracking-tight ${cls}`}>
      <span className="block text-fg">SOUL</span>
      <span className="gradient-text block animate-shimmer">SYNC</span>
    </h1>
  );
}
