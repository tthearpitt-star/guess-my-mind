import type { CategoryId } from '../../../../shared/types/index.ts';

/**
 * Compact authoring format. Each line is:
 *   "Question text | Choice A | Choice B | Choice C | Choice D"
 * optionally followed by " || custom explanation prompt".
 * IDs are derived from the category prefix, difficulty and position, so append new
 * questions at the END of a list to keep existing IDs stable.
 */
export interface CategoryPack {
  category: CategoryId;
  prefix: string;
  defaultPrompt?: string;
  easy: string[];
  medium: string[];
  hard: string[];
}

/** Trivia questions keep their answer key separate from the choices clients see. */
export interface TriviaItem {
  q: string;
  correct: string;
  wrong: [string, string, string];
  difficulty: 1 | 2 | 3;
}
