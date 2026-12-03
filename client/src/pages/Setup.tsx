import { DEFAULT_AVATAR, NAME_MAX } from '@shared/constants/index.ts';
import type { AvatarConfig } from '@shared/types/index.ts';
import { profileSchema } from '@shared/validation/index.ts';
import { useState } from 'react';
import { AvatarCustomizer } from '../components/AvatarCustomizer';
import { Button, PageShell, Panel } from '../components/ui';
import { useT } from '../i18n';
import { createRoom, settingsForMode } from '../services/actions';
import { pushProfile } from '../services/socket';
import { useUi } from '../stores/uiStore';

export default function Setup() {
  const t = useT();
  const profile = useUi((s) => s.profile);
  const setProfile = useUi((s) => s.setProfile);
  const afterSetup = useUi((s) => s.afterSetup);
  const setAfterSetup = useUi((s) => s.setAfterSetup);
  const pendingJoin = useUi((s) => s.pendingJoinCode);
  const go = useUi((s) => s.go);
  const [name, setName] = useState(profile?.name ?? '');
  const [avatar, setAvatar] = useState<AvatarConfig>({ ...DEFAULT_AVATAR, ...(profile?.avatar ?? {}) });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const parsed = profileSchema.safeParse({ name, avatar });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check your name');
      return;
    }
    setBusy(true);
    setProfile(parsed.data);
    await pushProfile(parsed.data);
    const next = afterSetup;
    setAfterSetup(null);
    if (pendingJoin) go('join');
    else if (next === 'quick') {
      go('menu');
      await createRoom(settingsForMode('classic'));
    } else if (next === 'create') go('create');
    else if (next === 'join') go('join');
    else go('menu');
    setBusy(false);
  };

  return (
    <PageShell
      title={t('setup.title')}
      onBack={profile ? () => go('menu') : undefined}
      footer={
        <Button full size="lg" loading={busy} onClick={save} disabled={!name.trim()}>
          {t('setup.save')}
        </Button>
      }
    >
      <p className="mb-4 text-muted">{t('setup.subtitle')}</p>
      <Panel className="mb-4 p-4">
        <label htmlFor="name" className="mb-2 block text-xs font-bold uppercase tracking-[0.16em] text-muted">
          {t('setup.name')}
        </label>
        <input
          id="name"
          value={name}
          maxLength={NAME_MAX}
          autoComplete="nickname"
          placeholder={t('setup.namePlaceholder')}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => e.key === 'Enter' && save()}
          className="h-12 w-full rounded-xl border border-line bg-white/5 px-4 text-base font-semibold outline-none placeholder:text-muted/60 focus:border-brand-soft"
        />
        <div className="mt-1 flex justify-between text-xs text-muted">
          <span className="text-bad">{error}</span>
          <span>
            {name.length}/{NAME_MAX}
          </span>
        </div>
      </Panel>
      <Panel className="p-4">
        <AvatarCustomizer value={avatar} onChange={setAvatar} />
      </Panel>
    </PageShell>
  );
}
