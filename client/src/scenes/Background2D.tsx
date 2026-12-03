import { useMemo } from 'react';
import { DEFAULT_AVATAR } from '@shared/constants/index.ts';
import { Avatar2D } from '../components/Avatar2D';
import { reactionFor } from '../hooks/useAvatarReactions';
import { useGame } from '../stores/gameStore';
import { useUi } from '../stores/uiStore';
import type { SceneMode } from './Arena';

/**
 * Graceful 2D fallback for devices without (fast) WebGL: CSS gradients, drifting particles
 * and SVG avatars on glowing podiums — same information, a fraction of the cost.
 */
export default function Background2D({ mode, reduced }: { mode: SceneMode; reduced: boolean }) {
  const room = useGame((s) => s.room);
  const emotes = useGame((s) => s.emotes);
  const profile = useUi((s) => s.profile);
  const particles = useMemo(
    () =>
      Array.from({ length: reduced ? 0 : 18 }, (_, i) => ({
        left: `${(i * 53) % 100}%`,
        size: 2 + ((i * 7) % 4),
        duration: 9 + ((i * 13) % 11),
        delay: -((i * 17) % 15),
        dx: `${((i * 31) % 60) - 30}px`,
        color: ['#a78bfa', '#38bdf8', '#f472b6'][i % 3],
      })),
    [reduced],
  );

  const meP = room?.players.find((p) => p.id === room.youId);
  const opp = room?.players.find((p) => p.id !== room.youId);
  const now = Date.now();
  const r = (id: string | undefined) => {
    if (!id) return 'idle' as const;
    const e = emotes[id];
    return e && e.until > now ? e.reaction : reactionFor(room, id);
  };
  const compact = mode === 'game' || mode === 'reveal';

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_0%,#2a1457_0%,#120c26_45%,#090714_100%)]" />
      <div className="absolute -left-1/4 top-1/3 h-[60vh] w-[60vh] rounded-full bg-[#9333ea]/20 blur-3xl" />
      <div className="absolute -right-1/4 top-1/4 h-[55vh] w-[55vh] rounded-full bg-[#38bdf8]/15 blur-3xl" />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(transparent,rgba(147,51,234,0.15))]" />
      {particles.map((p, i) => (
        <span
          key={i}
          className="particle"
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            background: p.color,
            boxShadow: `0 0 8px ${p.color}`,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
            ['--dx' as string]: p.dx,
          }}
        />
      ))}
      {(
        <div className={`absolute inset-x-0 flex justify-center gap-[18vw] ${compact ? 'top-[7vh]' : 'top-[12vh]'}`}>
          {[meP ?? null, opp ?? null].map((p, i) => {
            const avatar = p?.avatar ?? (i === 0 ? { ...DEFAULT_AVATAR, ...(profile?.avatar ?? {}) } : null);
            return (
              <div key={i} className="flex flex-col items-center">
                <div className={reduced ? '' : 'float-deco animate-float'} style={{ animationDelay: `${i * 0.8}s` }}>
                  {avatar ? (
                    <Avatar2D avatar={avatar} size={compact ? 72 : 96} reaction={p ? r(p.id) : 'idle'} />
                  ) : (
                    <div className="flex h-24 w-24 items-center justify-center rounded-full border border-dashed border-brand-soft/50 text-3xl text-brand-soft/70">?</div>
                  )}
                </div>
                <div
                  className="mt-1 h-3 w-24 rounded-[50%]"
                  style={{ background: `radial-gradient(closest-side, ${avatar?.color ?? '#6d28d9'}aa, transparent)` }}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
