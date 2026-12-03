import type { PublicPlayer, RoomSnapshot } from '@shared/types/index.ts';
import { motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { useState } from 'react';
import { Avatar2D } from '../components/Avatar2D';
import { LETTERS, SyncMeter } from '../components/game';
import { EmojiBar } from '../components/Reactions';
import { Button, cx, Panel } from '../components/ui';
import { useT } from '../i18n';
import { answerLabel } from '../services/answers';
import { audio } from '../services/audio';
import { emitAck } from '../services/socket';
import { useUi } from '../stores/uiStore';

function AnswerRow({ room, player }: { room: RoomSnapshot; player: PublicPlayer }) {
  const t = useT();
  const round = room.round!;
  const ans = round.reveal!.answers[player.id]!;
  return (
    <div className="flex gap-3">
      <Avatar2D avatar={player.avatar} size={36} />
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-muted">{player.name}</div>
        <div className="font-semibold">
          {ans.timedOut || ans.choice === null ? t('reveal.noAnswer') : `${LETTERS[ans.choice]} · ${answerLabel(round.question, ans.choice, player.id, room)}`}
        </div>
        {ans.explanation && <p className="mt-0.5 text-sm italic text-fg/85">“{ans.explanation}”</p>}
      </div>
    </div>
  );
}

export default function RoundResults({ room }: { room: RoomSnapshot }) {
  const t = useT();
  const toast = useUi((s) => s.toast);
  const round = room.round!;
  const reveal = round.reveal!;
  const you = room.players.find((p) => p.id === room.youId)!;
  const partner = room.players.find((p) => p.id !== room.youId);
  const [busy, setBusy] = useState(false);
  const last = round.number >= round.total;
  const iAmReady = round.nextReady[you.id];
  const canHeart = !!partner && reveal.canHeart[you.id];
  const hearted = reveal.hearted[you.id];

  const heart = async () => {
    const res = await emitAck('round:heart', { roundId: round.id });
    if (!res.ok) toast(res.error ?? 'Could not send the heart', 'error');
    else audio.play('match');
  };
  const next = async () => {
    setBusy(true);
    const res = await emitAck('round:next', { roundId: round.id });
    setBusy(false);
    if (!res.ok) toast(res.error ?? 'Could not continue', 'error');
  };

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col">
      <div className="safe-top flex items-center gap-2 px-4 pb-2">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-muted">
            {t('results.title')} · {round.number}/{round.total}
          </div>
          <div className={cx('font-display text-2xl font-black', reveal.matched ? 'text-rose-300' : 'text-muted')}>
            {reveal.matched ? `💞 ${t('reveal.match')}` : `💔 ${t('reveal.miss')}`}
          </div>
        </div>
        <SyncMeter sync={room.sync} />
      </div>
      <div className="min-h-[8vh] flex-1" />
      <div className="no-scrollbar max-h-[74vh] space-y-3 overflow-y-auto px-4 pb-2">
        <Panel strong className="p-4">
          <div className="text-sm text-muted">{round.question.text}</div>
          <p className="mt-1 font-display text-base font-bold">“{reveal.commentary}”</p>
          {reveal.triviaAnswerIndex !== null && (
            <p className="mt-2 text-sm">
              {t('results.trivia')}:{' '}
              <b className="text-good">
                {LETTERS[reveal.triviaAnswerIndex]} · {round.question.choices[reveal.triviaAnswerIndex]}
              </b>
            </p>
          )}
        </Panel>

        <Panel className="space-y-3 p-4">
          <AnswerRow room={room} player={you} />
          {partner && <AnswerRow room={room} player={partner} />}
        </Panel>

        {partner && (canHeart || hearted) && (
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <Panel className={cx('flex items-center gap-3 p-4', canHeart && 'neon-ring')}>
              <Heart className={hearted ? 'fill-rose-400 text-rose-400' : 'text-rose-300'} size={26} />
              <div className="min-w-0 flex-1 text-sm font-bold">{hearted ? t('results.hearted') : t('results.heartAsk', { name: partner.name })}</div>
              {canHeart && (
                <Button size="sm" variant="gold" onClick={heart}>
                  {t('results.heartYes', { n: round.rules.heartBonus })}
                </Button>
              )}
            </Panel>
          </motion.div>
        )}

        {reveal.scoreEvents.length > 0 && (
          <Panel className="p-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-muted">{t('results.points')}</div>
            <ul className="space-y-1.5">
              {reveal.scoreEvents.map((e, i) => {
                const who = e.playerId ? room.players.find((p) => p.id === e.playerId) : null;
                return (
                  <motion.li key={`${e.reason}-${e.playerId ?? 'pair'}`} initial={{ x: -10, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.08 }} className="flex items-center gap-2 text-sm">
                    <span className="flex-1 text-muted">
                      {e.label}
                      {who ? ` → ${who.name}` : ''}
                    </span>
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
          {iAmReady ? t('results.waitingNext', { name: partner?.name ?? '' }) : last ? t('results.final') : t('results.next')}
        </Button>
      </div>
    </div>
  );
}
