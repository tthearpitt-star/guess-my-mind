import { modeById, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@shared/constants/index.ts';
import { ClipboardPaste } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, PageShell, Panel } from '../components/ui';
import { useT } from '../i18n';
import { joinRoom } from '../services/actions';
import { fetchRoomPreview, type RoomPreview } from '../services/api';
import { useGame } from '../stores/gameStore';
import { useUi } from '../stores/uiStore';

const clean = (s: string) =>
  s
    .toUpperCase()
    .split('')
    .filter((c) => ROOM_CODE_ALPHABET.includes(c))
    .join('')
    .slice(0, ROOM_CODE_LENGTH);

export default function JoinRoom() {
  const t = useT();
  const go = useUi((s) => s.go);
  const pending = useUi((s) => s.pendingJoinCode);
  const setPending = useUi((s) => s.setPendingJoin);
  const connected = useGame((s) => s.connection === 'connected');
  const [code, setCode] = useState(clean(pending ?? ''));
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [adultOk, setAdultOk] = useState(false);
  const autoTried = useRef(false);
  const needsAdult = !!preview?.spicy && !adultOk;

  useEffect(() => {
    setPreview(null);
    if (code.length !== ROOM_CODE_LENGTH) return;
    let alive = true;
    fetchRoomPreview(code).then((p) => alive && setPreview(p));
    return () => {
      alive = false;
    };
  }, [code]);

  const submit = async () => {
    if (code.length !== ROOM_CODE_LENGTH || needsAdult) return;
    setBusy(true);
    await joinRoom(code);
    setBusy(false);
  };

  // Invite links: join automatically once connected (18+ rooms wait for the age confirmation).
  useEffect(() => {
    if (pending && connected && preview?.exists && !preview.spicy && !autoTried.current && code.length === ROOM_CODE_LENGTH) {
      autoTried.current = true;
      void submit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, connected, preview]);

  return (
    <PageShell
      title={t('join.title')}
      onBack={() => {
        setPending(null);
        go('menu');
      }}
      footer={
        <Button full size="lg" loading={busy} disabled={code.length !== ROOM_CODE_LENGTH || needsAdult} onClick={submit}>
          {t('join.submit')}
        </Button>
      }
    >
      <p className="mb-5 text-muted">{t('join.subtitle')}</p>
      <Panel className="p-5">
        <label htmlFor="code" className="mb-2 block text-xs font-bold uppercase tracking-[0.16em] text-muted">
          {t('join.code')}
        </label>
        <div className="flex gap-2">
          <input
            id="code"
            value={code}
            onChange={(e) => setCode(clean(e.target.value))}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder="ABC234"
            className="h-16 min-w-0 flex-1 rounded-2xl border border-line bg-white/5 text-center font-mono text-3xl font-black tracking-[0.35em] outline-none placeholder:text-white/15 focus:border-brand-soft"
            aria-describedby="join-preview"
          />
          <button
            type="button"
            aria-label="Paste"
            onClick={async () => {
              try {
                setCode(clean(await navigator.clipboard.readText()));
              } catch {
                /* permission denied */
              }
            }}
            className="glass flex h-16 w-14 items-center justify-center rounded-2xl"
          >
            <ClipboardPaste size={20} />
          </button>
        </div>
        <p id="join-preview" className="mt-3 min-h-6 text-sm" aria-live="polite">
          {preview?.exists && preview.joinable && (
            <span className="text-good">{t('join.preview', { host: preview.hostName ?? '', mode: modeById(preview.mode ?? 'classic').name })}</span>
          )}
          {preview?.exists && !preview.joinable && <span className="text-amber-300">{t('join.full')}</span>}
          {preview && !preview.exists && <span className="text-muted">{t('join.notFound')}</span>}
        </p>
        {preview?.spicy && (
          <label className="mt-2 flex items-center gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 p-3 text-sm font-semibold">
            <input type="checkbox" checked={adultOk} onChange={(e) => setAdultOk(e.target.checked)} className="h-5 w-5 accent-rose-500" />
            <span>
              {t('adult.badge')} — {t('adult.joinConfirm')}
            </span>
          </label>
        )}
      </Panel>
    </PageShell>
  );
}
