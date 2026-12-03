import { CATEGORIES, CATEGORY_IDS, GAME_MODES, modeById, TIMER_OPTIONS } from '@shared/constants/index.ts';
import type { CategoryId, ExplanationMode, GameModeId, RoomSettings } from '@shared/types/index.ts';
import { useState } from 'react';
import { NamedIcon } from '../components/Icon';
import { Button, cx, PageShell, Panel, SectionLabel, Segmented, Sheet, Toggle } from '../components/ui';
import { useT } from '../i18n';
import { createRoom, settingsForMode } from '../services/actions';
import { emitAck } from '../services/socket';
import { useGame } from '../stores/gameStore';
import { useUi } from '../stores/uiStore';

export default function CreateRoom({ editing }: { editing?: boolean }) {
  const t = useT();
  const go = useUi((s) => s.go);
  const preset = useUi((s) => s.createPreset);
  const setPreset = useUi((s) => s.setCreatePreset);
  const setEditing = useUi((s) => s.setEditingRoomSettings);
  const toast = useUi((s) => s.toast);
  const room = useGame((s) => s.room);
  const presetIsAdult = !!preset && !!modeById(preset).adult;
  const [settings, setSettings] = useState<RoomSettings>(() =>
    editing && room ? room.settings : settingsForMode(presetIsAdult ? 'romance' : (preset ?? 'classic')),
  );
  const [busy, setBusy] = useState(false);
  /** Pending action waiting for the 18+ confirmation. */
  const [adultAsk, setAdultAsk] = useState<null | { mode?: GameModeId; category?: CategoryId }>(() =>
    !editing && presetIsAdult ? { mode: preset! } : null,
  );
  const mode = modeById(settings.mode);

  const pickMode = (id: GameModeId) => {
    if (modeById(id).adult && !settings.spicy) {
      setAdultAsk({ mode: id });
      return;
    }
    setSettings(settingsForMode(id, settings));
  };
  const confirmAdult = () => {
    const base = { ...settings, spicy: true };
    if (adultAsk?.mode) setSettings(settingsForMode(adultAsk.mode, base));
    else if (adultAsk?.category) setSettings({ ...base, categories: Array.from(new Set([...base.categories, adultAsk.category])) });
    else setSettings({ ...base, categories: Array.from(new Set<CategoryId>([...base.categories, 'spicy'])) });
    setAdultAsk(null);
  };
  const setSpicy = (on: boolean) => {
    if (on) {
      setAdultAsk({});
      return;
    }
    const categories = settings.categories.filter((c) => !CATEGORIES.find((x) => x.id === c)?.adult);
    const next = { ...settings, spicy: false, categories: categories.length ? categories : ['romance' as CategoryId] };
    setSettings(mode.adult ? settingsForMode('romance', next) : next);
  };
  const toggleCategory = (id: CategoryId) => {
    if (CATEGORIES.find((c) => c.id === id)?.adult && !settings.spicy) {
      setAdultAsk({ category: id });
      return;
    }
    const has = settings.categories.includes(id);
    const next = has ? settings.categories.filter((c) => c !== id) : [...settings.categories, id];
    setSettings({ ...settings, categories: next });
  };
  const back = () => {
    setPreset(null);
    if (editing) setEditing(false);
    else go('menu');
  };
  const submit = async () => {
    if (settings.categories.length === 0) {
      toast('Pick at least one category', 'warning');
      return;
    }
    if (mode.adult && !settings.spicy) {
      setAdultAsk({ mode: mode.id });
      return;
    }
    setBusy(true);
    if (editing) {
      const res = await emitAck('room:settings', { settings });
      if (!res.ok) toast(res.error ?? 'Could not save', 'error');
      else setEditing(false);
    } else {
      await createRoom(settings);
      setPreset(null);
    }
    setBusy(false);
  };

  const roundOptions = Array.from(new Set([...mode.roundOptions, settings.rounds])).sort((a, b) => a - b);

  return (
    <PageShell
      title={editing ? t('create.editTitle') : t('create.title')}
      onBack={back}
      footer={
        <Button full size="lg" loading={busy} onClick={submit}>
          {editing ? t('create.save') : t('create.submit')}
        </Button>
      }
    >
      <SectionLabel>{t('create.mode')}</SectionLabel>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {GAME_MODES.map((m) => {
          const active = m.id === settings.mode;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={active}
              onClick={() => pickMode(m.id)}
              className={cx('glass flex flex-col items-start gap-1 rounded-2xl p-3 text-left transition', active ? 'neon-ring' : 'opacity-80 hover:opacity-100')}
              style={active ? { background: `linear-gradient(140deg, ${m.accent}40, transparent)` } : undefined}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl" style={{ background: `${m.accent}33`, color: m.accent }}>
                <NamedIcon name={m.icon} size={18} />
              </span>
              <span className="text-sm font-bold leading-tight">
                {m.name}
                {m.adult && <span className="ml-1 rounded bg-red-500/30 px-1 text-[10px] font-black text-red-200">18+</span>}
              </span>
              <span className="text-xs leading-snug text-muted">{m.tagline}</span>
            </button>
          );
        })}
      </div>

      <Panel className="mb-4 space-y-5 p-4">
        <p className="text-sm text-muted">{mode.description}</p>
        <div>
          <SectionLabel>{t('create.rounds')}</SectionLabel>
          <Segmented label={t('create.rounds')} value={settings.rounds} options={roundOptions.map((n) => ({ value: n, label: n }))} onChange={(rounds) => setSettings({ ...settings, rounds })} />
        </div>
        <div>
          <SectionLabel>
            {t('create.timer')} {mode.fixedTimer ? `· ${t('create.fixed')}` : ''}
          </SectionLabel>
          <Segmented
            label={t('create.timer')}
            disabled={!!mode.fixedTimer}
            value={mode.fixedTimer ?? settings.timerSeconds}
            options={(mode.fixedTimer ? [mode.fixedTimer] : [...TIMER_OPTIONS]).map((s: number) => ({ value: s, label: s === 0 ? t('create.untimed') : `${s}s` }))}
            onChange={(timerSeconds) => setSettings({ ...settings, timerSeconds })}
          />
        </div>
        <div>
          <SectionLabel>
            {t('create.explanations')} {mode.fixedExplanation ? `· ${t('create.fixed')}` : ''}
          </SectionLabel>
          <Segmented<ExplanationMode>
            label={t('create.explanations')}
            disabled={!!mode.fixedExplanation}
            value={mode.fixedExplanation ?? settings.explanation}
            options={[
              { value: 'off', label: t('common.off') },
              { value: 'optional', label: t('game.explainOptional') },
              { value: 'required', label: t('game.explainRequired') },
            ]}
            onChange={(explanation) => setSettings({ ...settings, explanation })}
          />
        </div>
        <Toggle label={`🌶️ ${t('create.spicy')}`} hint={t('create.spicyHint')} checked={settings.spicy} onChange={setSpicy} />
        <Toggle
          label={t('create.special')}
          hint={t('create.specialHint')}
          checked={settings.specialRounds}
          onChange={(specialRounds) => setSettings({ ...settings, specialRounds })}
          disabled={mode.specialRounds.length === 0}
        />
      </Panel>

      <div className="mb-2 flex items-center justify-between">
        <SectionLabel>
          {t('create.categories')} · {settings.categories.length}
        </SectionLabel>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => setSettings({ ...settings, categories: [...mode.defaultCategories] })}>
            {t('create.modeDefaults')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSettings({ ...settings, categories: CATEGORY_IDS.filter((c) => settings.spicy || !CATEGORIES.find((x) => x.id === c)?.adult) })}
          >
            {t('create.all')}
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => {
          const active = settings.categories.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={active}
              onClick={() => toggleCategory(c.id)}
              className={cx('min-h-11 rounded-full border px-3.5 text-sm font-semibold transition', active ? 'text-white' : 'border-line bg-white/5 text-muted')}
              style={active ? { borderColor: c.color, background: `${c.color}2e`, boxShadow: `0 0 14px -4px ${c.color}` } : undefined}
            >
              <span aria-hidden>{c.emoji}</span> {c.name}
              {c.adult && !settings.spicy && <span aria-label="locked"> 🔒</span>}
            </button>
          );
        })}
      </div>

      <Sheet open={!!adultAsk} onClose={() => setAdultAsk(null)} title={t('adult.title')}>
        <p className="mb-4 text-sm text-muted">{t('adult.body')}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="danger" onClick={confirmAdult}>
            🌶️ {t('adult.confirm')}
          </Button>
          <Button variant="secondary" onClick={() => setAdultAsk(null)}>
            {t('adult.cancel')}
          </Button>
        </div>
      </Sheet>
    </PageShell>
  );
}
