import { verdictFor } from '../../../shared/constants/index.ts';
import type {
  CategoryId,
  CategorySync,
  FinalSummary,
  GameModeId,
  Highlight,
  QuestionRecord,
  RevealPayload,
  RoundRules,
  SpecialRoundId,
  SyncState,
} from '../../../shared/types/index.ts';

export interface CompletedRound {
  number: number;
  question: QuestionRecord;
  special: SpecialRoundId | null;
  rules: RoundRules;
  reveal: RevealPayload;
}

const FUNNY_CATEGORIES = new Set<CategoryId>(['funny', 'random', 'awkward', 'adulting', 'darkfantasy', 'survival', 'spicy']);
const SWEET_CATEGORIES = new Set<CategoryId>(['romance', 'deep', 'memories', 'spicy']);
const LAUGH = /(haha|hehe|lol|lmao|😂|🤣|💀|😭|😏|xd\b)/i;

/** Human-readable answer, resolving "who" choices to the person's name. */
export function answerText(q: QuestionRecord, choice: number | null, answererId: string, names: Record<string, string>): string {
  if (choice === null) return 'No answer';
  if (q.kind === 'who' && choice <= 1) {
    const ids = Object.keys(names);
    const other = ids.find((id) => id !== answererId) ?? answererId;
    return names[choice === 0 ? answererId : other] ?? q.choices[choice]!;
  }
  return q.choices[choice] ?? 'No answer';
}

export function buildSummary(args: {
  matchId: string;
  mode: GameModeId;
  players: { id: string; name: string; hearts: number }[];
  sync: SyncState;
  rounds: CompletedRound[];
  now: number;
}): FinalSummary {
  const { players, rounds, sync } = args;
  const ids = players.map((p) => p.id);
  const names = Object.fromEntries(players.map((p) => [p.id, p.name]));
  const hearts = Object.fromEntries(players.map((p) => [p.id, p.hearts]));

  // Average lock-in speed per player (answered rounds only).
  const avgSpeedMs: Record<string, number | null> = {};
  for (const id of ids) {
    const times = rounds.map((r) => r.reveal.answers[id]).filter((a) => a && !a.timedOut && a.elapsedMs !== null).map((a) => a!.elapsedMs!);
    avgSpeedMs[id] = times.length ? Math.round(times.reduce((s, t) => s + t, 0) / times.length) : null;
  }
  const timed = ids.filter((id) => avgSpeedMs[id] !== null);
  const quickestId =
    timed.length === ids.length && ids.length > 1
      ? [...timed].sort((a, b) => avgSpeedMs[a]! - avgSpeedMs[b]!)[0]!
      : null;

  const heartCounts = ids.map((id) => hearts[id] ?? 0);
  const mostRomanticId =
    ids.length > 1 && Math.max(...heartCounts) > 0 && new Set(heartCounts).size > 1
      ? ids[heartCounts.indexOf(Math.max(...heartCounts))]!
      : null;

  // Category sync rates.
  const byCat = new Map<CategoryId, CategorySync>();
  for (const r of rounds) {
    const answered = ids.every((id) => r.reveal.answers[id]?.choice !== null && r.reveal.answers[id] !== undefined);
    if (!answered) continue;
    const c = byCat.get(r.question.category) ?? { category: r.question.category, matches: 0, rounds: 0 };
    c.rounds++;
    if (r.reveal.matched) c.matches++;
    byCat.set(r.question.category, c);
  }
  const cats = [...byCat.values()];
  const rate = (c: CategorySync) => c.matches / c.rounds;
  const ranked = cats.filter((c) => c.rounds >= 2).sort((a, b) => rate(b) - rate(a) || b.rounds - a.rounds);
  const bestCategory = ranked[0] ?? null;
  const worstCandidate = ranked[ranked.length - 1] ?? null;
  const worstCategory = worstCandidate && bestCategory && worstCandidate !== bestCategory && rate(worstCandidate) < rate(bestCategory) ? worstCandidate : null;

  const describe = (r: CompletedRound, id: string) =>
    answerText(r.question, r.reveal.answers[id]?.choice ?? null, id, names);

  // Sweetest match: a matched round in a romantic category, preferring one with a reason.
  let sweetestMatch: Highlight | null = null;
  let sweetScore = -1;
  for (const r of rounds) {
    if (!r.reveal.matched) continue;
    const reasons = ids.map((id) => r.reveal.answers[id]?.explanation ?? '').filter(Boolean);
    const score = (SWEET_CATEGORIES.has(r.question.category) ? 5 : 0) + reasons.length * 2 + r.question.difficulty;
    if (score > sweetScore) {
      sweetScore = score;
      sweetestMatch = {
        roundNumber: r.number,
        questionText: r.question.text,
        playerId: null,
        detail: `Both said “${describe(r, ids[0]!)}”` + (reasons[0] ? ` — “${reasons[0]}”` : ''),
      };
    }
  }

  // Biggest mismatch: a missed round, harder questions first.
  let biggestMismatch: Highlight | null = null;
  let missScore = -1;
  for (const r of rounds) {
    if (r.reveal.matched) continue;
    if (!ids.every((id) => (r.reveal.answers[id]?.choice ?? null) !== null)) continue;
    const score = r.question.difficulty * 2 + (FUNNY_CATEGORIES.has(r.question.category) ? 1 : 0);
    if (score > missScore) {
      missScore = score;
      biggestMismatch = {
        roundNumber: r.number,
        questionText: r.question.text,
        playerId: null,
        detail: ids.map((id) => `${names[id]}: “${describe(r, id)}”`).join(' vs '),
      };
    }
  }

  // Funniest answer: a reason with laughter, else any answer in a silly category.
  let funniestAnswer: Highlight | null = null;
  let bestFunny = -1;
  for (const r of rounds) {
    for (const id of ids) {
      const ans = r.reveal.answers[id];
      if (!ans || ans.choice === null) continue;
      let score = 0;
      if (LAUGH.test(ans.explanation)) score += 5;
      if (FUNNY_CATEGORIES.has(r.question.category)) score += 3;
      score += Math.min(ans.explanation.length, 80) / 40;
      if (score > bestFunny) {
        bestFunny = score;
        funniestAnswer = {
          roundNumber: r.number,
          questionText: r.question.text,
          playerId: id,
          detail: describe(r, id) + (ans.explanation ? ` — “${ans.explanation}”` : ''),
        };
      }
    }
  }

  return {
    matchId: args.matchId,
    mode: args.mode,
    totalRounds: rounds.length,
    sync,
    verdict: verdictFor(sync.compatibility, sync.answered),
    names,
    hearts,
    avgSpeedMs,
    mostRomanticId,
    quickestId,
    bestCategory,
    worstCategory,
    sweetestMatch,
    biggestMismatch,
    funniestAnswer,
    completedAt: args.now,
  };
}
