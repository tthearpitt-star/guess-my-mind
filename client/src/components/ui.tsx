import { motion } from 'framer-motion';
import { ArrowLeft, LoaderCircle, X } from 'lucide-react';
import { type ButtonHTMLAttributes, type ReactNode, useEffect } from 'react';
import { audio, haptic } from '../services/audio';
import { useUi } from '../stores/uiStore';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

export function Panel({ children, className, strong }: { children: ReactNode; className?: string; strong?: boolean }) {
  return <div className={cx(strong ? 'glass-strong' : 'glass', 'rounded-3xl', className)}>{children}</div>;
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold';

const VARIANTS: Record<Variant, string> = {
  primary:
    'text-white bg-[linear-gradient(120deg,#9333ea,#6d28d9_45%,#2563eb)] shadow-[0_8px_30px_-8px_rgba(147,51,234,0.8)] hover:brightness-110',
  secondary: 'glass text-fg hover:bg-white/10',
  ghost: 'text-muted hover:text-fg hover:bg-white/5',
  danger: 'text-white bg-rose-500/80 hover:bg-rose-500',
  gold: 'text-[#1b1203] bg-[linear-gradient(120deg,#fde68a,#fbbf24_50%,#f59e0b)] shadow-[0_8px_30px_-10px_rgba(251,191,36,0.9)] hover:brightness-105',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
  loading?: boolean;
  full?: boolean;
  silent?: boolean;
}

export function Button({ variant = 'primary', size = 'md', icon, loading, full, silent, className, children, onClick, disabled, ...rest }: ButtonProps) {
  const sizes = { sm: 'h-10 px-4 text-sm rounded-xl', md: 'h-12 px-5 text-[15px] rounded-2xl', lg: 'h-14 px-6 text-base rounded-2xl' };
  const haptics = useUi((s) => s.settings.haptics);
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      onClick={(e) => {
        if (!silent) audio.play('click');
        if (haptics) haptic(8);
        onClick?.(e);
      }}
      className={cx(
        'relative inline-flex select-none items-center justify-center gap-2 font-semibold tracking-tight transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100',
        sizes[size],
        VARIANTS[variant],
        full && 'w-full',
        className,
      )}
    >
      {loading ? <LoaderCircle className="animate-spin" size={18} aria-hidden /> : icon}
      {children}
    </button>
  );
}

export function IconButton({ label, children, className, onClick, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      onClick={(e) => {
        audio.play('click');
        onClick?.(e);
      }}
      className={cx('glass inline-flex h-11 w-11 items-center justify-center rounded-2xl text-fg transition hover:bg-white/10 active:scale-95', className)}
    >
      {children}
    </button>
  );
}

export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label className={cx('flex min-h-12 items-center justify-between gap-4 py-2', disabled && 'opacity-50')}>
      <span>
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => {
          audio.play('click');
          onChange(!checked);
        }}
        className={cx(
          'relative h-8 w-14 shrink-0 rounded-full border border-line transition',
          checked ? 'bg-[linear-gradient(120deg,#9333ea,#38bdf8)]' : 'bg-white/10',
        )}
      >
        <span className={cx('absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all', checked ? 'left-7' : 'left-1')} />
      </button>
    </label>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  disabled,
  label,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('flex flex-wrap gap-2', disabled && 'pointer-events-none opacity-50')}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              audio.play('click');
              onChange(o.value);
            }}
            className={cx(
              'min-h-11 min-w-12 rounded-xl border px-3 text-sm font-semibold transition',
              active ? 'border-transparent bg-[linear-gradient(120deg,#9333ea,#2563eb)] text-white neon-ring' : 'border-line bg-white/5 text-muted hover:text-fg',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Chip({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span
      className={cx('inline-flex items-center gap-1.5 rounded-full border border-line bg-white/5 px-3 py-1 text-xs font-semibold', className)}
      style={color ? { borderColor: `${color}55`, color, background: `${color}14` } : undefined}
    >
      {children}
    </span>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h3 className="mb-2 mt-1 text-xs font-bold uppercase tracking-[0.16em] text-muted">{children}</h3>;
}

/** Standard full-screen page with a back button and a scrollable body. */
export function PageShell({
  title,
  onBack,
  children,
  footer,
  right,
}: {
  title: ReactNode;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col">
      <header className="safe-top flex items-center gap-3 px-4 pb-3">
        {onBack && (
          <IconButton label="Back" onClick={onBack}>
            <ArrowLeft size={20} />
          </IconButton>
        )}
        <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold sm:text-xl">{title}</h1>
        {right}
      </header>
      <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-6">{children}</main>
      {footer && <div className="safe-bottom border-t border-line/60 bg-bg/70 px-4 pt-3 backdrop-blur-md">{footer}</div>}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/60" onClick={onClose} />
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="glass-strong safe-bottom relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <IconButton label="Close" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

export function StatusDot({ online }: { online: boolean }) {
  return (
    <span
      className={cx('inline-block h-2.5 w-2.5 rounded-full', online ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400 animate-pulse')}
      aria-label={online ? 'online' : 'reconnecting'}
    />
  );
}
