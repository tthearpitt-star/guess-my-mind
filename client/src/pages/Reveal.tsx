import type { PublicPlayer, RoomSnapshot } from '@shared/types/index.ts';
import { motion } from 'framer-motion';
import { Check, ShieldCheck, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { LETTERS } from '../components/game';
import { Button, cx, Panel } from '../components/ui';
import { useReducedMotion } from '../hooks/useDevice';
import { useCountdown } from '../hooks/useServerClock';
import { useT } from '../i18n';
import { audio, haptic } from '../services/audio';
import { useGame } from '../stores/gameStore';
import { useUi } from '../stores/uiStore';

function AnswerCard({
  player,
  predictor,
  room,
  flipped,
  delay,
}: {
  player: PublicPlayer;
  predictor: PublicPlayer | undefined;
  room: RoomSnapshot;
  flipped: boolean;
  delay: number;
}) {
  const t = useT();
  const round = room.round!;
  const reveal = round.reveal;
  const ans = reveal?.answers[player.id];
  const pred = predictor ? reveal?.answers[predictor.id] : undefined;
  const correct = predictor ? reveal?.correctPrediction[predictor.id] : false;
  const points = reveal?.roundPoints[player.id] ?? 0;
  const choice = ans?.personalChoice ?? null;

  return (
    <div className="relative h-56 [perspective:1000px] sm:h-60">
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
          className="backface-hidden glass-strong absolute inset-0 flex flex-col rounded-3xl p-3 [transform:rotateY(180deg)]"
          style={{ boxShadow: `0 0 0 1px ${player.avatar.color}88, 0 18px 40px -18px ${player.avatar.color}` }}
        >
          <div className="text-xs font-bold uppercase tracking-wider text-muted">{t('reveal.picked', { name: player.name })}</div>
          <div className="mt-2 flex flex-1 items-start gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display font-black" style={{ background: player.avatar.color }}>
              {choice === null ? '–' : LETTERS[choice]}
            </span>
            <span className="text-[15px] font-bold leading-snug">{choice === null ? t('reveal.noAnswer') : round.question.choices[choice]}</span>
          </div>
          {round.rules.requiresPrediction && predictor && (
            <div className={cx('mt-2 flex items-center gap-2 rounded-xl px-2 py-1.5 text-xs font-semibold', correct ? 'bg-good/15 text-good' : 'bg-bad/15 text-bad')}>
              {correct ? <Check size={14} /> : <X size={14} />}
              <span className="truncate">
                {t('reveal.predicted', { name: predictor.name })}: {pred?.predictedChoice === null || pred?.predictedChoice === undefined ? '–' : LETTERS[pred.predictedChoice]}
              </span>
            </div>
          )}
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={flipped ? { scale: 1, opacity: 1 } : {}}
            transition={{ delay: delay + 0.75, type: 'spring', stiffness: 260 }}
            className={cx('absolute -top-3 right-3 rounded-full px-3 py-1 font-display text-sm font-black', points > 0 ? 'bg-gold text-[#1b1203]' : 'bg-white/15 text-muted')}
          >
            {points > 0 ? `+${points}` : points}
          </motion.div>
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
  const opp = room.players.find((p) => p.id !== room.youId);
  const revealed = round.phase === 'revealed' && !!round.reveal;

  useEffect(() => {
    if (count !== null && count !== lastCount.current && count > 0) audio.play('count');
    lastCount.current = count;
  }, [count]);

  useEffect(() => {
    if (!revealed || !round.reveal) return;
    audio.play('reveal');
    const mine = round.reveal.correctPrediction[room.youId];
    const id = window.setTimeout(() => {
      if (round.reveal?.matched && round.rules.matchReward > 0) audio.play('match');
      else audio.play(mine ? 'correct' : 'wrong');
      if (haptics) haptic(mine ? [20, 50, 20] : 30);
    }, 900);
    const auto = window.setTimeout(() => markSeen(round.id), reduced ? 4000 : 6500);
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(auto);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed, round.id]);

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col px-4">
      <div className="safe-top pt-1 text-center">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-muted">{t('reveal.title')}</div>
        <div className="mt-1 font-display text-base font-bold leading-snug">{round.question.text}</div>
      </div>
      <div className="min-h-[12vh] flex-1" />

      <div className="relative mb-3 flex h-24 items-center justify-center">
        {!revealed && count !== null && (
          <motion.div
            key={count}
            initial={{ scale: 2.2, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="font-display text-7xl font-black gradient-text"
            aria-live="assertive"
          >
            {count > 0 ? count : '!'}
          </motion.div>
        )}
        {revealed && round.reveal && (
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4 }} className="text-center font-display text-base font-bold sm:text-lg">
            “{round.reveal.commentary}”
          </motion.p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <AnswerCard player={you} predictor={opp} room={room} flipped={revealed} delay={0} />
        {opp && <AnswerCard player={opp} predictor={you} room={room} flipped={revealed} delay={reduced ? 0 : 0.15} />}
      </div>

      <Panel className="mt-3 flex items-center gap-2 px-3 py-2 text-xs">
        <ShieldCheck size={16} className="shrink-0 text-good" />
        <span className="text-muted">
          {t('reveal.syncCode')}: <b className="font-mono text-fg">{round.syncCode ?? '…'}</b> · {t('reveal.syncOk')}
        </span>
      </Panel>

      <div className="safe-bottom pt-3">
        <Button full size="lg" disabled={!revealed} onClick={() => markSeen(round.id)}>
          {t('reveal.continue')}
        </Button>
      </div>
    </div>
  );
}
