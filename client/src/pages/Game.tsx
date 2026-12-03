import { EXPLANATION_MAX, specialById } from '@shared/constants/index.ts';
import type { RoomSnapshot } from '@shared/types/index.ts';
import { AnimatePresence, motion } from 'framer-motion';
import { Coins, Eye, Lock, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ChoiceList, LETTERS, PlayerChip, RoundHeader } from '../components/game';
import { EmojiBar } from '../components/Reactions';
import { Button, cx, Panel, Sheet } from '../components/ui';
import { useT } from '../i18n';
import { leaveRoom } from '../services/actions';
import { audio, haptic } from '../services/audio';
import { emitAck } from '../services/socket';
import { useUi } from '../stores/uiStore';

type Step = 'self' | 'predict';

export default function Game({ room }: { room: RoomSnapshot }) {
  const t = useT();
  const toast = useUi((s) => s.toast);
  const haptics = useUi((s) => s.settings.haptics);
  const round = room.round!;
  const rules = round.rules;
  const you = room.players.find((p) => p.id === room.youId)!;
  const opp = room.players.find((p) => p.id !== room.youId);
  const oppName = opp?.name ?? t('common.opponent');
  const locked = !!round.you;

  const [personal, setPersonal] = useState<number | null>(null);
  const [predicted, setPredicted] = useState<number | null>(null);
  const [explanation, setExplanation] = useState('');
  const [doubleDown, setDoubleDown] = useState(false);
  const order: Step[] = rules.requiresPrediction ? (rules.perspective === 'reverse' ? ['predict', 'self'] : ['self', 'predict']) : ['self'];
  const [step, setStep] = useState<Step>(order[0]!);
  const [busy, setBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  // Fresh state for every new round.
  useEffect(() => {
    setPersonal(null);
    setPredicted(null);
    setExplanation('');
    setDoubleDown(false);
    setStep(order[0]!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.id]);

  const needsExplanation = rules.explanation === 'required';
  const ready = personal !== null && (!rules.requiresPrediction || predicted !== null) && (!needsExplanation || explanation.trim().length >= 2);

  const choose = (s: Step, i: number) => {
    if (s === 'self') setPersonal(i);
    else setPredicted(i);
    if (haptics) haptic(6);
    // Auto-advance to the next unanswered step.
    const idx = order.indexOf(s);
    const next = order[idx + 1];
    if (next && (next === 'self' ? personal === null : predicted === null)) setTimeout(() => setStep(next), 180);
  };

  // Keyboard shortcuts: 1–4 to pick, Enter to lock.
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      const n = Number(e.key);
      if (n >= 1 && n <= 4) choose(step, n - 1);
      if (e.key === 'Enter' && ready) void lock();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const lock = async () => {
    if (!ready || busy) return;
    setBusy(true);
    const res = await emitAck('round:submit', {
      roundId: round.id,
      questionId: round.question.id,
      personalChoice: personal,
      predictedChoice: rules.requiresPrediction ? predicted : null,
      explanation: rules.explanation === 'off' ? '' : explanation,
      doubleDown: rules.doubleOrNothing && doubleDown,
    });
    setBusy(false);
    if (!res.ok) toast(res.error ?? 'Could not lock in', 'error');
    else {
      audio.play('lock');
      if (haptics) haptic([10, 40, 20]);
    }
  };

  const stepMeta = useMemo(() => {
    const m: Record<Step, { title: string; hint: string; accent: 'brand' | 'electric' }> = {
      self: {
        title: !rules.requiresPrediction ? t('game.matchPick') : rules.perspective === 'reverse' ? t('game.yourReal') : t('game.yourAnswer'),
        hint: t('game.yourAnswerHint'),
        accent: 'brand',
      },
      predict: {
        title: rules.perspective === 'reverse' ? t('game.asThem', { name: oppName }) : t('game.predict', { name: oppName }),
        hint: rules.perspective === 'reverse' ? t('game.asThemHint') : t('game.predictHint', { name: oppName }),
        accent: 'electric',
      },
    };
    return m;
  }, [rules, oppName, t]);

  const prompt = round.question.explanationPrompt ?? (rules.requiresPrediction ? t('game.explainDefaultPredict') : t('game.explainDefaultSelf'));
  const special = round.special ? specialById(round.special) : null;
  const oppStatus = !opp?.connected ? t('lobby.offline') : round.submitted[opp.id] ? `🔒 ${t('game.locked')}` : `🤔 ${t('game.thinking')}`;

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col">
      <div className="safe-top px-4 pb-2">
        <RoundHeader round={round} onLeave={() => setConfirmLeave(true)} />
        <div className="mt-2 flex gap-2">
          <PlayerChip player={you} you status={round.submitted[you.id] ? `🔒 ${t('game.locked')}` : `🤔 ${t('game.thinking')}`} />
          <PlayerChip player={opp} align="right" status={oppStatus} />
        </div>
      </div>

      {/* window for the 3D podiums */}
      <div className="min-h-[14vh] flex-1" />

      <div className="no-scrollbar max-h-[72vh] overflow-y-auto px-4 pb-2">
        {special && (
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mb-2 flex items-center gap-2 rounded-2xl border border-gold/40 bg-gold/10 px-3 py-2 text-sm">
            <Sparkles size={16} className="shrink-0 text-gold" />
            <span>
              <b className="text-gold">{special.name}.</b> <span className="text-muted">{special.rulesText}</span>
            </span>
          </motion.div>
        )}
        {round.paused && (
          <div className="mb-2 rounded-2xl bg-amber-500/15 px-3 py-2 text-sm font-semibold text-amber-200" role="status">
            {t('game.paused', { name: oppName })}
          </div>
        )}

        <Panel strong className="mb-3 p-4">
          <h2 className="font-display text-lg font-bold leading-snug sm:text-xl" aria-live="polite">
            {round.question.text}
          </h2>
        </Panel>

        <AnimatePresence mode="wait">
          {locked ? (
            <motion.div key="locked" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <Panel className="p-4 text-center">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-good/15 text-good">
                  <Lock size={22} />
                </div>
                <div className="font-display text-lg font-bold">{t('game.locked')} ✓</div>
                <div className="mt-1 text-sm text-muted">
                  {opp && round.submitted[opp.id] ? t('game.theyLocked', { name: oppName }) : t('game.waitingFor', { name: oppName })}
                </div>
                <div className="mt-3 flex flex-wrap justify-center gap-2 text-sm">
                  <span className="rounded-xl bg-brand/20 px-3 py-1.5">
                    <Eye size={14} className="mr-1 inline" />
                    {t('game.you')}: <b>{LETTERS[round.you!.personalChoice ?? 0]}</b>
                  </span>
                  {rules.requiresPrediction && round.you!.predictedChoice !== null && (
                    <span className="rounded-xl bg-electric/20 px-3 py-1.5">
                      {oppName}: <b>{LETTERS[round.you!.predictedChoice]}</b>
                    </span>
                  )}
                </div>
                <div className="mt-4 flex justify-center">
                  <EmojiBar />
                </div>
              </Panel>
            </motion.div>
          ) : (
            <motion.div key="answer" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {order.length > 1 && (
                <div className="mb-3 grid grid-cols-2 gap-2" role="tablist" aria-label="Answer steps">
                  {order.map((s, i) => {
                    const done = s === 'self' ? personal !== null : predicted !== null;
                    const active = step === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setStep(s)}
                        className={cx(
                          'flex min-h-12 items-center gap-2 rounded-2xl border px-3 text-left text-sm font-bold transition',
                          active ? 'border-transparent bg-white/15' : 'border-line bg-white/5 text-muted',
                        )}
                      >
                        <span
                          className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs', done ? 'bg-good text-[#06281a]' : 'bg-white/10')}
                        >
                          {done ? '✓' : i + 1}
                        </span>
                        <span className="truncate">{s === 'self' ? (rules.perspective === 'reverse' ? t('game.you') : t('game.yourAnswer')) : rules.perspective === 'reverse' ? t('game.asThem', { name: oppName }) : oppName}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mb-2">
                <div className={cx('font-bold', stepMeta[step].accent === 'brand' ? 'text-brand-soft' : 'text-electric')}>{stepMeta[step].title}</div>
                <div className="text-xs text-muted">{stepMeta[step].hint}</div>
              </div>
              <ChoiceList
                label={stepMeta[step].title}
                choices={round.question.choices}
                selected={step === 'self' ? personal : predicted}
                onSelect={(i) => choose(step, i)}
                accent={stepMeta[step].accent}
              />

              {rules.explanation !== 'off' && (
                <div className="mt-3">
                  <label htmlFor="why" className="mb-1 flex items-baseline justify-between text-sm font-semibold">
                    <span>
                      {prompt}{' '}
                      <span className="text-xs font-normal text-muted">({needsExplanation ? t('game.explainRequired') : t('game.explainOptional')})</span>
                    </span>
                    <span className="text-xs text-muted">
                      {explanation.length}/{EXPLANATION_MAX}
                    </span>
                  </label>
                  <textarea
                    id="why"
                    rows={2}
                    maxLength={EXPLANATION_MAX}
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    className="w-full resize-none rounded-2xl border border-line bg-white/5 px-3 py-2.5 text-[15px] outline-none placeholder:text-muted/50 focus:border-brand-soft"
                    placeholder={t('game.explain')}
                  />
                </div>
              )}

              {rules.doubleOrNothing && (
                <button
                  type="button"
                  aria-pressed={doubleDown}
                  onClick={() => setDoubleDown(!doubleDown)}
                  className={cx(
                    'mt-3 flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition',
                    doubleDown ? 'border-gold bg-gold/15' : 'border-line bg-white/5',
                  )}
                >
                  <Coins className={doubleDown ? 'text-gold' : 'text-muted'} size={22} />
                  <span className="flex-1">
                    <span className="block font-bold">{t('game.double')}</span>
                    <span className="block text-xs text-muted">{t('game.doubleHint')}</span>
                  </span>
                  <span className={cx('rounded-lg px-2 py-1 text-xs font-black', doubleDown ? 'bg-gold text-[#1b1203]' : 'bg-white/10 text-muted')}>
                    {doubleDown ? 'ON' : 'OFF'}
                  </span>
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Sheet open={confirmLeave} onClose={() => setConfirmLeave(false)} title="Leave the match?">
        <p className="mb-4 text-sm text-muted">The match ends for both of you and {oppName} will be told you left.</p>
        <div className="flex gap-2">
          <Button variant="danger" onClick={leaveRoom}>
            Leave match
          </Button>
          <Button variant="secondary" onClick={() => setConfirmLeave(false)}>
            Keep playing
          </Button>
        </div>
      </Sheet>

      {!locked && (
        <div className="safe-bottom px-4 pt-2">
          <Button full size="lg" loading={busy} disabled={!ready} onClick={lock} icon={<Lock size={18} />}>
            {t('game.lock')}
            {personal !== null && (
              <span className="ml-1 text-xs font-medium opacity-80">
                · {LETTERS[personal]}
                {rules.requiresPrediction && predicted !== null ? ` / ${LETTERS[predicted]}` : ''}
              </span>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
