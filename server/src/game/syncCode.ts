import { createHash } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * Round synchronisation code. Both players receive the same code once every submission
 * for a round is locked, proving their answers belong to the same server round.
 * It is derived from data that never reveals the answers themselves.
 */
export function makeSyncCode(parts: {
  matchId: string;
  roundId: string;
  roundNumber: number;
  questionId: string;
  lockTimes: number[];
}): string {
  const hash = createHash('sha256')
    .update([parts.matchId, parts.roundId, parts.questionId, ...[...parts.lockTimes].sort((a, b) => a - b)].join('|'))
    .digest();
  let code = '';
  for (let i = 0; i < 6; i++) code += ALPHABET[hash[i]! % ALPHABET.length];
  return `R${parts.roundNumber}-${code}`;
}
