import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, PageShell, Panel, SectionLabel, Segmented, Toggle } from '../components/ui';
import { LANGUAGES, useT } from '../i18n';
import { storage } from '../services/storage';
import { useUi, type AnimationLevel, type GraphicsQuality } from '../stores/uiStore';

export function SettingsForm() {
  const t = useT();
  const settings = useUi((s) => s.settings);
  const update = useUi((s) => s.updateSettings);
  const [confirm, setConfirm] = useState(false);

  return (
    <div className="space-y-4">
      <Panel className="divide-y divide-line/50 px-4">
        <Toggle label={t('settings.music')} hint="Relaxed electronic game-show loop" checked={settings.music} onChange={(music) => update({ music })} />
        <Toggle label={t('settings.sfx')} checked={settings.sfx} onChange={(sfx) => update({ sfx })} />
        <Toggle label={t('settings.haptics')} checked={settings.haptics} onChange={(haptics) => update({ haptics })} />
        <Toggle label={t('settings.darkMode')} checked={settings.darkMode} onChange={(darkMode) => update({ darkMode })} />
        <Toggle label={t('settings.reducedMotion')} checked={settings.reducedMotion} onChange={(reducedMotion) => update({ reducedMotion })} />
      </Panel>

      <Panel className="space-y-4 p-4">
        <div>
          <SectionLabel>{t('settings.graphics')}</SectionLabel>
          <Segmented<GraphicsQuality>
            label={t('settings.graphics')}
            value={settings.graphics}
            onChange={(graphics) => update({ graphics })}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'high', label: 'High 3D' },
              { value: 'low', label: 'Light 3D' },
              { value: '2d', label: '2D' },
            ]}
          />
        </div>
        <div>
          <SectionLabel>{t('settings.animation')}</SectionLabel>
          <Segmented<AnimationLevel>
            label={t('settings.animation')}
            value={settings.animation}
            onChange={(animation) => update({ animation })}
            options={[
              { value: 'full', label: 'Full' },
              { value: 'reduced', label: 'Reduced' },
              { value: 'minimal', label: 'Minimal' },
            ]}
          />
        </div>
        <div>
          <SectionLabel>{t('settings.language')}</SectionLabel>
          <Segmented
            label={t('settings.language')}
            value={settings.language}
            onChange={(language) => update({ language })}
            options={Object.entries(LANGUAGES).map(([value, l]) => ({ value, label: l.label }))}
          />
        </div>
      </Panel>

      <SectionLabel>{t('settings.privacy')}</SectionLabel>
      <Panel className="divide-y divide-line/50 px-4">
        <Toggle label={t('settings.shareNames')} checked={settings.shareNames} onChange={(shareNames) => update({ shareNames })} />
        <Toggle label={t('settings.keepHistory')} checked={settings.keepHistory} onChange={(keepHistory) => update({ keepHistory })} />
        <div className="py-3">
          <p className="mb-2 text-xs text-muted">
            We only store a display name, your avatar and an anonymous session id — no email, no password. Match records on the server are deleted automatically after the retention period.
          </p>
          {confirm ? (
            <div className="space-y-2">
              <p className="text-sm text-bad">{t('settings.clearConfirm')}</p>
              <div className="flex gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    storage.clearAll();
                    location.href = '/';
                  }}
                >
                  {t('settings.clear')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>
                  {t('common.cancel')}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="secondary" size="sm" icon={<Trash2 size={16} />} onClick={() => setConfirm(true)}>
              {t('settings.clear')}
            </Button>
          )}
        </div>
      </Panel>
    </div>
  );
}

export default function Settings() {
  const t = useT();
  const go = useUi((s) => s.go);
  return (
    <PageShell title={t('settings.title')} onBack={() => go('menu')}>
      <SettingsForm />
    </PageShell>
  );
}
