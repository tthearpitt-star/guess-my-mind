import type {
  FinalSummary,
  GameModeId,
  Highlight,
  PlayerMatchStats,
  QuestionRecord,
  RevealPayload,
  RoundRules,
  SpecialRoundId,
} from '../../../shared/types/index.ts';

export interface CompletedRound {
  number: number;
  question: QuestionRecord;
  special: SpecialRoundId | null;
  rules: RoundRules;
  reveal: RevealPayload;
}

const FUNNY_CATEGORIES = new Set(['funny', 'random', 'awkward', 'darkfantasy', 'survival']);
const LAUGH = /(haha|hehe|lol|lmao|😂|🤣|💀|😭|xd\b)/i;

function choiceText(q: QuestionRecord, idx: number | null): string {
  return idx === null ? 'No answer' : q.choices[idx] ?? 'No answer';
}

export function buildSummary(args: {
  matchId: string;
  mode: GameModeId;
  players: { id: string; name: string; score: number }[];
  rounds: CompletedRound[];
  now: number;
}): FinalSummary {
  const { players, rounds } = args;
  const ids = players.map((p) => p.id);
  const stats: Record<string, PlayerMatchStats> = {};
  for (const p of players) {
    stats[p.id] = {
      playerId: p.id,
      name: p.name,
      score: p.score,
      correctPredictions: 0,
      predictionAttempts: 0,
      accuracy: 0,
      reasoningBonuses: 0,
      surpriseBonuses: 0,
      matches: 0,
      bestStreak: 0,
      timesReadCorrectly: 0,
    };
  }
  const streak: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));

  for (const r of rounds) {
    const { reveal } = r;
    ids.forEach((pid, i) => {
      const s = stats[pid]!;
      const target = ids[(i + 1) % ids.length]!;
      const ans = reveal.answers[pid];
      if (r.rules.requiresPrediction && ans && ans.predictedChoice !== null) {
        s.predictionAttempts++;
        if (reveal.correctPrediction[pid]) {
          s.correctPredictions++;
          stats[target]!.timesReadCorrectly++;
          streak[pid] = (streak[pid] ?? 0) + 1;
          s.bestStreak = Math.max(s.bestStreak, streak[pid]!);
        } else {
          streak[pid] = 0;
        }
      }
      if (reveal.matched) s.matches++;
    });
    for (const e of reveal.scoreEvents) {
      const s = stats[e.playerId];
      if (!s) continue;
      if (e.reason === 'REASONING_MATCH' || e.reason === 'MEMORY_BONUS') s.reasoningBonuses++;
      if (e.reason === 'SURPRISE') s.surpriseBonuses++;
    }
  }
  for (const s of Object.values(stats)) {
    s.accuracy = s.predictionAttempts ? Math.round((s.correctPredictions / s.predictionAttempts) * 100) : 0;
  }

  // Winner / draw.
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const isDraw = sorted.length < 2 || sorted[0]!.score === sorted[1]!.score;
  const winnerId = isDraw ? null : sorted[0]!.id;

  // Most / least predictable: who was read correctly the most.
  let mostPredictableId: string | null = null;
  let mostUnpredictableId: string | null = null;
  if (ids.length >= 2) {
    const byRead = [...ids].sort((a, b) => stats[b]!.timesReadCorrectly - stats[a]!.timesReadCorrectly);
    if (stats[byRead[0]!]!.timesReadCorrectly !== stats[byRead[byRead.length - 1]!]!.timesReadCorrectly) {
      mostPredictableId = byRead[0]!;
      mostUnpredictableId = byRead[byRead.length - 1]!;
    }
  }

  // Funniest answer: explanation with laughter, else a mispredicted answer in a silly category.
  let funniestAnswer: Highlight | null = null;
  let bestFunny = -1;
  for (const r of rounds) {
    ids.forEach((pid, i) => {
      const ans = r.reveal.answers[pid];
      if (!ans || ans.personalChoice === null) return;
      const predictor = ids[(i - 1 + ids.length) % ids.length]!;
      let score = 0;
      if (LAUGH.test(ans.explanation)) score += 5;
      if (FUNNY_CATEGORIES.has(r.question.category)) score += 3;
      if (!r.reveal.correctPrediction[predictor]) score += 2;
      score += Math.min(ans.explanation.length, 80) / 40;
      if (score > bestFunny) {
        bestFunny = score;
        funniestAnswer = {
          roundNumber: r.number,
          questionText: r.question.text,
          playerId: pid,
          detail: choiceText(r.question, ans.personalChoice) + (ans.explanation ? ` — “${ans.explanation}”` : ''),
        };
      }
    });
  }

  // Biggest surprise: both predictions wrong, harder questions first.
  let biggestSurprise: Highlight | null = null;
  let surpriseScore = -1;
  for (const r of rounds) {
    if (!r.rules.requiresPrediction) continue;
    const misses = ids.filter((pid) => !r.reveal.correctPrediction[pid] && r.reveal.answers[pid]?.predictedChoice !== null).length;
    if (misses === 0) continue;
    const score = misses * 10 + r.question.difficulty;
    if (score > surpriseScore) {
      surpriseScore = score;
      const victim = ids.find((pid, i) => !r.reveal.correctPrediction[ids[(i - 1 + ids.length) % ids.length]!]) ?? null;
      biggestSurprise = {
        roundNumber: r.number,
        questionText: r.question.text,
        playerId: victim,
        detail: victim ? `Picked “${choiceText(r.question, r.reveal.answers[victim]?.personalChoice ?? null)}”` : 'Nobody saw it coming',
      };
    }
  }

  // Unexpected match: same personal answer, but at least one predicted otherwise.
  let unexpectedMatch: Highlight | null = null;
  for (const r of rounds) {
    if (!r.reveal.matched) continue;
    const surprised = ids.some((pid) => !r.reveal.correctPrediction[pid]);
    const first = r.reveal.answers[ids[0]!];
    const hl: Highlight = {
      roundNumber: r.number,
      questionText: r.question.text,
      playerId: null,
      detail: `Both picked “${choiceText(r.question, first?.personalChoice ?? null)}”`,
    };
    if (surprised) {
      unexpectedMatch = hl;
      break;
    }
    unexpectedMatch ??= hl;
  }

  return {
    matchId: args.matchId,
    winnerId,
    isDraw,
    stats,
    mostPredictableId,
    mostUnpredictableId,
    funniestAnswer,
    biggestSurprise,
    unexpectedMatch,
    totalRounds: rounds.length,
    mode: args.mode,
    completedAt: args.now,
  };
}
