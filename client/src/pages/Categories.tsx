import { CATEGORIES } from '@shared/constants/index.ts';
import { useEffect, useState } from 'react';
import { PageShell, Panel } from '../components/ui';
import { useT } from '../i18n';
import { fetchMeta, type CategoryInfo } from '../services/api';
import { useUi } from '../stores/uiStore';

export default function Categories() {
  const t = useT();
  const go = useUi((s) => s.go);
  const [info, setInfo] = useState<Record<string, CategoryInfo>>({});
  const [total, setTotal] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    fetchMeta()
      .then((m) => {
        setInfo(Object.fromEntries(m.categories.map((c) => [c.id, c])));
        setTotal(m.totalQuestions);
      })
      .catch(() => undefined);
  }, []);

  return (
    <PageShell title={t('menu.categories')} onBack={() => go('menu')} right={total ? <span className="text-sm text-muted">{total} questions</span> : null}>
      <div className="grid gap-2 sm:grid-cols-2">
        {CATEGORIES.map((c) => {
          const meta = info[c.id];
          const expanded = open === c.id;
          return (
            <Panel key={c.id} className="overflow-hidden">
              <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : c.id)} className="flex w-full items-center gap-3 p-3 text-left">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-2xl" style={{ background: `${c.color}26` }} aria-hidden>
                  {c.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{c.name}</span>
                  <span className="block truncate text-xs text-muted">{c.description}</span>
                </span>
                {meta && (
                  <span className="rounded-lg px-2 py-1 text-xs font-black" style={{ background: `${c.color}26`, color: c.color }}>
                    {meta.count}
                  </span>
                )}
              </button>
              {expanded && meta && (
                <div className="border-t border-line/60 px-3 pb-3 pt-2 text-sm">
                  <div className="mb-2 flex gap-2 text-xs text-muted">
                    <span>Easy {meta.byDifficulty[0]}</span>·<span>Medium {meta.byDifficulty[1]}</span>·<span>Hard {meta.byDifficulty[2]}</span>
                  </div>
                  {c.adult && <p className="text-xs text-red-200">🌶️ 18+ only — unlocked when the host confirms everyone in the room is an adult.</p>}
                  <ul className="space-y-1">
                    {meta.samples.map((s) => (
                      <li key={s} className="text-fg/90">
                        “{s}”
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Panel>
          );
        })}
      </div>
    </PageShell>
  );
}
