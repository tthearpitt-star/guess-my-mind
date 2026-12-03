import type { PublicPlayer, RoomSnapshot } from '@shared/types/index.ts';
import { motion } from 'framer-motion';
import { Check, Heart, X } from 'lucide-react';
import { useState } from 'react';
import { Avatar2D } from '../components/Avatar2D';
import { LETTERS, PlayerChip } from '../components/game';
import { EmojiBar } from '../components/Reactions';
import { Button, cx, Panel } from '../components/ui';
import { useT } from '../i18n';
import { audio } from '../services/audio';
import { emitAck } from '../services/socket';
import { useUi } from '../stores/uiStore';

function Row({ room, player, predictor }: { room: RoomSnapshot; player: PublicPlayer; predictor: PublicPlayer | undefined }) {
  const t = useT();
  const round = room.round!;
  const reveal = round.reveal!;
  const mine = reveal.answers[player.id]!;
  const theirs = predictor ? reveal.answers[predictor.id] : undefined;
  const correct = predictor ? reveal.correctPrediction[predictor.id] : false;
  const text = (i: number | null | undefined) => (i === null || i === undefined ? '—' : `${LETTERS[i]} · ${round.question.choices[i]}`);
  return (
    <Panel className="p-3">
      <div className="mb-2 flex items-center gap-2">
        <Avatar2D avatar={player.avatar} size={32} />
        <span className="font-bold">{player.name}</span>
        {mine.doubleDown && <span className="rounded-md bg-gold/20 px-1.5 text-[10px] font-black text-gold">×2</span>}
      </div>
      <dl className="grid gap-1.5 text-sm">
        <div className="flex gap-2">
          <dt className="w-28 shrink-0 text-muted">{t('results.actual')}</dt>
          <dd className="font-semibold">{mine.timedOut ? t('reveal.noAnswer') : text(mine.personalChoice)}</dd>
        </div>
        {round.rules.requiresPrediction && predictor && (
          <div className="flex gap-2">
            <dt className="w-28 shrink-0 text-muted">{t('reveal.predicted', { name: predictor.name })}</dt>
            <dd className={cx('flex items-start gap-1 font-semibold', correct ? 'text-good' : 'text-bad')}>
              {correct ? <Check size={16} className="mt-0.5 shrink-0" /> : <X size={16} className="mt-0.5 shrink-0" />}
              {text(theirs?.predictedChoice)}
            </dd>
          </div>
        )}
        {mine.explanation && (
          <div className="flex gap-2">
            <dt className="w-28 shrink-0 text-muted">{t('game.explain')}</dt>
            <dd className="italic text-fg/90">“{mine.explanation}”</dd>
          </div>
        )}
      </dl>
    </Panel>
  );
}

export default function RoundResults({ room }: { room: RoomSnapshot }) {
  const t = useT();
  const toast = useUi((s) => s.toast);
  const round = room.round!;
  const reveal = round.reveal!;
  const you = room.players.find((p) => p.id === room.youId)!;
  const opp = room.players.find((p) => p.id !== room.youId);
  const [busy, setBusy] = useState(false);
  const last = round.number >= round.total;
  const iAmReady = round.nextReady[you.id];

  const bonusPoints = round.rules.memoryBonus || round.rules.reasoningBonus;
  const canGrant = !!opp && reveal.reasoningEligible[opp.id] && !reveal.reasoningGranted[opp.id];
  const oppExplanation = opp ? reveal.answers[opp.id]?.explanation : '';

  const grant = async () => {
    if (!opp) return;
    const res = await emitAck('round:grant', { roundId: round.id, predictorId: opp.id });
    if (!res.ok) toast(res.error ?? 'Could not grant', 'error');
    else audio.play('correct');
  };
  const next = async () => {
    setBusy(true);
    const res = await emitAck('round:next', { roundId: round.id });
    setBusy(false);
    if (!res.ok) toast(res.error ?? 'Could not continue', 'error');
  };

  const events = reveal.scoreEvents;

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col">
      <div className="safe-top px-4 pb-2">
        <div className="mb-2 text-center text-xs font-bold uppercase tracking-[0.2em] text-muted">
          {t('results.title')} · {round.number}/{round.total}
        </div>
        <div className="flex gap-2">
          <PlayerChip player={you} you status={`+${reveal.roundPoints[you.id] ?? 0} ${t('results.points').toLowerCase()}`} />
          <PlayerChip player={opp} align="right" status={opp ? `+${reveal.roundPoints[opp.id] ?? 0}` : ''} />
        </div>
      </div>
      <div className="min-h-[8vh] flex-1" />
      <div className="no-scrollbar max-h-[74vh] space-y-3 overflow-y-auto px-4 pb-2">
        <Panel strong className="p-4">
          <div className="text-sm text-muted">{round.question.text}</div>
          <p className="mt-1 font-display text-base font-bold">“{reveal.commentary}”</p>
          {reveal.triviaAnswerIndex !== null && (
            <p className="mt-2 text-sm">
              {t('results.trivia')}: <b className="text-good">{LETTERS[reveal.triviaAnswerIndex]} · {round.question.choices[reveal.triviaAnswerIndex]}</b>
            </p>
          )}
        </Panel>

        <Row room={room} player={you} predictor={opp} />
        {opp && <Row room={room} player={opp} predictor={you} />}

        {canGrant && opp && (
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <Panel className="neon-ring p-4">
              <div className="font-bold">{t('results.grantAsk', { name: opp.name })}</div>
              {oppExplanation && <p className="mt-1 text-sm italic text-muted">“{oppExplanation}”</p>}
              <Button className="mt-3" size="sm" variant="gold" icon={<Heart size={16} />} onClick={grant}>
                {t('results.grantYes', { n: bonusPoints })}
              </Button>
            </Panel>
          </motion.div>
        )}

        {events.length > 0 && (
          <Panel className="p-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-muted">{t('results.points')}</div>
            <ul className="space-y-1.5">
              {events.map((e, i) => {
                const who = room.players.find((p) => p.id === e.playerId);
                return (
                  <motion.li key={`${e.playerId}-${e.reason}`} initial={{ x: -10, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.08 }} className="flex items-center gap-2 text-sm">
                    <span className="font-semibold">{who?.name}</span>
                    <span className="flex-1 text-muted">{e.label}</span>
                    <span className={cx('font-display font-black tabular-nums', e.points >= 0 ? 'text-gold' : 'text-bad')}>
                      {e.points >= 0 ? `+${e.points}` : e.points}
                    </span>
                  </motion.li>
                );
              })}
            </ul>
          </Panel>
        )}
        <EmojiBar />
      </div>

      <div className="safe-bottom px-4 pt-2">
        <Button full size="lg" variant={last ? 'gold' : 'primary'} loading={busy} disabled={iAmReady} onClick={next}>
          {iAmReady ? t('results.waitingNext', { name: opp?.name ?? '' }) : last ? t('results.final') : t('results.next')}
        </Button>
      </div>
    </div>
  );
}
