import { EXPLANATION_MAX, specialById } from '@shared/constants/index.ts';
import type { RoomSnapshot } from '@shared/types/index.ts';
import { AnimatePresence, motion } from 'framer-motion';
import { Lock, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ChoiceList, LETTERS, PlayerChip, RoundHeader, SyncMeter } from '../components/game';
import { EmojiBar } from '../components/Reactions';
import { Button, Panel, Sheet } from '../components/ui';
import { useT } from '../i18n';
import { leaveRoom } from '../services/actions';
import { optionLabels } from '../services/answers';
import { audio, haptic } from '../services/audio';
import { emitAck } from '../services/socket';
import { useUi } from '../stores/uiStore';

export default function Game({ room }: { room: RoomSnapshot }) {
  const t = useT();
  const toast = useUi((s) => s.toast);
  const haptics = useUi((s) => s.settings.haptics);
  const round = room.round!;
  const rules = round.rules;
  const you = room.players.find((p) => p.id === room.youId)!;
  const partner = room.players.find((p) => p.id !== room.youId);
  const partnerName = partner?.name ?? t('common.partner');
  const locked = !!round.you;
  const labels = optionLabels(round.question, room);

  const [choice, setChoice] = useState<number | null>(null);
  const [explanation, setExplanation] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  // Fresh state for every new round.
  useEffect(() => {
    setChoice(null);
    setExplanation('');
  }, [round.id]);

  const needsReason = rules.explanation === 'required';
  const ready = choice !== null && (!needsReason || explanation.trim().length >= 2);

  const lock = async () => {
    if (!ready || busy) return;
    setBusy(true);
    const res = await emitAck('round:submit', {
      roundId: round.id,
      questionId: round.question.id,
      choice,
      explanation: rules.explanation === 'off' ? '' : explanation,
    });
    setBusy(false);
    if (!res.ok) toast(res.error ?? 'Could not lock in', 'error');
    else {
      audio.play('lock');
      if (haptics) haptic([10, 40, 20]);
    }
  };

  // Keyboard shortcuts: 1–4 to pick, Enter to lock.
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      const n = Number(e.key);
      if (n >= 1 && n <= 4) setChoice(n - 1);
      if (e.key === 'Enter' && ready) void lock();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const special = round.special ? specialById(round.special) : null;
  const status = (id: string, connected: boolean) =>
    !connected ? t('lobby.offline') : round.submitted[id] ? `🔒 ${t('game.locked')}` : `🤔 ${t('game.thinking')}`;
  const prompt = round.question.explanationPrompt ?? t('game.explainDefault');

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col">
      <div className="safe-top px-4 pb-2">
        <RoundHeader round={round} onLeave={() => setConfirmLeave(true)} />
        <div className="mt-2 flex items-stretch gap-2">
          <PlayerChip player={you} you status={status(you.id, you.connected)} />
          <SyncMeter sync={room.sync} compact />
          <PlayerChip player={partner} align="right" status={partner ? status(partner.id, partner.connected) : ''} />
        </div>
      </div>

      {/* window for the 3D podiums */}
      <div className="min-h-[12vh] flex-1" />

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
            {t('game.paused', { name: partnerName })}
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
                  {partner && round.submitted[partner.id] ? t('game.theyLocked', { name: partnerName }) : t('game.waitingFor', { name: partnerName })}
                </div>
                {round.you!.choice !== null && (
                  <div className="mt-3 inline-block rounded-xl bg-brand/20 px-3 py-1.5 text-sm">
                    {t('game.you')}: <b>{LETTERS[round.you!.choice]}</b> · {labels[round.you!.choice]}
                  </div>
                )}
                <div className="mt-4 flex justify-center">
                  <EmojiBar />
                </div>
              </Panel>
            </motion.div>
          ) : (
            <motion.div key="answer" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="mb-2">
                <div className="font-bold text-brand-soft">{round.question.kind === 'who' ? t('game.pickWho') : t('game.pick')}</div>
                <div className="text-xs text-muted">{t('game.pickHint')}</div>
              </div>
              <ChoiceList label={t('game.pick')} choices={labels} selected={choice} onSelect={setChoice} accent="brand" />

              {rules.explanation !== 'off' && (
                <div className="mt-3">
                  <label htmlFor="why" className="mb-1 flex items-baseline justify-between text-sm font-semibold">
                    <span>
                      {prompt}{' '}
                      <span className="text-xs font-normal text-muted">({needsReason ? t('game.explainRequired') : t('game.explainOptional')})</span>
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
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Sheet open={confirmLeave} onClose={() => setConfirmLeave(false)} title="Leave the match?">
        <p className="mb-4 text-sm text-muted">The match ends for both of you and {partnerName} will be told you left.</p>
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
            {choice !== null && <span className="ml-1 text-xs font-medium opacity-80">· {LETTERS[choice]}</span>}
          </Button>
        </div>
      )}
    </div>
  );
}
