import { motion } from 'framer-motion';

export function LogoMark({ size = 56, animate = true }: { size?: number; animate?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="lm-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c084fc" />
          <stop offset="1" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <motion.circle
        cx="24"
        cy="32"
        r="14"
        fill="none"
        stroke="url(#lm-g)"
        strokeWidth="5"
        initial={animate ? { cx: 32 } : false}
        animate={{ cx: 24 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      />
      <motion.circle
        cx="40"
        cy="32"
        r="14"
        fill="none"
        stroke="#f472b6"
        strokeWidth="5"
        initial={animate ? { cx: 32 } : false}
        animate={{ cx: 40 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      />
      <motion.circle
        cx="32"
        cy="32"
        r="4"
        fill="#fbbf24"
        initial={animate ? { scale: 0 } : false}
        animate={{ scale: 1 }}
        transition={{ delay: 0.7, type: 'spring', stiffness: 300 }}
      />
    </svg>
  );
}

export function Wordmark({ size = 'lg' }: { size?: 'md' | 'lg' | 'xl' }) {
  const cls = { md: 'text-2xl', lg: 'text-4xl sm:text-5xl', xl: 'text-5xl sm:text-7xl' }[size];
  return (
    <h1 className={`font-display font-black leading-[0.95] tracking-tight ${cls}`}>
      <span className="block text-fg">GUESS</span>
      <span className="gradient-text block animate-shimmer">MY MIND</span>
    </h1>
  );
}
