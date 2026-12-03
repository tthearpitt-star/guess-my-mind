import { categoryById, modeById } from '@shared/constants/index.ts';
import type { CategorySync, Highlight, RoomSnapshot } from '@shared/types/index.ts';
import { motion } from 'framer-motion';
import { Flame, Heart, HeartCrack, House, Laugh, Plus, RotateCcw, Share2, Sparkles, Target, Zap } from 'lucide-react';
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

function CategoryText({ c }: { c: CategorySync | null }) {
  if (!c) return <span className="text-muted">—</span>;
  const meta = categoryById(c.category);
  return (
    <span>
      {meta.emoji} <b>{meta.name}</b> · {c.matches}/{c.rounds} matched
    </span>
  );
}

/** Circular compatibility gauge. */
function CompatRing({ pct }: { pct: number }) {
  const C = 2 * Math.PI * 52;
  return (
    <div className="relative mx-auto h-36 w-36">
      <svg viewBox="0 0 120 120" className="h-36 w-36 -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r="52" stroke="rgba(255,255,255,0.1)" strokeWidth="10" fill="none" />
        <motion.circle
          cx="60"
          cy="60"
          r="52"
          stroke="url(#compat-grad)"
          strokeWidth="10"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C * (1 - pct / 100) }}
          transition={{ duration: 1.6, ease: 'easeOut', delay: 0.3 }}
        />
        <defs>
          <linearGradient id="compat-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#c084fc" />
            <stop offset="1" stopColor="#fb7185" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-4xl font-black tabular-nums">{pct}%</span>
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted">in sync</span>
      </div>
    </div>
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
  const partner = room.players.find((p) => p.id !== room.youId);
  const [busy, setBusy] = useState(false);
  const recorded = useRef(false);
  const { sync, verdict, names } = summary;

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
    const res = await shareOrCopy({ title: 'Our Soul Sync results', text, url: location.origin });
    if (res === 'copied') toast('Results copied to clipboard', 'success');
  };
  const newRoom = async () => {
    await leaveRoom();
    go('create');
  };

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col">
      {!reduced && sync.compatibility >= 50 && <Confetti />}
      <div className="safe-top px-4 text-center">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-muted">
          {t('final.title')} · {modeById(summary.mode).name}
        </div>
      </div>
      <div className="min-h-[14vh] flex-1" />
      <div className="no-scrollbar max-h-[72vh] space-y-3 overflow-y-auto px-4 pb-2">
        <Panel strong className="p-4 text-center">
          <div className="mb-2 flex items-center justify-center gap-3">
            {you && <Avatar2D avatar={you.avatar} size={48} reaction={sync.compatibility >= 30 ? 'celebrating' : 'laughing'} />}
            <Heart className="fill-rose-400 text-rose-400" size={22} />
            {partner && <Avatar2D avatar={partner.avatar} size={48} reaction={sync.compatibility >= 30 ? 'celebrating' : 'laughing'} />}
          </div>
          <CompatRing pct={sync.compatibility} />
          <motion.h1 initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 140, delay: 1.2 }} className="mt-2 gradient-text font-display text-3xl font-black">
            {verdict.emoji} {verdict.title}
          </motion.h1>
          <p className="mt-1 text-sm text-muted">{verdict.line}</p>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-white/5 p-2">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('final.score')}</dt>
              <dd className="font-display text-xl font-black tabular-nums">{sync.score}</dd>
            </div>
            <div className="rounded-2xl bg-white/5 p-2">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('final.matches')}</dt>
              <dd className="font-display text-xl font-black tabular-nums">
                {sync.matches}/{sync.answered}
              </dd>
            </div>
            <div className="rounded-2xl bg-white/5 p-2">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">{t('final.streak')}</dt>
              <dd className="font-display text-xl font-black tabular-nums">🔥{sync.bestStreak}</dd>
            </div>
          </dl>
        </Panel>

        <div className="grid gap-2 sm:grid-cols-2">
          <Award icon={<Heart size={14} />} title={t('final.romantic')}>
            {summary.mostRomanticId ? (
              <>
                <b>{names[summary.mostRomanticId]}</b> · ❤️ {summary.hearts[summary.mostRomanticId]}
              </>
            ) : (
              t('final.tie')
            )}
          </Award>
          <Award icon={<Zap size={14} />} title={t('final.quickest')}>
            {summary.quickestId ? (
              <>
                <b>{names[summary.quickestId]}</b> · {((summary.avgSpeedMs[summary.quickestId] ?? 0) / 1000).toFixed(1)}s avg
              </>
            ) : (
              '—'
            )}
          </Award>
          <Award icon={<Target size={14} />} title={t('final.best')}>
            <CategoryText c={summary.bestCategory} />
          </Award>
          <Award icon={<Flame size={14} />} title={t('final.worst')}>
            <CategoryText c={summary.worstCategory} />
          </Award>
          <Award icon={<Sparkles size={14} />} title={t('final.sweetest')}>
            <HighlightText h={summary.sweetestMatch} names={names} />
          </Award>
          <Award icon={<HeartCrack size={14} />} title={t('final.mismatch')}>
            <HighlightText h={summary.biggestMismatch} names={names} />
          </Award>
          <Award icon={<Laugh size={14} />} title={t('final.funniest')}>
            <HighlightText h={summary.funniestAnswer} names={names} />
          </Award>
        </div>
      </div>

      <div className="safe-bottom grid grid-cols-2 gap-2 px-4 pt-2">
        <Button className="col-span-2" size="lg" variant="gold" loading={busy} disabled={!!you?.wantsRematch || !partner} icon={<RotateCcw size={18} />} onClick={rematch}>
          {you?.wantsRematch ? t('final.waitingRematch', { name: partner?.name ?? '' }) : t('final.playAgain')}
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
