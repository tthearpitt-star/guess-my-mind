import type { PublicPlayer, RoomSnapshot } from '@shared/types/index.ts';
import { motion } from 'framer-motion';
import { HeartCrack, ShieldCheck } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { LETTERS, SyncMeter } from '../components/game';
import { Button, cx, Panel } from '../components/ui';
import { useReducedMotion } from '../hooks/useDevice';
import { useCountdown } from '../hooks/useServerClock';
import { useT } from '../i18n';
import { answerLabel } from '../services/answers';
import { audio, haptic } from '../services/audio';
import { useGame } from '../stores/gameStore';
import { useUi } from '../stores/uiStore';

function AnswerCard({ player, room, flipped, delay }: { player: PublicPlayer; room: RoomSnapshot; flipped: boolean; delay: number }) {
  const t = useT();
  const round = room.round!;
  const ans = round.reveal?.answers[player.id];
  const choice = ans?.choice ?? null;
  const matched = round.reveal?.matched ?? false;

  return (
    <div className="relative h-52 [perspective:1000px] sm:h-56">
      <motion.div
        className="card-3d relative h-full w-full"
        initial={false}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.7, delay, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {/* back (face-down) */}
        <div className="backface-hidden glass-strong absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-3xl p-3">
          <div className="font-display text-5xl font-black text-white/15">?</div>
          <div className="text-sm font-bold">{player.name}</div>
          <div className="text-xs text-muted">🔒 {t('game.locked')}</div>
        </div>
        {/* front */}
        <div
          className={cx('backface-hidden glass-strong absolute inset-0 flex flex-col rounded-3xl p-3 [transform:rotateY(180deg)]')}
          style={{ boxShadow: matched ? '0 0 0 2px #fb7185, 0 18px 40px -14px #fb7185' : `0 0 0 1px ${player.avatar.color}88` }}
        >
          <div className="text-xs font-bold uppercase tracking-wider text-muted">{t('reveal.picked', { name: player.name })}</div>
          <div className="mt-2 flex flex-1 items-start gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display font-black" style={{ background: player.avatar.color }}>
              {choice === null ? '–' : LETTERS[choice]}
            </span>
            <span className="text-[15px] font-bold leading-snug">{choice === null ? t('reveal.noAnswer') : answerLabel(round.question, choice, player.id, room)}</span>
          </div>
          {ans?.explanation && <p className="line-clamp-3 text-xs italic text-muted">“{ans.explanation}”</p>}
        </div>
      </motion.div>
    </div>
  );
}

export default function Reveal({ room }: { room: RoomSnapshot }) {
  const t = useT();
  const round = room.round!;
  const markSeen = useGame((s) => s.markRevealSeen);
  const haptics = useUi((s) => s.settings.haptics);
  const reduced = useReducedMotion();
  const left = useCountdown(round.phase === 'locked' ? round.revealAt : null, 100);
  const count = left === null ? null : Math.ceil(left / 1000);
  const lastCount = useRef<number | null>(null);
  const you = room.players.find((p) => p.id === room.youId)!;
  const partner = room.players.find((p) => p.id !== room.youId);
  const reveal = round.phase === 'revealed' ? round.reveal : null;

  useEffect(() => {
    if (count !== null && count !== lastCount.current && count > 0) audio.play('count');
    lastCount.current = count;
  }, [count]);

  useEffect(() => {
    if (!reveal) return;
    audio.play('reveal');
    const id = window.setTimeout(() => {
      audio.play(reveal.matched ? 'match' : 'wrong');
      if (haptics) haptic(reveal.matched ? [20, 50, 20, 50, 40] : 30);
    }, 900);
    const auto = window.setTimeout(() => markSeen(round.id), reduced ? 4000 : 6500);
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(auto);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!reveal, round.id]);

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col px-4">
      <div className="safe-top flex items-start gap-2 pt-1">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-muted">{t('reveal.title')}</div>
          <div className="mt-1 font-display text-base font-bold leading-snug">{round.question.text}</div>
        </div>
        <SyncMeter sync={room.sync} compact />
      </div>
      <div className="min-h-[10vh] flex-1" />

      <div className="relative mb-3 flex min-h-24 flex-col items-center justify-center text-center">
        {!reveal && count !== null && (
          <motion.div key={count} initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="gradient-text font-display text-7xl font-black" aria-live="assertive">
            {count > 0 ? count : '💞'}
          </motion.div>
        )}
        {reveal && (
          <>
            <motion.div
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.8, type: 'spring', stiffness: 220, damping: 12 }}
              className={cx('flex items-center gap-2 font-display text-4xl font-black', reveal.matched ? 'text-rose-300' : 'text-muted')}
              aria-live="assertive"
            >
              {reveal.matched ? (
                <>💞 {t('reveal.match')}</>
              ) : (
                <>
                  <HeartCrack size={30} /> {t('reveal.miss')}
                </>
              )}
            </motion.div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="mt-1 font-display text-lg font-black text-gold">
              {reveal.roundPoints > 0 ? `+${reveal.roundPoints} sync` : reveal.roundPoints < 0 ? `${reveal.roundPoints} sync` : ''}
              {reveal.streak >= 2 && <span className="ml-2 text-sm">🔥 {t('sync.streak', { n: reveal.streak })}</span>}
            </motion.div>
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.5 }} className="mt-1 text-sm font-semibold text-fg/90">
              “{reveal.commentary}”
            </motion.p>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <AnswerCard player={you} room={room} flipped={!!reveal} delay={0} />
        {partner && <AnswerCard player={partner} room={room} flipped={!!reveal} delay={reduced ? 0 : 0.15} />}
      </div>

      <Panel className="mt-3 flex items-center gap-2 px-3 py-2 text-xs">
        <ShieldCheck size={16} className="shrink-0 text-good" />
        <span className="text-muted">
          {t('reveal.syncCode')}: <b className="font-mono text-fg">{round.syncCode ?? '…'}</b> · {t('reveal.syncOk')}
        </span>
      </Panel>

      <div className="safe-bottom pt-3">
        <Button full size="lg" disabled={!reveal} onClick={() => markSeen(round.id)}>
          {t('reveal.continue')}
        </Button>
      </div>
    </div>
  );
}
