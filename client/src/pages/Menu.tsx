import { motion } from 'framer-motion';
import { Award, BookOpen, Gamepad2, LayoutGrid, LogIn, Pencil, Play, Plus, Settings } from 'lucide-react';
import { useState } from 'react';
import { Avatar2D } from '../components/Avatar2D';
import { LogoMark, Wordmark } from '../components/Logo';
import { Button, cx } from '../components/ui';
import { useT } from '../i18n';
import { needsProfile, quickPlay } from '../services/actions';
import { useUi } from '../stores/uiStore';

export default function Menu() {
  const t = useT();
  const go = useUi((s) => s.go);
  const profile = useUi((s) => s.profile);
  const setAfterSetup = useUi((s) => s.setAfterSetup);
  const [busy, setBusy] = useState(false);

  const secondary = [
    { label: t('menu.howTo'), icon: <BookOpen size={18} />, onClick: () => go('howto') },
    { label: t('menu.modes'), icon: <Gamepad2 size={18} />, onClick: () => go('modes') },
    { label: t('menu.categories'), icon: <LayoutGrid size={18} />, onClick: () => go('categories') },
    { label: t('menu.stats'), icon: <Award size={18} />, onClick: () => go('stats') },
    { label: t('menu.settings'), icon: <Settings size={18} />, onClick: () => go('settings') },
  ];

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-md flex-col px-5">
      <header className="safe-top flex items-center justify-between pt-2">
        <div className="flex items-center gap-2">
          <LogoMark size={36} animate={false} />
          <span className="font-display text-sm font-bold tracking-wide text-muted">v1</span>
        </div>
        {profile && (
          <button
            type="button"
            onClick={() => {
              setAfterSetup('menu');
              go('setup');
            }}
            className="glass flex items-center gap-2 rounded-2xl py-1.5 pl-1.5 pr-3 text-sm font-semibold"
            aria-label={t('menu.editProfile')}
          >
            <Avatar2D avatar={profile.avatar} size={32} />
            <span className="max-w-[9rem] truncate">{profile.name}</span>
            <Pencil size={14} className="text-muted" />
          </button>
        )}
      </header>

      {/* top area intentionally airy: the 3D arena shows through here */}
      <div className="flex min-h-[22vh] flex-1 items-end pb-4">
        <motion.div initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
          <Wordmark size="lg" />
          <p className="mt-3 max-w-xs text-[15px] leading-snug text-muted">{t('app.tagline')}</p>
        </motion.div>
      </div>

      <motion.nav
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="safe-bottom flex flex-col gap-2.5 pb-2"
        aria-label="Main menu"
      >
        <Button
          size="lg"
          full
          loading={busy}
          icon={<Play size={20} fill="currentColor" />}
          onClick={async () => {
            setBusy(true);
            await quickPlay();
            setBusy(false);
          }}
          className="h-16 text-lg"
        >
          <span className="flex flex-col items-start leading-tight">
            {t('menu.playNow')}
            <span className="text-xs font-medium opacity-80">{t('menu.playNowHint')}</span>
          </span>
        </Button>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="secondary" size="lg" icon={<Plus size={18} />} onClick={() => !needsProfile('create') && go('create')}>
            <span className="text-sm leading-tight">{t('menu.create')}</span>
          </Button>
          <Button variant="secondary" size="lg" icon={<LogIn size={18} />} onClick={() => !needsProfile('join') && go('join')}>
            <span className="text-sm leading-tight">{t('menu.join')}</span>
          </Button>
        </div>
        <div className="glass mt-1 grid grid-cols-5 gap-1 rounded-2xl p-1.5">
          {secondary.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={s.onClick}
              className={cx('flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold leading-tight text-muted transition hover:bg-white/10 hover:text-fg')}
            >
              {s.icon}
              <span className="text-center">{s.label}</span>
            </button>
          ))}
        </div>
      </motion.nav>
    </div>
  );
}
