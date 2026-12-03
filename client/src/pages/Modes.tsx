import { GAME_MODES } from '@shared/constants/index.ts';
import { Play } from 'lucide-react';
import { NamedIcon } from '../components/Icon';
import { Button, PageShell, Panel } from '../components/ui';
import { useT } from '../i18n';
import { needsProfile } from '../services/actions';
import { useUi } from '../stores/uiStore';

export default function Modes() {
  const t = useT();
  const go = useUi((s) => s.go);
  const setPreset = useUi((s) => s.setCreatePreset);
  return (
    <PageShell title={t('menu.modes')} onBack={() => go('menu')}>
      <div className="grid gap-3 sm:grid-cols-2">
        {GAME_MODES.map((m) => (
          <Panel key={m.id} className="flex flex-col p-4">
            <div className="mb-2 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl" style={{ background: `${m.accent}30`, color: m.accent }}>
                <NamedIcon name={m.icon} size={22} />
              </span>
              <div>
                <div className="font-display font-bold leading-tight">
                  {m.name}
                  {m.adult && <span className="ml-1.5 rounded bg-red-500/30 px-1 text-[10px] font-black text-red-200">18+</span>}
                </div>
                <div className="text-xs text-muted">{m.tagline}</div>
              </div>
            </div>
            <p className="text-sm text-muted">{m.description}</p>
            <ul className="mt-2 flex-1 space-y-1 text-xs">
              {m.rulesText.map((r) => (
                <li key={r} className="flex gap-1.5">
                  <span style={{ color: m.accent }}>●</span>
                  {r}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between text-xs text-muted">
              <span>
                {m.defaultRounds} rounds · {m.fixedTimer ?? m.rules.timerSeconds}s
              </span>
              <Button
                size="sm"
                icon={<Play size={14} />}
                onClick={() => {
                  setPreset(m.id);
                  if (!needsProfile('create')) go('create');
                }}
              >
                Play
              </Button>
            </div>
          </Panel>
        ))}
      </div>
    </PageShell>
  );
}
