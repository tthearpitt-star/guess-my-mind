import { describe, expect, it } from 'vitest';
import { CATEGORY_IDS, GAME_MODES } from '../../shared/constants/index.ts';
import { loadQuestionBank, normalise } from '../../server/src/game/questions/index.ts';
import { pickQuestion } from '../../server/src/game/questionPicker.ts';
import { toPublicQuestion } from '../../server/src/game/Room.ts';
import { seededRandom } from './helpers.ts';

const bank = loadQuestionBank();

describe('question bank', () => {
  it('has at least 850 unique questions', () => {
    expect(bank.length).toBeGreaterThanOrEqual(850);
    expect(new Set(bank.map((q) => q.id)).size).toBe(bank.length);
    expect(new Set(bank.map((q) => normalise(q.text))).size).toBe(bank.length);
  });

  it('covers every category with every difficulty', () => {
    for (const c of CATEGORY_IDS) {
      for (const d of [1, 2, 3]) {
        expect(bank.some((q) => q.category === c && q.difficulty === d)).toBe(true);
      }
    }
  });

  it('gives every question exactly four distinct choices', () => {
    for (const q of bank) {
      expect(q.choices).toHaveLength(4);
      expect(new Set(q.choices).size).toBe(4);
    }
  });

  it('keeps trivia answer keys valid and out of the public question', () => {
    const trivia = bank.filter((q) => q.kind === 'trivia');
    expect(trivia.length).toBeGreaterThan(20);
    for (const q of trivia) {
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThanOrEqual(3);
      expect(JSON.stringify(toPublicQuestion(q))).not.toContain('answerIndex');
    }
  });

  it('only gives subjective questions no answer key', () => {
    expect(bank.filter((q) => q.kind !== 'trivia').every((q) => q.answerIndex === undefined)).toBe(true);
  });

  it('marks every “Me / You” question as a who-question', () => {
    for (const q of bank) {
      if (q.choices[0] === 'Me' && q.choices[1] === 'You') expect(q.kind).toBe('who');
    }
    expect(bank.filter((q) => q.category === 'whos').every((q) => q.kind === 'who')).toBe(true);
  });

  it('has the romance-heavy mix', () => {
    const count = (c: string) => bank.filter((q) => q.category === c).length;
    expect(count('romance')).toBeGreaterThanOrEqual(80);
    expect(count('spicy')).toBeGreaterThanOrEqual(75);
  });

  it('can fill a full match for every mode without repeats', () => {
    for (const mode of GAME_MODES) {
      const used = new Set<string>();
      const rand = seededRandom(3);
      for (let i = 0; i < 30; i++) {
        const q = pickQuestion({
          pool: bank,
          categories: mode.defaultCategories,
          difficulties: mode.difficulties,
          special: null,
          used,
          lastCategory: null,
          allowAdult: !!mode.adult,
          random: rand,
        });
        expect(used.has(q.id)).toBe(false);
        used.add(q.id);
      }
    }
  });

  it('routes special rounds to the right pools', () => {
    const rand = seededRandom(9);
    const base = { pool: bank, categories: ['everyday' as const], difficulties: [1, 2, 3] as (1 | 2 | 3)[], used: new Set<string>(), lastCategory: null, allowAdult: false, random: rand };
    expect(pickQuestion({ ...base, special: 'memory' }).category).toBe('memories');
    expect(['deep', 'romance']).toContain(pickQuestion({ ...base, special: 'heart_to_heart' }).category);
    for (let i = 0; i < 50; i++) expect(pickQuestion({ ...base, special: 'mystery' }).category).not.toBe('spicy');
    expect(pickQuestion({ ...base, special: 'impossible' }).difficulty).toBe(3);
    expect(['funny', 'random']).toContain(pickQuestion({ ...base, special: 'chaos' }).category);
    expect(pickQuestion({ ...base, special: 'mystery' }).category).not.toBe('everyday');
  });
});
