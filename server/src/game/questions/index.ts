import { createHash } from 'node:crypto';
import type { ChoiceIndex, Difficulty, QuestionRecord, SpecialRoundId } from '../../../../shared/types/index.ts';
import { everyday, family, food, friendship, funny } from './packs-a.ts';
import { future, personality, romance, school, travel } from './packs-b.ts';
import { animals, darkfantasy, entertainment, money, survival } from './packs-c.ts';
import { quiz, trivia } from './packs-d.ts';
import { awkward, memories, random } from './packs-e.ts';
import { adulting, deep, music, romanceExtra, spicy, whos } from './packs-f.ts';
import type { CategoryPack } from './types.ts';

// New romance questions are appended after the originals so existing IDs never shift.
const romanceAll: CategoryPack = {
  ...romance,
  easy: [...romance.easy, ...romanceExtra.easy],
  medium: [...romance.medium, ...romanceExtra.medium],
  hard: [...romance.hard, ...romanceExtra.hard],
};

export const PACKS: CategoryPack[] = [
  romanceAll, spicy, whos, deep, adulting, everyday, funny, food, family, friendship, future, school, personality,
  travel, entertainment, music, darkfantasy, survival, money, animals, quiz, random, awkward, memories,
];

const CHAOS_CATEGORIES = new Set(['funny', 'random']);
const HEART_CATEGORIES = new Set(['deep', 'romance']);

function specialTags(pack: CategoryPack, difficulty: Difficulty): SpecialRoundId[] {
  const tags: SpecialRoundId[] = [];
  if (difficulty === 3) tags.push('impossible');
  if (pack.category === 'memories') tags.push('memory');
  if (CHAOS_CATEGORIES.has(pack.category)) tags.push('chaos');
  if (HEART_CATEGORIES.has(pack.category)) tags.push('heart_to_heart');
  if (difficulty >= 2) tags.push('final_battle');
  return tags;
}

function parseLine(line: string, where: string): { text: string; choices: [string, string, string, string]; prompt?: string } {
  const [body, prompt] = line.split(' || ');
  const parts = (body ?? '').split(' | ').map((p) => p.trim());
  if (parts.length !== 5 || parts.some((p) => p.length === 0)) {
    throw new Error(`Malformed question at ${where}: expected "question | a | b | c | d", got ${parts.length} parts`);
  }
  const [text, a, b, c, d] = parts as [string, string, string, string, string];
  return { text, choices: [a, b, c, d], prompt: prompt?.trim() || undefined };
}

function buildPack(pack: CategoryPack): QuestionRecord[] {
  const out: QuestionRecord[] = [];
  const levels: [Difficulty, string, string[]][] = [
    [1, 'E', pack.easy],
    [2, 'M', pack.medium],
    [3, 'H', pack.hard],
  ];
  for (const [difficulty, letter, lines] of levels) {
    lines.forEach((line, i) => {
      const id = `${pack.prefix}-${letter}${String(i + 1).padStart(2, '0')}`;
      const parsed = parseLine(line, id);
      out.push({
        id,
        category: pack.category,
        difficulty,
        text: parsed.text,
        choices: parsed.choices,
        // "Who's more likely" questions compare the PERSON chosen, not the button pressed.
        kind: parsed.choices[0] === 'Me' && parsed.choices[1] === 'You' ? 'who' : 'choice',
        explanationPrompt: parsed.prompt ?? pack.defaultPrompt,
        tags: [pack.category, ['easy', 'medium', 'hard'][difficulty - 1]!],
        specialRounds: specialTags(pack, difficulty),
      });
    });
  }
  return out;
}

/** Deterministic placement of the correct trivia answer (0-3) from the question id. */
function answerSlot(id: string): ChoiceIndex {
  return (createHash('sha1').update(id).digest()[0]! % 4) as ChoiceIndex;
}

function buildTrivia(): QuestionRecord[] {
  return trivia.map((t, i) => {
    const id = `TRI-${String(i + 1).padStart(3, '0')}`;
    const slot = answerSlot(id);
    const choices = [...t.wrong] as string[];
    choices.splice(slot, 0, t.correct);
    return {
      id,
      category: 'quiz',
      difficulty: t.difficulty,
      text: t.q,
      choices: choices as [string, string, string, string],
      kind: 'trivia',
      explanationPrompt: 'How sure are you?',
      tags: ['quiz', 'trivia'],
      specialRounds: t.difficulty === 3 ? ['impossible'] : [],
      answerIndex: slot,
    } satisfies QuestionRecord;
  });
}

let cache: QuestionRecord[] | null = null;

/** The full active question set, validated once at startup. */
export function loadQuestionBank(): QuestionRecord[] {
  if (cache) return cache;
  const all = [...PACKS.flatMap(buildPack), ...buildTrivia()];
  const ids = new Set<string>();
  const texts = new Map<string, string>();
  for (const q of all) {
    if (ids.has(q.id)) throw new Error(`Duplicate question id ${q.id}`);
    ids.add(q.id);
    const norm = normalise(q.text);
    const prev = texts.get(norm);
    if (prev) throw new Error(`Duplicate question text in ${q.id} and ${prev}: ${q.text}`);
    texts.set(norm, q.id);
    if (new Set(q.choices.map(normalise)).size !== 4) throw new Error(`Duplicate choices in ${q.id}`);
  }
  cache = all;
  return all;
}

export function normalise(s: string): string {
  return s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function questionIndex(bank: QuestionRecord[]): Map<string, QuestionRecord> {
  return new Map(bank.map((q) => [q.id, q]));
}
