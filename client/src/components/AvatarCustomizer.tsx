import {
  ACCESSORIES,
  AVATAR_COLORS,
  EXPRESSIONS,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFITS,
  SKIN_TONES,
} from '@shared/constants/index.ts';
import type { AvatarConfig } from '@shared/types/index.ts';
import { Shuffle } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useT } from '../i18n';
import { audio } from '../services/audio';
import { Avatar2D } from './Avatar2D';
import { Button, cx } from './ui';

type Tab = 'hair' | 'outfit' | 'accessory' | 'color' | 'skin' | 'expression';

function Swatch({ color, active, onClick, label }: { color: string; active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={() => {
        audio.play('click');
        onClick();
      }}
      className={cx('h-11 w-11 rounded-full border-2 transition', active ? 'scale-110 border-white' : 'border-transparent')}
      style={{ background: color, boxShadow: active ? `0 0 16px ${color}` : undefined }}
    />
  );
}

function OptionButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => {
        audio.play('click');
        onClick();
      }}
      className={cx(
        'flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-xs font-semibold transition',
        active ? 'border-transparent bg-[linear-gradient(120deg,#9333ea,#2563eb)] text-white' : 'border-line bg-white/5 text-muted hover:text-fg',
      )}
    >
      {children}
    </button>
  );
}

export function AvatarCustomizer({ value, onChange }: { value: AvatarConfig; onChange: (a: AvatarConfig) => void }) {
  const t = useT();
  const [tab, setTab] = useState<Tab>('hair');
  const set = (patch: Partial<AvatarConfig>) => onChange({ ...value, ...patch });
  const tabs: { id: Tab; label: string }[] = [
    { id: 'hair', label: t('setup.hair') },
    { id: 'outfit', label: t('setup.outfit') },
    { id: 'accessory', label: t('setup.accessory') },
    { id: 'color', label: t('setup.color') },
    { id: 'skin', label: t('setup.skin') },
    { id: 'expression', label: t('setup.expression') },
  ];
  const randomise = () => {
    const r = (n: number) => Math.floor(Math.random() * n);
    onChange({
      hair: r(HAIR_STYLES.length),
      hairColor: r(HAIR_COLORS.length),
      outfit: r(OUTFITS.length),
      accessory: r(ACCESSORIES.length),
      color: AVATAR_COLORS[r(AVATAR_COLORS.length)]!,
      skin: r(SKIN_TONES.length),
      expression: r(EXPRESSIONS.length),
    });
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-center gap-4">
        <Avatar2D avatar={value} size={112} ring />
        <Button variant="secondary" size="sm" icon={<Shuffle size={16} />} onClick={randomise}>
          {t('setup.randomise')}
        </Button>
      </div>
      <div className="no-scrollbar -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1" role="tablist">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            onClick={() => setTab(x.id)}
            className={cx('h-10 shrink-0 rounded-xl px-3 text-sm font-semibold transition', tab === x.id ? 'bg-white/15 text-fg' : 'text-muted hover:text-fg')}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="min-h-[140px]">
        {tab === 'hair' && (
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-2">
              {HAIR_STYLES.map((h, i) => (
                <OptionButton key={h} active={value.hair === i} onClick={() => set({ hair: i })}>
                  <Avatar2D avatar={{ ...value, hair: i, accessory: 0 }} size={36} />
                  {h}
                </OptionButton>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {HAIR_COLORS.map((c, i) => (
                <Swatch key={c} color={c} label={`Hair colour ${i + 1}`} active={value.hairColor === i} onClick={() => set({ hairColor: i })} />
              ))}
            </div>
          </div>
        )}
        {tab === 'outfit' && (
          <div className="grid grid-cols-3 gap-2">
            {OUTFITS.map((o, i) => (
              <OptionButton key={o} active={value.outfit === i} onClick={() => set({ outfit: i })}>
                <Avatar2D avatar={{ ...value, outfit: i }} size={36} />
                {o}
              </OptionButton>
            ))}
          </div>
        )}
        {tab === 'accessory' && (
          <div className="grid grid-cols-4 gap-2">
            {ACCESSORIES.map((a, i) => (
              <OptionButton key={a} active={value.accessory === i} onClick={() => set({ accessory: i })}>
                <Avatar2D avatar={{ ...value, accessory: i }} size={36} />
                {a}
              </OptionButton>
            ))}
          </div>
        )}
        {tab === 'color' && (
          <div className="flex flex-wrap gap-3">
            {AVATAR_COLORS.map((c, i) => (
              <Swatch key={c} color={c} label={`Colour ${i + 1}`} active={value.color === c} onClick={() => set({ color: c })} />
            ))}
          </div>
        )}
        {tab === 'skin' && (
          <div className="flex flex-wrap gap-3">
            {SKIN_TONES.map((c, i) => (
              <Swatch key={c} color={c} label={`Skin tone ${i + 1}`} active={value.skin === i} onClick={() => set({ skin: i })} />
            ))}
          </div>
        )}
        {tab === 'expression' && (
          <div className="grid grid-cols-4 gap-2">
            {EXPRESSIONS.map((e, i) => (
              <OptionButton key={e} active={value.expression === i} onClick={() => set({ expression: i })}>
                <Avatar2D avatar={{ ...value, expression: i }} size={36} />
                {e}
              </OptionButton>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
