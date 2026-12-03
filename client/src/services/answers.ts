import type { PublicQuestion, RoomSnapshot } from '@shared/types/index.ts';

const nameOf = (room: RoomSnapshot, id: string | undefined) => room.players.find((p) => p.id === id)?.name ?? 'Partner';
const partnerId = (room: RoomSnapshot, id: string) => room.players.find((p) => p.id !== id)?.id;

/**
 * The text of an answer as it should be shown to everyone. For "who's more likely" questions,
 * "Me"/"You" become the actual person's name, so both cards are easy to compare.
 */
export function answerLabel(q: PublicQuestion, choice: number | null, answererId: string, room: RoomSnapshot): string {
  if (choice === null) return '—';
  if (q.kind === 'who' && choice <= 1) return nameOf(room, choice === 0 ? answererId : partnerId(room, answererId));
  return q.choices[choice] ?? '—';
}

/** Option labels for the viewer's own answer buttons. */
export function optionLabels(q: PublicQuestion, room: RoomSnapshot): string[] {
  if (q.kind !== 'who') return [...q.choices];
  const partner = nameOf(room, partnerId(room, room.youId));
  return [`Me 🙋`, `${partner} 👉`, q.choices[2], q.choices[3]];
}
