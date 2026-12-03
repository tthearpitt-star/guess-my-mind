import { modeById } from '@shared/constants/index.ts';
import type { Highlight, RoomSnapshot } from '@shared/types/index.ts';
import { motion } from 'framer-motion';
import { Eye, EyeOff, House, Laugh, Plus, RotateCcw, Share2, Sparkles, Trophy, Zap } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Avatar2D } from '../components/Avatar2D';
import { Confetti } from '../components/feedback';
import { Button, Panel } from '../components/ui';
import { useReducedMotion } from '../hooks/useDevice';
import { useT } from '../i18n';
import { leaveRoom } from '../services/actions';
import { audio } from '../services/audio';
import { resultSummaryText, shareOrCopy } from '../services/share';
import { emitAck } from '../services/socket';
import { storage } from '../services/storage';
import { useUi } from '../stores/uiStore';

function Award({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Panel className="p-3">
      <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
        {icon}
        {title}
      </div>
      <div className="text-sm">{children}</div>
    </Panel>
  );
}

function HighlightText({ h, names }: { h: Highlight | null; names: Record<string, string> }) {
  if (!h) return <span className="text-muted">—</span>;
  return (
    <>
      {h.playerId && <b>{names[h.playerId]}: </b>}
      <span>{h.detail}</span>
      <span className="mt-0.5 block text-xs text-muted">
        Round {h.roundNumber} · {h.questionText}
      </span>
    </>
  );
}

export default function FinalResults({ room }: { room: RoomSnapshot }) {
  const t = useT();
  const settings = useUi((s) => s.settings);
  const toast = useUi((s) => s.toast);
  const go = useUi((s) => s.go);
  const reduced = useReducedMotion();
  const summary = room.summary!;
  const you = room.players.find((p) => p.id === room.youId);
  const opp = room.players.find((p) => p.id !== room.youId);
  const names = Object.fromEntries(Object.values(summary.stats).map((s) => [s.playerId, s.name]));
  const [busy, setBusy] = useState(false);
  const recorded = useRef(false);
  const winner = summary.winnerId ? room.players.find((p) => p.id === summary.winnerId) : null;

  useEffect(() => {
    audio.play('trophy');
    if (!recorded.current && settings.keepHistory) {
      recorded.current = true;
      storage.recordMatch(summary, room.youId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary.matchId]);

  const rematch = async () => {
    setBusy(true);
    const res = await emitAck('match:rematch', {});
    setBusy(false);
    if (!res.ok) toast(res.error ?? 'Could not start a rematch', 'error');
  };
  const share = async () => {
    const text = resultSummaryText(summary, room.youId, settings.shareNames);
    const res = await shareOrCopy({ title: 'Guess My Mind results', text, url: location.origin });
    if (res === 'copied') toast('Results copied to clipboard', 'success');
  };
  const newRoom = async () => {
    await leaveRoom();
    go('create');
  };

  const ordered = [you, opp].filter(Boolean) as NonNullable<typeof you>[];

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col">
      {!reduced && <Confetti />}
      <div className="safe-top px-4 text-center">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-muted">
          {t('final.title')} · {modeById(summary.mode).name}
        </div>
        <motion.h1 initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 140, delay: 0.2 }} className="mt-1 font-display text-3xl font-black gradient-text sm:text-4xl">
          {summary.isDraw ? t('final.draw') : t('final.wins', { name: winner?.name ?? '' })}
        </motion.h1>
      </div>
      <div className="min-h-[16vh] flex-1" />
      <div className="no-scrollbar max-h-[66vh] space-y-3 overflow-y-auto px-4 pb-2">
        <div className="grid grid-cols-2 gap-2">
          {ordered.map((p) => {
            const s = summary.stats[p.id]!;
            const won = summary.winnerId === p.id;
            return (
              <Panel key={p.id} strong className={won ? 'neon-ring p-3 text-center' : 'p-3 text-center'}>
                <div className="relative mx-auto w-fit">
                  <Avatar2D avatar={p.avatar} size={56} reaction={won ? 'victory' : summary.isDraw ? 'celebrating' : 'laughing'} />
                  {won && <Trophy size={20} className="absolute -right-2 -top-1 text-gold" />}
                </div>
                <div className="mt-1 truncate font-bold">{p.name}</div>
                <div className="font-display text-3xl font-black tabular-nums">{s.score}</div>
                <dl className="mt-2 space-y-0.5 text-xs text-muted">
                  <div className="flex justify-between">
                    <dt>{t('final.accuracy')}</dt>
                    <dd className="font-bold text-fg">{s.accuracy}%</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>{t('final.correct')}</dt>
                    <dd className="font-bold text-fg">
                      {s.correctPredictions}/{s.predictionAttempts}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>{t('final.reasoning')}</dt>
                    <dd className="font-bold text-fg">{s.reasoningBonuses}</dd>
                  </div>
                </dl>
              </Panel>
            );
          })}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <Award icon={<Eye size={14} />} title={t('final.predictable')}>
            {summary.mostPredictableId ? <b>{names[summary.mostPredictableId]}</b> : t('final.equal')}
          </Award>
          <Award icon={<EyeOff size={14} />} title={t('final.unpredictable')}>
            {summary.mostUnpredictableId ? <b>{names[summary.mostUnpredictableId]}</b> : t('final.equal')}
          </Award>
          <Award icon={<Laugh size={14} />} title={t('final.funniest')}>
            <HighlightText h={summary.funniestAnswer} names={names} />
          </Award>
          <Award icon={<Zap size={14} />} title={t('final.surprise')}>
            <HighlightText h={summary.biggestSurprise} names={names} />
          </Award>
          <Award icon={<Sparkles size={14} />} title={t('final.unexpected')}>
            <HighlightText h={summary.unexpectedMatch} names={names} />
          </Award>
        </div>
      </div>

      <div className="safe-bottom grid grid-cols-2 gap-2 px-4 pt-2">
        <Button className="col-span-2" size="lg" variant="gold" loading={busy} disabled={!!you?.wantsRematch || !opp} icon={<RotateCcw size={18} />} onClick={rematch}>
          {you?.wantsRematch ? t('final.waitingRematch', { name: opp?.name ?? '' }) : t('final.playAgain')}
        </Button>
        <Button variant="secondary" icon={<Share2 size={16} />} onClick={share}>
          {t('final.share')}
        </Button>
        <Button variant="secondary" icon={<Plus size={16} />} onClick={newRoom}>
          {t('final.newRoom')}
        </Button>
        <Button className="col-span-2" variant="ghost" icon={<House size={16} />} onClick={leaveRoom}>
          {t('final.home')}
        </Button>
      </div>
    </div>
  );
}
