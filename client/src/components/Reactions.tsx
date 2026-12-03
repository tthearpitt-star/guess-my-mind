import { REACTION_EMOJIS } from '@shared/constants/index.ts';
import { useEffect, useState } from 'react';
import { emit } from '../services/socket';
import { useGame } from '../stores/gameStore';

/** Row of emoji reactions (server rate-limits these too). */
export function EmojiBar({ compact }: { compact?: boolean }) {
  const [cooldown, setCooldown] = useState(false);
  return (
    <div className="no-scrollbar flex gap-1.5 overflow-x-auto py-1" role="group" aria-label="Send a reaction">
      {(compact ? REACTION_EMOJIS.slice(0, 6) : REACTION_EMOJIS).map((e) => (
        <button
          key={e}
          type="button"
          disabled={cooldown}
          aria-label={`React ${e}`}
          onClick={() => {
            emit('room:reaction', { emoji: e });
            setCooldown(true);
            setTimeout(() => setCooldown(false), 700);
          }}
          className="glass flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl transition hover:scale-110 active:scale-90 disabled:opacity-50"
        >
          {e}
        </button>
      ))}
    </div>
  );
}

/** Floating emojis rising from the sender's side of the screen. */
export function ReactionLayer() {
  const reactions = useGame((s) => s.reactions);
  const room = useGame((s) => s.room);
  const [, force] = useState(0);
  useEffect(() => {
    if (!reactions.length) return;
    const id = setTimeout(() => force((n) => n + 1), 2600);
    return () => clearTimeout(id);
  }, [reactions]);
  const now = Date.now();
  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden" aria-hidden>
      {reactions
        .filter((r) => now - r.at < 2500)
        .map((r, i) => {
          const mine = r.from === room?.youId;
          return (
            <span
              key={r.id}
              className="reaction-pop absolute text-4xl"
              style={{ bottom: '28%', left: mine ? `${14 + (i % 3) * 6}%` : undefined, right: mine ? undefined : `${14 + (i % 3) * 6}%` }}
            >
              {r.emoji}
            </span>
          );
        })}
    </div>
  );
}
