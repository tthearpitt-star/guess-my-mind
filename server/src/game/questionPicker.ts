import { CATEGORY_IDS } from '../../../shared/constants/index.ts';
import type { CategoryId, Difficulty, QuestionRecord, SpecialRoundId } from '../../../shared/types/index.ts';

export interface PickOptions {
  pool: QuestionRecord[];
  categories: CategoryId[];
  difficulties: Difficulty[];
  special: SpecialRoundId | null;
  used: Set<string>;
  lastCategory: CategoryId | null;
  random: () => number;
}

function categoriesFor(opts: PickOptions): CategoryId[] {
  switch (opts.special) {
    case 'memory':
      return ['memories'];
    case 'chaos':
      return ['funny', 'random'];
    case 'mystery': {
      const outside = CATEGORY_IDS.filter((c) => !opts.categories.includes(c) && c !== 'quiz');
      return outside.length ? outside : CATEGORY_IDS;
    }
    default:
      return opts.categories;
  }
}

function difficultiesFor(opts: PickOptions): Difficulty[] {
  if (opts.special === 'impossible') return [3];
  if (opts.special === 'final_battle') return opts.difficulties.filter((d) => d >= 2).length ? opts.difficulties.filter((d) => d >= 2) : opts.difficulties;
  return opts.difficulties;
}

/**
 * Pick a question for a round. Progressively relaxes constraints so a match never stalls:
 * unused + right difficulty → unused any difficulty → reuse allowed.
 */
export function pickQuestion(opts: PickOptions): QuestionRecord {
  const cats = new Set(categoriesFor(opts));
  const diffs = new Set(difficultiesFor(opts));
  const inCats = opts.pool.filter((q) => cats.has(q.category));
  const tiers: QuestionRecord[][] = [
    inCats.filter((q) => diffs.has(q.difficulty) && !opts.used.has(q.id)),
    inCats.filter((q) => !opts.used.has(q.id)),
    inCats,
    opts.pool.filter((q) => !opts.used.has(q.id)),
    opts.pool,
  ];
  const candidates = tiers.find((t) => t.length > 0) ?? opts.pool;
  const varied = candidates.filter((q) => q.category !== opts.lastCategory);
  const final = varied.length > 0 ? varied : candidates;
  return final[Math.floor(opts.random() * final.length)]!;
}
