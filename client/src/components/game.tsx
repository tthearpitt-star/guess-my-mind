import { categoryById, specialById } from '@shared/constants/index.ts';
import type { PublicPlayer, PublicRound, SyncState } from '@shared/types/index.ts';
import { motion } from 'framer-motion';
import { Check, Crown, LogOut, Settings } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useCountdown } from '../hooks/useServerClock';
import { useT } from '../i18n';
import { audio } from '../services/audio';
import { useUi } from '../stores/uiStore';
import { Avatar2D } from './Avatar2D';
import { NamedIcon } from './Icon';
import { Chip, cx, IconButton, StatusDot } from './ui';

export const LETTERS = ['A', 'B', 'C', 'D'] as const;

export function PlayerChip({
  player,
  you,
  status,
  align = 'left',
  highlight,
}: {
  player: PublicPlayer | undefined;
  you?: boolean;
  status?: ReactNode;
  align?: 'left' | 'right';
  highlight?: boolean;
}) {
  const t = useT();
  if (!player) {
    return (
      <div className={cx('glass flex flex-1 items-center gap-2 rounded-2xl p-2', align === 'right' && 'flex-row-reverse text-right')}>
        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-line text-muted">?</div>
        <span className="text-sm text-muted">{t('common.partner')}</span>
      </div>
    );
  }
  return (
    <div
      className={cx(
        'glass flex min-w-0 flex-1 items-center gap-2 rounded-2xl p-2 transition',
        align === 'right' && 'flex-row-reverse text-right',
        highlight && 'neon-ring',
      )}
    >
      <Avatar2D avatar={player.avatar} size={40} ring title={player.name} />
      <div className="min-w-0 flex-1">
        <div className={cx('flex items-center gap-1.5 text-sm font-bold', align === 'right' && 'flex-row-reverse')}>
          <span className="truncate">{player.name}</span>
          {you && <span className="rounded-md bg-white/10 px-1.5 text-[10px] uppercase tracking-wider text-muted">{t('game.you')}</span>}
          {player.isHost && <Crown size={12} className="shrink-0 text-gold" aria-label={t('lobby.host')} />}
          <StatusDot online={player.connected} />
        </div>
        <div className="truncate text-xs text-muted">{status}</div>
      </div>
      {player.hearts > 0 && (
        <motion.div
          key={player.hearts}
          initial={{ scale: 1.5 }}
          animate={{ scale: 1 }}
          className="px-1 text-sm font-black tabular-nums text-rose-300"
          aria-label={`${player.hearts} hearts received`}
        >
          ❤️{player.hearts}
        </motion.div>
      )}
    </div>
  );
}

/** The pair's shared score: a heart that fills up with compatibility. */
export function SyncMeter({ sync, compact }: { sync: SyncState; compact?: boolean }) {
  const t = useT();
  const pct = sync.answered ? sync.compatibility : 0;
  const size = compact ? 44 : 56;
  return (
    <div className="glass flex shrink-0 items-center gap-2 rounded-2xl px-2.5 py-1.5" aria-label={`${t('sync.score')} ${sync.score}, ${pct}% ${t('sync.compat')}`}>
      <svg viewBox="0 0 32 30" width={size * 0.62} height={size * 0.58} aria-hidden>
        <defs>
          <clipPath id="sync-heart">
            <path d="M16 29 C16 29 1 19.5 1 9.5 C1 4.5 5 1 9.5 1 C12.5 1 14.8 2.7 16 5 C17.2 2.7 19.5 1 22.5 1 C27 1 31 4.5 31 9.5 C31 19.5 16 29 16 29Z" />
          </clipPath>
        </defs>
        <path d="M16 29 C16 29 1 19.5 1 9.5 C1 4.5 5 1 9.5 1 C12.5 1 14.8 2.7 16 5 C17.2 2.7 19.5 1 22.5 1 C27 1 31 4.5 31 9.5 C31 19.5 16 29 16 29Z" fill="rgba(255,255,255,0.08)" stroke="#fb7185" strokeWidth="1.5" />
        <g clipPath="url(#sync-heart)">
          <motion.rect x="0" width="32" fill="#fb7185" initial={false} animate={{ y: 30 - (30 * pct) / 100, height: (30 * pct) / 100 }} transition={{ duration: 0.8 }} />
        </g>
      </svg>
      <div className="leading-tight">
        <motion.div key={sync.score} initial={{ scale: 1.3, color: '#fda4af' }} animate={{ scale: 1, color: '#ffffff' }} className="font-display text-lg font-black tabular-nums">
          {sync.score}
        </motion.div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
          {sync.answered ? `${pct}% ${t('sync.compat')}` : t('sync.score')}
          {sync.streak >= 2 && <span className="ml-1 text-gold">🔥{sync.streak}</span>}
        </div>
      </div>
    </div>
  );
}

export function TimerRing({ round }: { round: PublicRound }) {
  const t = useT();
  const left = useCountdown(round.deadline, 200);
  const total = round.rules.timerSeconds * 1000;
  const lastTick = useRef<number | null>(null);
  const secs = left === null ? null : Math.ceil(left / 1000);
  useEffect(() => {
    if (secs !== null && secs <= 5 && secs > 0 && lastTick.current !== secs && !round.you) audio.play('tick');
    lastTick.current = secs;
  }, [secs, round.you]);

  if (round.rules.timerSeconds === 0) {
    return <Chip>{t('game.untimed')}</Chip>;
  }
  if (round.paused || left === null) {
    return <Chip color="#fbbf24">⏸</Chip>;
  }
  const ratio = total ? left / total : 0;
  const danger = secs !== null && secs <= 5;
  const C = 2 * Math.PI * 18;
  return (
    <div className="relative h-12 w-12" role="timer" aria-label={t('game.timeLeft', { s: secs ?? 0 })}>
      <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90">
        <circle cx="22" cy="22" r="18" stroke="rgba(255,255,255,0.12)" strokeWidth="4" fill="none" />
        <circle
          cx="22"
          cy="22"
          r="18"
          stroke={danger ? '#fb7185' : '#38bdf8'}
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - ratio)}
          style={{ transition: 'stroke-dashoffset 0.2s linear' }}
        />
      </svg>
      <span className={cx('absolute inset-0 flex items-center justify-center font-display text-sm font-black tabular-nums', danger && 'text-bad')}>
        {secs}
      </span>
    </div>
  );
}

export function RoundHeader({ round, onLeave }: { round: PublicRound; onLeave: () => void }) {
  const t = useT();
  const openSettings = useUi((s) => s.setSettingsSheet);
  const cat = categoryById(round.question.category);
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold uppercase tracking-[0.16em] text-muted">{t('game.round', { n: round.number, total: round.total })}</div>
        <div className="mt-1 flex flex-wrap gap-1.5">
          <Chip color={cat.color}>
            <span aria-hidden>{cat.emoji}</span> {cat.name}
          </Chip>
          {round.special && (
            <Chip color="#fbbf24">
              <NamedIcon name={specialById(round.special).icon} size={12} /> {specialById(round.special).name}
            </Chip>
          )}
        </div>
      </div>
      <TimerRing round={round} />
      <IconButton label="Settings" onClick={() => openSettings(true)}>
        <Settings size={18} />
      </IconButton>
      <IconButton label="Leave match" onClick={onLeave}>
        <LogOut size={18} />
      </IconButton>
    </div>
  );
}

export function ChoiceList({
  choices,
  selected,
  onSelect,
  accent,
  disabled,
  marks,
  label,
}: {
  choices: readonly string[];
  selected: number | null;
  onSelect?: (i: number) => void;
  accent: 'brand' | 'electric';
  disabled?: boolean;
  marks?: Record<number, ReactNode>;
  label: string;
}) {
  const color = accent === 'brand' ? '#a855f7' : '#38bdf8';
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-2 sm:grid-cols-2">
      {choices.map((c, i) => {
        const active = selected === i;
        return (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => {
              audio.play('click');
              onSelect?.(i);
            }}
            className={cx(
              'group relative flex min-h-14 items-center gap-3 rounded-2xl border px-3 py-2.5 text-left text-[15px] font-semibold transition',
              active ? 'border-transparent text-white' : 'border-line bg-white/[0.04] hover:bg-white/[0.08]',
              disabled && !active && 'opacity-60',
            )}
            style={active ? { background: `linear-gradient(120deg, ${color}cc, ${color}66)`, boxShadow: `0 0 0 1px ${color}, 0 10px 30px -12px ${color}` } : undefined}
          >
            <span
              className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-display text-sm font-black', active ? 'bg-white text-[#1b1033]' : 'bg-white/10 text-muted')}
            >
              {active ? <Check size={16} /> : LETTERS[i]}
            </span>
            <span className="min-w-0 flex-1">{c}</span>
            {marks?.[i]}
          </button>
        );
      })}
    </div>
  );
}
