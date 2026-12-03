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
  const accuracy = stats.predictionsTotal ? Math.round((stats.predictionsCorrect / stats.predictionsTotal) * 100) : 0;

  return (
    <PageShell title={t('stats.title')} onBack={() => go('menu')}>
      <div className="mb-4 grid grid-cols-3 gap-2">
        <Stat label="Games" value={stats.gamesPlayed} />
        <Stat label="Wins" value={stats.wins} />
        <Stat label="Draws" value={stats.draws} />
        <Stat label="Mind-reading" value={`${accuracy}%`} />
        <Stat label="Best streak" value={stats.bestStreak} />
        <Stat label="Reason bonuses" value={stats.reasoningBonuses} />
      </div>

      <SectionLabel>Recent matches (this device)</SectionLabel>
      {stats.history.length === 0 ? (
        <Panel className="mb-4 p-4 text-sm text-muted">No matches yet — go read some minds.</Panel>
      ) : (
        <div className="mb-4 space-y-2">
          {stats.history.map((h) => (
            <Panel key={h.matchId} className="flex items-center gap-3 p-3">
              <span
                className={`rounded-lg px-2 py-1 text-xs font-black uppercase ${h.result === 'win' ? 'bg-good/20 text-good' : h.result === 'draw' ? 'bg-white/10 text-muted' : 'bg-bad/20 text-bad'}`}
              >
                {h.result}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">vs {h.opponent}</div>
                <div className="text-xs text-muted">
                  {modeById(h.mode as GameModeId).name} · {new Date(h.date).toLocaleDateString()} · {h.accuracy}% accuracy
                </div>
              </div>
              <div className="font-display font-black tabular-nums">
                {h.myScore}–{h.theirScore}
              </div>
            </Panel>
          ))}
        </div>
      )}

      {server?.enabled && server.matches.length > 0 && (
        <>
          <SectionLabel>Server match history</SectionLabel>
          <div className="space-y-2">
            {server.matches.map((m) => {
              const ids = Object.keys(m.finalScores);
              return (
                <Panel key={m.id} className="p-3 text-sm">
                  <div className="font-semibold">{ids.map((id) => `${m.names[id] ?? 'Player'} ${m.finalScores[id]}`).join(' · ')}</div>
                  <div className="text-xs text-muted">
                    {modeById(m.mode as GameModeId).name} · {new Date(m.completedAt).toLocaleString()}
                  </div>
                </Panel>
              );
            })}
          </div>
        </>
      )}
    </PageShell>
  );
}
