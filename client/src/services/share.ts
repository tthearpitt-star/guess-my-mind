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
  const players = Object.values(summary.stats);
  const label = (id: string, i: number) => (showNames ? summary.stats[id]?.name ?? `Player ${i + 1}` : id === meId ? 'Me' : 'My opponent');
  const lines = [
    `🧠 GUESS MY MIND — ${modeById(summary.mode).name}`,
    ...players.map((p, i) => `${label(p.playerId, i)}: ${p.score} pts · ${p.accuracy}% mind-reading accuracy`),
    summary.isDraw ? '🤝 It was a draw!' : `🏆 Winner: ${label(summary.winnerId!, players.findIndex((p) => p.playerId === summary.winnerId))}`,
  ];
  if (summary.unexpectedMatch) lines.push(`✨ Unexpected match: ${summary.unexpectedMatch.detail}`);
  lines.push('You think you know them? Prove it.');
  return lines.join('\n');
}
