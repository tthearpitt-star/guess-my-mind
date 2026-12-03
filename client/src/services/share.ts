import { modeById } from '@shared/constants/index.ts';
import type { FinalSummary } from '@shared/types/index.ts';

export function inviteLink(code: string): string {
  return `${location.origin}/r/${code}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for older webviews.
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Use the native share sheet where available, otherwise copy to the clipboard. */
export async function shareOrCopy(data: { title: string; text: string; url?: string }): Promise<'shared' | 'copied' | 'failed'> {
  if (navigator.share) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'failed';
    }
  }
  return (await copyText([data.text, data.url].filter(Boolean).join('\n'))) ? 'copied' : 'failed';
}

export function resultSummaryText(summary: FinalSummary, meId: string, showNames: boolean): string {
  const ids = Object.keys(summary.names);
  const label = (id: string) => (showNames ? summary.names[id] ?? 'Player' : id === meId ? 'Me' : 'My partner');
  const { sync, verdict } = summary;
  const lines = [
    `💞 SOUL SYNC — ${modeById(summary.mode).name}`,
    `${ids.map(label).join(' + ')}: ${sync.compatibility}% in sync`,
    `${verdict.emoji} ${verdict.title} — ${verdict.line}`,
    `Sync score ${sync.score} · ${sync.matches}/${sync.answered} matches · best streak 🔥${sync.bestStreak}`,
  ];
  if (summary.sweetestMatch) lines.push(`✨ Sweetest match: ${summary.sweetestMatch.detail}`);
  lines.push('Answer apart. Match together. Two hearts, one answer?');
  return lines.join('\n');
}
