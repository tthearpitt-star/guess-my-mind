import { ADULT_CATEGORIES, CATEGORY_IDS, specialCategories } from '../../../shared/constants/index.ts';
import type { CategoryId, Difficulty, QuestionRecord, SpecialRoundId } from '../../../shared/types/index.ts';

export interface PickOptions {
  pool: QuestionRecord[];
  categories: CategoryId[];
  difficulties: Difficulty[];
  special: SpecialRoundId | null;
  used: Set<string>;
  lastCategory: CategoryId | null;
  /** Whether the room confirmed everyone is 18+. Adult questions are NEVER picked otherwise. */
  allowAdult: boolean;
  random: () => number;
}

function categoriesFor(opts: PickOptions): CategoryId[] {
  const fromSpecial = specialCategories(opts.special);
  if (fromSpecial) return fromSpecial;
  if (opts.special === 'mystery') {
    const outside = CATEGORY_IDS.filter((c) => !opts.categories.includes(c) && c !== 'quiz');
    return outside.length ? outside : CATEGORY_IDS;
  }
  return opts.categories;
}

function difficultiesFor(opts: PickOptions): Difficulty[] {
  if (opts.special === 'impossible') return [3];
  if (opts.special === 'final_battle') {
    const hard = opts.difficulties.filter((d) => d >= 2);
    return hard.length ? hard : opts.difficulties;
  }
  return opts.difficulties;
}

/**
 * Pick a question for a round. Progressively relaxes constraints so a match never stalls:
 * unused + right difficulty → unused any difficulty → reuse allowed. The 18+ filter is never relaxed.
 */
export function pickQuestion(opts: PickOptions): QuestionRecord {
  const safePool = opts.allowAdult ? opts.pool : opts.pool.filter((q) => !ADULT_CATEGORIES.includes(q.category));
  const cats = new Set(categoriesFor(opts));
  const diffs = new Set(difficultiesFor(opts));
  const inCats = safePool.filter((q) => cats.has(q.category));
  const tiers: QuestionRecord[][] = [
    inCats.filter((q) => diffs.has(q.difficulty) && !opts.used.has(q.id)),
    inCats.filter((q) => !opts.used.has(q.id)),
    inCats,
    safePool.filter((q) => !opts.used.has(q.id)),
    safePool,
  ];
  const candidates = tiers.find((t) => t.length > 0) ?? safePool;
  const varied = candidates.filter((q) => q.category !== opts.lastCategory);
  const final = varied.length > 0 ? varied : candidates;
  return final[Math.floor(opts.random() * final.length)]!;
}
