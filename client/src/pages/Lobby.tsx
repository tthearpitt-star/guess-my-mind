import { categoryById, modeById } from '@shared/constants/index.ts';
import type { RoomSnapshot } from '@shared/types/index.ts';
import { motion } from 'framer-motion';
import { Check, Copy, Crown, LogOut, Pencil, Share2 } from 'lucide-react';
import { useState } from 'react';
import { Avatar2D } from '../components/Avatar2D';
import { NamedIcon } from '../components/Icon';
import { EmojiBar } from '../components/Reactions';
import { Button, Chip, cx, IconButton, Panel, StatusDot } from '../components/ui';
import { useT } from '../i18n';
import { leaveRoom } from '../services/actions';
import { audio } from '../services/audio';
import { copyText, inviteLink, shareOrCopy } from '../services/share';
import { emitAck } from '../services/socket';
import { useUi } from '../stores/uiStore';

export default function Lobby({ room }: { room: RoomSnapshot }) {
  const t = useT();
  const toast = useUi((s) => s.toast);
  const setEditing = useUi((s) => s.setEditingRoomSettings);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const you = room.players.find((p) => p.id === room.youId)!;
  const isHost = room.hostId === room.youId;
  const mode = modeById(room.settings.mode);
  const full = room.players.length === 2;
  const allReady = full && room.players.every((p) => p.ready && p.connected);

  const copy = async () => {
    if (await copyText(room.code)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };
  const invite = async () => {
    const res = await shareOrCopy({
      title: 'Soul Sync',
      text: `${you.name} wants to see how in sync you are 💞 Play SOUL SYNC — room code: ${room.code}`,
      url: inviteLink(room.code),
    });
    if (res === 'copied') toast('Invite link copied', 'success');
  };
  const toggleReady = async () => {
    const res = await emitAck('room:ready', { ready: !you.ready });
    if (!res.ok) toast(res.error ?? 'Could not update', 'error');
    else if (!you.ready) audio.play('lock');
  };
  const start = async () => {
    setBusy(true);
    const res = await emitAck('game:start', {});
    setBusy(false);
    if (!res.ok) toast(res.error ?? 'Could not start', 'error');
  };

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-xl flex-col">
      <header className="safe-top flex items-center justify-between px-4 pb-2">
        <h1 className="font-display text-lg font-bold">{t('lobby.title')}</h1>
        <IconButton label={t('lobby.leave')} onClick={leaveRoom}>
          <LogOut size={18} />
        </IconButton>
      </header>
      {/* leave space for the 3D podiums */}
      <div className="min-h-[24vh] flex-1" />
      <div className="no-scrollbar max-h-[70vh] overflow-y-auto px-4">
        <Panel strong className="mb-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-muted">{t('lobby.code')}</div>
              <button type="button" data-testid="room-code" onClick={copy} className="font-mono text-4xl font-black tracking-[0.25em] text-fg" aria-label={`${t('lobby.code')} ${room.code.split('').join(' ')}`}>
                {room.code}
              </button>
            </div>
            <div className="flex flex-col gap-2">
              <Button size="sm" variant="secondary" icon={copied ? <Check size={16} /> : <Copy size={16} />} onClick={copy}>
                {copied ? t('lobby.copied') : t('lobby.copy')}
              </Button>
              <Button size="sm" variant="secondary" icon={<Share2 size={16} />} onClick={invite}>
                {t('lobby.invite')}
              </Button>
            </div>
          </div>
        </Panel>

        <div className="mb-3 grid grid-cols-2 gap-2">
          {[0, 1].map((i) => {
            const p = room.players[i];
            if (!p)
              return (
                <Panel key={i} className="flex flex-col items-center justify-center gap-2 p-4 text-center">
                  <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 2 }} className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-brand-soft text-2xl text-brand-soft">
                    ?
                  </motion.div>
                  <div className="text-sm font-semibold">{t('lobby.waiting')}</div>
                  <div className="text-xs text-muted">{t('lobby.waitingHint')}</div>
                </Panel>
              );
            return (
              <Panel key={p.id} className={cx('flex flex-col items-center gap-1.5 p-4 text-center', p.ready && 'neon-ring')}>
                <Avatar2D avatar={p.avatar} size={60} ring reaction={p.ready ? 'celebrating' : 'idle'} />
                <div className="flex max-w-full items-center gap-1 font-bold">
                  <span className="truncate">{p.name}</span>
                  {p.isHost && <Crown size={14} className="shrink-0 text-gold" aria-label={t('lobby.host')} />}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted">
                  <StatusDot online={p.connected} /> {p.connected ? t('lobby.online') : t('lobby.offline')}
                </div>
                <Chip color={p.ready ? '#34d399' : undefined}>{p.ready ? `✓ ${t('lobby.ready')}` : t('lobby.notReady')}</Chip>
              </Panel>
            );
          })}
        </div>

        <Panel className="mb-3 p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl" style={{ background: `${mode.accent}33`, color: mode.accent }}>
              <NamedIcon name={mode.icon} size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-bold">{mode.name}</div>
              <div className="text-xs text-muted">
                {room.settings.rounds} rounds · {mode.fixedTimer ?? room.settings.timerSeconds ? `${mode.fixedTimer ?? room.settings.timerSeconds}s timer` : 'untimed'} ·{' '}
                {room.settings.specialRounds ? 'special rounds on' : 'no special rounds'}
              </div>
            </div>
            {isHost && (
              <IconButton label={t('lobby.edit')} onClick={() => setEditing(true)}>
                <Pencil size={16} />
              </IconButton>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {room.settings.spicy && <Chip color="#ef4444">{t('adult.badge')}</Chip>}
            {room.settings.categories.filter((c) => room.settings.spicy || !categoryById(c).adult).slice(0, 8).map((c) => {
              const meta = categoryById(c);
              return (
                <Chip key={c} color={meta.color}>
                  {meta.emoji} {meta.name}
                </Chip>
              );
            })}
            {room.settings.categories.length > 8 && <Chip>+{room.settings.categories.length - 8}</Chip>}
          </div>
        </Panel>

        {full && <EmojiBar compact />}
      </div>

      <div className="safe-bottom flex flex-col gap-2 px-4 pt-3">
        <Button full size="lg" variant={you.ready ? 'secondary' : 'primary'} onClick={toggleReady} icon={you.ready ? <Check size={18} /> : undefined}>
          {you.ready ? `${t('lobby.ready')} ✓` : t('lobby.ready')}
        </Button>
        {isHost ? (
          <Button full size="lg" variant="gold" disabled={!allReady} loading={busy} onClick={start}>
            {allReady ? t('lobby.start') : t('lobby.needReady')}
          </Button>
        ) : (
          <p className="py-2 text-center text-sm text-muted">{t('lobby.waitHost')}</p>
        )}
      </div>
    </div>
  );
}
