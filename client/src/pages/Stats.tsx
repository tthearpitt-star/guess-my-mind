import { modeById } from '@shared/constants/index.ts';
import type { GameModeId } from '@shared/types/index.ts';
import { useEffect, useState } from 'react';
import { PageShell, Panel, SectionLabel } from '../components/ui';
import { useT } from '../i18n';
import { fetchServerHistory, type ServerMatch } from '../services/api';
import { storage } from '../services/storage';
import { useUi } from '../stores/uiStore';

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <Panel className="p-3 text-center">
      <div className="font-display text-2xl font-black tabular-nums">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </Panel>
  );
}

export default function Stats() {
  const t = useT();
  const go = useUi((s) => s.go);
  const [stats] = useState(storage.getStats);
  const [server, setServer] = useState<{ enabled: boolean; playerId?: string; matches: ServerMatch[] } | null>(null);
  useEffect(() => {
    fetchServerHistory().then(setServer);
  }, []);
  const overall = stats.totalAnswered ? Math.round((stats.totalMatches / stats.totalAnswered) * 100) : 0;

  return (
    <PageShell title={t('stats.title')} onBack={() => go('menu')}>
      <div className="mb-4 grid grid-cols-3 gap-2">
        <Stat label="Games" value={stats.gamesPlayed} />
        <Stat label="Overall sync" value={`${overall}%`} />
        <Stat label="Best sync" value={`${stats.bestCompatibility}%`} />
        <Stat label="Best streak" value={`🔥${stats.bestStreak}`} />
        <Stat label="Best score" value={stats.bestSyncScore} />
        <Stat label="Hearts received" value={`❤️${stats.heartsReceived}`} />
      </div>

      <SectionLabel>Recent games (this device)</SectionLabel>
      {stats.history.length === 0 ? (
        <Panel className="mb-4 p-4 text-sm text-muted">No games yet — go find out how in sync you are.</Panel>
      ) : (
        <div className="mb-4 space-y-2">
          {stats.history.map((h) => (
            <Panel key={h.matchId} className="flex items-center gap-3 p-3">
              <span className="rounded-lg bg-rose-500/20 px-2 py-1 font-display text-sm font-black text-rose-200">{h.compatibility}%</span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">
                  with {h.partner} · {h.verdict}
                </div>
                <div className="text-xs text-muted">
                  {modeById(h.mode as GameModeId).name} · {new Date(h.date).toLocaleDateString()}
                </div>
              </div>
              <div className="font-display font-black tabular-nums">{h.syncScore}</div>
            </Panel>
          ))}
        </div>
      )}

      {server?.enabled && server.matches.length > 0 && (
        <>
          <SectionLabel>Server history</SectionLabel>
          <div className="space-y-2">
            {server.matches.map((m) => (
              <Panel key={m.id} className="p-3 text-sm">
                <div className="font-semibold">
                  {Object.values(m.names).join(' + ')} · {m.compatibility}% {m.verdict}
                </div>
                <div className="text-xs text-muted">
                  {modeById(m.mode as GameModeId).name} · score {m.syncScore} · {new Date(m.completedAt).toLocaleString()}
                </div>
              </Panel>
            ))}
          </div>
        </>
      )}
    </PageShell>
  );
}
