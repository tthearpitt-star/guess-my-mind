import { MAX_PLAYERS, REVEAL_COUNTDOWN_MS } from '../../../shared/constants/index.ts';
import { modeById, planSpecialRounds, resolveRules } from '../../../shared/constants/modes.ts';
import type {
  ChoiceIndex,
  FinalSummary,
  OwnSubmission,
  PublicPlayer,
  PublicQuestion,
  PublicRound,
  QuestionRecord,
  RevealPayload,
  RevealedAnswer,
  RoomSettings,
  RoomSnapshot,
  RoomStatus,
  RoundPhase,
  RoundRules,
  ScoreEventPublic,
  SpecialRoundId,
} from '../../../shared/types/index.ts';
import type { Clock, Persistence, PlayerProfile, Result } from '../types/index.ts';
import { commentaryFor } from './commentary.ts';
import { pickQuestion } from './questionPicker.ts';
import { applyEvents, reasoningBonusFor, scoreRound, type ScoringSubmission } from './scoring.ts';
import { buildSummary, type CompletedRound } from './summary.ts';
import { makeSyncCode } from './syncCode.ts';

export interface RoomDeps {
  clock: Clock;
  random: () => number;
  newId: () => string;
  questions: QuestionRecord[];
  persistence: Persistence;
  /** Called whenever any player's view of the room may have changed. */
  onChange: (room: Room) => void;
  onNotice?: (room: Room, notice: { kind: 'info' | 'warning' | 'success'; message: string }) => void;
}

interface PlayerState extends PlayerProfile {
  connected: boolean;
  ready: boolean;
  score: number;
  wantsRematch: boolean;
}

interface Submission extends ScoringSubmission {
  submittedAt: number;
  timedOut: boolean;
}

interface RoundState {
  id: string;
  number: number;
  question: QuestionRecord;
  special: SpecialRoundId | null;
  rules: RoundRules;
  phase: RoundPhase;
  startedAt: number;
  deadline: number | null;
  pausedAt: number | null;
  pausedRemaining: number | null;
  pausedTotal: number;
  submissions: Map<string, Submission>;
  revealAt: number | null;
  syncCode: string | null;
  reveal: RevealPayload | null;
  nextReady: Set<string>;
  timer: unknown;
}

const RESUME_GRACE_MS = 10_000;

export class Room {
  readonly id: string;
  readonly code: string;
  hostId: string;
  status: RoomStatus = 'lobby';
  settings: RoomSettings;
  players: PlayerState[] = [];
  matchId: string | null = null;
  round: RoundState | null = null;
  summary: FinalSummary | null = null;
  createdAt: number;
  lastActivity: number;
  finishedAt: number | null = null;

  private completed: CompletedRound[] = [];
  private specialPlan: (SpecialRoundId | null)[] = [];
  private usedQuestions = new Set<string>();
  private scoreKeys = new Set<string>();
  private readonly deps: RoomDeps;

  constructor(code: string, host: PlayerProfile, settings: RoomSettings, deps: RoomDeps) {
    this.deps = deps;
    this.id = deps.newId();
    this.code = code;
    this.hostId = host.id;
    this.settings = settings;
    this.createdAt = deps.clock.now();
    this.lastActivity = this.createdAt;
    this.players.push(this.makePlayer(host));
    deps.persistence.upsertUser(host);
    deps.persistence.roomOpened({ id: this.id, code, hostId: host.id, settings });
    deps.persistence.roomPlayer(this.id, host.id, false, true);
  }

  // ───────────────────────────── membership ─────────────────────────────

  private makePlayer(p: PlayerProfile): PlayerState {
    return { ...p, connected: true, ready: false, score: 0, wantsRematch: false };
  }

  hasPlayer(id: string): boolean {
    return this.players.some((p) => p.id === id);
  }

  player(id: string): PlayerState | undefined {
    return this.players.find((p) => p.id === id);
  }

  opponentOf(id: string): PlayerState | undefined {
    return this.players.find((p) => p.id !== id);
  }

  addPlayer(profile: PlayerProfile): Result {
    if (this.hasPlayer(profile.id)) return { ok: true };
    if (this.status !== 'lobby') return { ok: false, error: 'That match has already started.' };
    if (this.players.length >= MAX_PLAYERS) return { ok: false, error: 'That room is full.' };
    this.players.push(this.makePlayer(profile));
    this.touch();
    this.deps.persistence.upsertUser(profile);
    this.deps.persistence.roomPlayer(this.id, profile.id, false, true);
    this.notice({ kind: 'success', message: `${profile.name} joined the room` });
    this.changed();
    return { ok: true };
  }

  updateProfile(profile: PlayerProfile): void {
    const p = this.player(profile.id);
    if (!p) return;
    p.name = profile.name;
    p.avatar = profile.avatar;
    this.changed();
  }

  /** Explicit leave. Mid-match leaves abandon the match (the other player is told). */
  removePlayer(id: string): void {
    const p = this.player(id);
    if (!p) return;
    this.players = this.players.filter((x) => x.id !== id);
    this.touch();
    if (this.status === 'playing') {
      this.clearRoundTimer();
      this.status = 'abandoned';
      this.deps.persistence.roomStatus(this.id, 'ABANDONED');
      this.notice({ kind: 'warning', message: `${p.name} left the match` });
    } else {
      this.notice({ kind: 'info', message: `${p.name} left the room` });
    }
    if (this.hostId === id && this.players[0]) this.hostId = this.players[0].id;
    for (const other of this.players) {
      other.ready = false;
      other.wantsRematch = false;
    }
    this.changed();
  }

  isEmpty(): boolean {
    return this.players.length === 0;
  }

  setConnected(id: string, connected: boolean): void {
    const p = this.player(id);
    if (!p || p.connected === connected) return;
    p.connected = connected;
    this.touch();
    this.deps.persistence.roomPlayer(this.id, id, p.ready, connected);
    if (this.status === 'lobby' && !connected) p.ready = false;
    if (this.status === 'playing') {
      if (connected) this.maybeResume();
      else this.maybePause();
    }
    this.changed();
  }

  // ───────────────────────────── lobby ─────────────────────────────

  setReady(id: string, ready: boolean): Result {
    if (this.status !== 'lobby') return { ok: false, error: 'The match is not in the lobby.' };
    const p = this.player(id);
    if (!p) return { ok: false, error: 'You are not in this room.' };
    p.ready = ready;
    this.touch();
    this.deps.persistence.roomPlayer(this.id, id, ready, p.connected);
    this.changed();
    return { ok: true };
  }

  updateSettings(byId: string, settings: RoomSettings): Result {
    if (byId !== this.hostId) return { ok: false, error: 'Only the host can change settings.' };
    if (this.status !== 'lobby') return { ok: false, error: 'Settings are locked during a match.' };
    this.settings = settings;
    for (const p of this.players) if (p.id !== this.hostId) p.ready = false;
    this.touch();
    this.changed();
    return { ok: true };
  }

  start(byId: string): Result {
    if (byId !== this.hostId) return { ok: false, error: 'Only the host can start the game.' };
    if (this.status !== 'lobby') return { ok: false, error: 'The match already started.' };
    if (this.players.length < 2) return { ok: false, error: 'Waiting for a second player.' };
    if (!this.players.every((p) => p.ready && p.connected)) return { ok: false, error: 'Both players must be connected and ready.' };

    this.status = 'playing';
    this.matchId = this.deps.newId();
    this.summary = null;
    this.completed = [];
    this.scoreKeys.clear();
    for (const p of this.players) {
      p.score = 0;
      p.wantsRematch = false;
    }
    this.specialPlan = planSpecialRounds(this.settings, this.deps.random);
    this.deps.persistence.roomStatus(this.id, 'PLAYING');
    this.startRound(1);
    return { ok: true };
  }

  // ───────────────────────────── rounds ─────────────────────────────

  private startRound(number: number): void {
    const special = this.specialPlan[number - 1] ?? null;
    const rules = resolveRules(this.settings, special);
    const mode = modeById(this.settings.mode);
    const question = pickQuestion({
      pool: this.deps.questions,
      categories: this.settings.categories,
      difficulties: mode.difficulties,
      special,
      used: this.usedQuestions,
      lastCategory: this.round?.question.category ?? null,
      random: this.deps.random,
    });
    this.usedQuestions.add(question.id);
    const now = this.deps.clock.now();
    this.clearRoundTimer();
    this.round = {
      id: this.deps.newId(),
      number,
      question,
      special,
      rules,
      phase: 'answering',
      startedAt: now,
      deadline: rules.timerSeconds > 0 ? now + rules.timerSeconds * 1000 : null,
      pausedAt: null,
      pausedRemaining: null,
      pausedTotal: 0,
      submissions: new Map(),
      revealAt: null,
      syncCode: null,
      reveal: null,
      nextReady: new Set(),
      timer: null,
    };
    this.deps.persistence.roundStarted({
      id: this.round.id,
      roomId: this.id,
      matchId: this.matchId!,
      roundNumber: number,
      questionId: question.id,
      special,
    });
    this.scheduleDeadline();
    this.maybePause();
    this.touch();
    this.changed();
  }

  private scheduleDeadline(): void {
    const r = this.round;
    if (!r || r.deadline === null) return;
    const roundId = r.id;
    r.timer = this.deps.clock.setTimeout(() => this.onDeadline(roundId), Math.max(0, r.deadline - this.deps.clock.now()));
  }

  private clearRoundTimer(): void {
    if (this.round?.timer) {
      this.deps.clock.clearTimeout(this.round.timer);
      this.round.timer = null;
    }
  }

  /** Pause the clock while a player who still owes an answer is disconnected. */
  private maybePause(): void {
    const r = this.round;
    if (!r || r.phase !== 'answering' || r.pausedAt !== null) return;
    const waitingOnOffline = this.players.some((p) => !p.connected && !r.submissions.has(p.id));
    if (!waitingOnOffline) return;
    const now = this.deps.clock.now();
    r.pausedAt = now;
    r.pausedRemaining = r.deadline !== null ? Math.max(0, r.deadline - now) : null;
    r.deadline = null;
    this.clearRoundTimer();
  }

  private maybeResume(): void {
    const r = this.round;
    if (!r || r.phase !== 'answering' || r.pausedAt === null) return;
    const stillWaiting = this.players.some((p) => !p.connected && !r.submissions.has(p.id));
    if (stillWaiting) return;
    const now = this.deps.clock.now();
    r.pausedTotal += now - r.pausedAt;
    r.pausedAt = null;
    if (r.pausedRemaining !== null) {
      r.deadline = now + Math.max(r.pausedRemaining, RESUME_GRACE_MS);
      r.pausedRemaining = null;
      this.scheduleDeadline();
    }
  }

  private onDeadline(roundId: string): void {
    const r = this.round;
    if (!r || r.id !== roundId || r.phase !== 'answering') return;
    if (r.pausedAt !== null) return;
    const now = this.deps.clock.now();
    for (const p of this.players) {
      if (r.submissions.has(p.id)) continue;
      if (!p.connected) {
        // Never auto-reveal for a disconnected player; hold the round instead.
        this.maybePause();
        this.changed();
        return;
      }
      r.submissions.set(p.id, {
        personalChoice: null,
        predictedChoice: null,
        explanation: '',
        doubleDown: false,
        elapsedMs: null,
        submittedAt: now,
        timedOut: true,
      });
    }
    this.lockRound();
  }

  submit(
    playerId: string,
    input: {
      roundId: string;
      questionId: string;
      personalChoice: number;
      predictedChoice: number | null;
      explanation: string;
      doubleDown: boolean;
    },
  ): Result<{ duplicate: boolean }> {
    const r = this.round;
    if (this.status !== 'playing' || !r) return { ok: false, error: 'No round in progress.' };
    if (!this.hasPlayer(playerId)) return { ok: false, error: 'You are not in this room.' };
    if (input.roundId !== r.id) return { ok: false, error: 'That round is already over.' };
    if (input.questionId !== r.question.id) return { ok: false, error: 'Question mismatch.' };

    const existing = r.submissions.get(playerId);
    if (existing) {
      const same =
        !existing.timedOut &&
        existing.personalChoice === input.personalChoice &&
        existing.predictedChoice === (r.rules.requiresPrediction ? input.predictedChoice : null);
      return same ? { ok: true, data: { duplicate: true } } : { ok: false, error: 'Your answers are already locked.' };
    }
    if (r.phase !== 'answering') return { ok: false, error: 'Answers are locked for this round.' };
    if (!isChoice(input.personalChoice)) return { ok: false, error: 'Pick one of the four answers.' };
    let predicted: ChoiceIndex | null = null;
    if (r.rules.requiresPrediction) {
      if (input.predictedChoice === null || !isChoice(input.predictedChoice)) {
        return { ok: false, error: 'Make a prediction for your opponent.' };
      }
      predicted = input.predictedChoice;
    }
    const explanation = r.rules.explanation === 'off' ? '' : input.explanation.trim();
    if (r.rules.explanation === 'required' && explanation.length < 2) {
      return { ok: false, error: 'This round needs a short explanation.' };
    }

    const now = this.deps.clock.now();
    const sub: Submission = {
      personalChoice: input.personalChoice,
      predictedChoice: predicted,
      explanation,
      doubleDown: r.rules.doubleOrNothing && input.doubleDown,
      elapsedMs: Math.max(0, now - r.startedAt - r.pausedTotal),
      submittedAt: now,
      timedOut: false,
    };
    r.submissions.set(playerId, sub);
    this.deps.persistence.answerLocked({
      roundId: r.id,
      playerId,
      personalChoice: sub.personalChoice,
      predictedChoice: sub.predictedChoice,
      explanation: sub.explanation,
      doubleDown: sub.doubleDown,
      submittedAt: now,
    });
    this.touch();
    if (this.players.every((p) => r.submissions.has(p.id))) this.lockRound();
    else this.changed();
    return { ok: true, data: { duplicate: false } };
  }

  private lockRound(): void {
    const r = this.round;
    if (!r || r.phase !== 'answering') return;
    this.clearRoundTimer();
    const now = this.deps.clock.now();
    r.phase = 'locked';
    r.deadline = null;
    r.pausedAt = null;
    r.syncCode = makeSyncCode({
      matchId: this.matchId ?? '',
      roundId: r.id,
      roundNumber: r.number,
      questionId: r.question.id,
      lockTimes: [...r.submissions.values()].map((s) => s.submittedAt),
    });
    r.revealAt = now + REVEAL_COUNTDOWN_MS;
    const roundId = r.id;
    r.timer = this.deps.clock.setTimeout(() => this.reveal(roundId), REVEAL_COUNTDOWN_MS);
    this.changed();
  }

  private reveal(roundId: string): void {
    const r = this.round;
    if (!r || r.id !== roundId || r.phase !== 'locked') return;
    r.timer = null;
    const ids = this.players.map((p) => p.id);
    const submissions: Record<string, ScoringSubmission> = {};
    for (const id of ids) {
      const s = r.submissions.get(id);
      if (s) submissions[id] = s;
    }
    const trivia = r.question.kind === 'trivia' ? (r.question.answerIndex ?? null) : null;
    const result = scoreRound({ rules: r.rules, playerIds: ids, submissions, triviaAnswerIndex: trivia });
    const applied = this.applyScoreEvents(r.id, result.events);

    const answers: Record<string, RevealedAnswer> = {};
    for (const id of ids) {
      const s = r.submissions.get(id);
      answers[id] = {
        personalChoice: s?.personalChoice ?? null,
        predictedChoice: s?.predictedChoice ?? null,
        explanation: s?.explanation ?? '',
        doubleDown: s?.doubleDown ?? false,
        timedOut: s?.timedOut ?? true,
        elapsedMs: s?.elapsedMs ?? null,
      };
    }

    const bonus = reasoningBonusFor(r.rules);
    const reasoningEligible: Record<string, boolean> = {};
    const reasoningGranted: Record<string, boolean> = {};
    for (const id of ids) {
      reasoningEligible[id] = !!bonus && !!result.correctPrediction[id] && (answers[id]?.explanation.length ?? 0) > 0;
      reasoningGranted[id] = false;
    }

    const names = [this.players[0]?.name ?? 'Player 1', this.players[1]?.name ?? 'Player 2'] as [string, string];
    const dl = (id: string | undefined) => !!id && applied.some((e) => e.playerId === id && e.reason === 'DOUBLE_LOSS');
    r.reveal = {
      roundId: r.id,
      syncCode: r.syncCode ?? '',
      answers,
      correctPrediction: result.correctPrediction,
      matched: result.matched,
      triviaAnswerIndex: trivia,
      scoreEvents: applied,
      roundPoints: this.sumByPlayer(applied),
      totals: this.totals(),
      commentary: commentaryFor({
        names,
        correct: [!!result.correctPrediction[ids[0]!], !!result.correctPrediction[ids[1] ?? '']],
        matched: result.matched,
        timedOut: [!!answers[ids[0]!]?.timedOut, !!answers[ids[1] ?? '']?.timedOut],
        doubleLoss: [dl(ids[0]), dl(ids[1])],
        special: r.special,
        requiresPrediction: r.rules.requiresPrediction,
        random: this.deps.random,
      }),
      reasoningGranted,
      reasoningEligible,
    };
    r.phase = 'revealed';
    r.revealAt = null;
    this.deps.persistence.roundRevealed(r.id, r.syncCode ?? '');
    this.deps.persistence.scoreEvents(r.id, applied);
    this.touch();
    this.changed();
  }

  /** Idempotent score application keyed by round + player + reason. */
  private applyScoreEvents(roundId: string, events: ScoreEventPublic[]): ScoreEventPublic[] {
    const fresh = events.filter((e) => {
      const key = `${roundId}:${e.playerId}:${e.reason}`;
      if (this.scoreKeys.has(key)) return false;
      this.scoreKeys.add(key);
      return true;
    });
    const { totals, applied } = applyEvents(this.totals(), fresh);
    for (const p of this.players) p.score = totals[p.id] ?? p.score;
    return applied;
  }

  private totals(): Record<string, number> {
    return Object.fromEntries(this.players.map((p) => [p.id, p.score]));
  }

  private sumByPlayer(events: ScoreEventPublic[]): Record<string, number> {
    const out: Record<string, number> = Object.fromEntries(this.players.map((p) => [p.id, 0]));
    for (const e of events) out[e.playerId] = (out[e.playerId] ?? 0) + e.points;
    return out;
  }

  /** The predicted player confirms that the predictor's reasoning was right. */
  grantReasoning(byId: string, roundId: string, predictorId: string): Result {
    const r = this.round;
    if (!r || r.id !== roundId || r.phase !== 'revealed' || !r.reveal) return { ok: false, error: 'That round is closed.' };
    if (byId === predictorId) return { ok: false, error: 'You cannot reward yourself.' };
    if (!this.hasPlayer(byId) || !this.hasPlayer(predictorId)) return { ok: false, error: 'Unknown player.' };
    const ids = this.players.map((p) => p.id);
    const target = ids[(ids.indexOf(predictorId) + 1) % ids.length];
    if (target !== byId) return { ok: false, error: 'Only the person they predicted can confirm it.' };
    if (r.reveal.reasoningGranted[predictorId]) return { ok: true };
    if (!r.reveal.reasoningEligible[predictorId]) return { ok: false, error: 'No reasoning bonus available.' };
    const bonus = reasoningBonusFor(r.rules);
    if (!bonus) return { ok: false, error: 'No reasoning bonus in this round.' };
    const applied = this.applyScoreEvents(r.id, [{ ...bonus, playerId: predictorId }]);
    r.reveal.scoreEvents = [...r.reveal.scoreEvents, ...applied];
    r.reveal.roundPoints = this.sumByPlayer(r.reveal.scoreEvents);
    r.reveal.totals = this.totals();
    r.reveal.reasoningGranted = { ...r.reveal.reasoningGranted, [predictorId]: true };
    this.deps.persistence.scoreEvents(r.id, applied);
    this.touch();
    this.changed();
    return { ok: true };
  }

  next(playerId: string, roundId: string): Result {
    const r = this.round;
    if (this.status !== 'playing' || !r) return { ok: false, error: 'No round in progress.' };
    if (r.id !== roundId) return { ok: true }; // stale click from a previous round — harmless
    if (r.phase !== 'revealed') return { ok: false, error: 'The reveal has not happened yet.' };
    if (!this.hasPlayer(playerId)) return { ok: false, error: 'You are not in this room.' };
    r.nextReady.add(playerId);
    this.touch();
    if (this.players.every((p) => r.nextReady.has(p.id))) {
      this.completed.push({ number: r.number, question: r.question, special: r.special, rules: r.rules, reveal: r.reveal! });
      if (r.number >= this.settings.rounds) this.finish();
      else this.startRound(r.number + 1);
    } else {
      this.changed();
    }
    return { ok: true };
  }

  private finish(): void {
    this.clearRoundTimer();
    this.status = 'finished';
    this.finishedAt = this.deps.clock.now();
    this.summary = buildSummary({
      matchId: this.matchId ?? '',
      mode: this.settings.mode,
      players: this.players.map((p) => ({ id: p.id, name: p.name, score: p.score })),
      rounds: this.completed,
      now: this.finishedAt,
    });
    this.round = null;
    this.deps.persistence.roomStatus(this.id, 'FINISHED');
    this.deps.persistence.matchCompleted({ roomId: this.id, summary: this.summary, finalScores: this.totals() });
    this.changed();
  }

  requestRematch(playerId: string): Result {
    if (this.status !== 'finished') return { ok: false, error: 'The match is not finished.' };
    const p = this.player(playerId);
    if (!p) return { ok: false, error: 'You are not in this room.' };
    if (this.players.length < 2) return { ok: false, error: 'Your opponent has left.' };
    p.wantsRematch = true;
    this.touch();
    if (this.players.every((x) => x.wantsRematch)) {
      this.status = 'lobby';
      this.round = null;
      this.matchId = null;
      this.finishedAt = null;
      for (const x of this.players) {
        x.ready = false;
        x.wantsRematch = false;
        x.score = 0;
      }
      this.deps.persistence.roomStatus(this.id, 'LOBBY');
      this.notice({ kind: 'success', message: 'Rematch! Ready up when you are.' });
    }
    this.changed();
    return { ok: true };
  }

  // ───────────────────────────── views ─────────────────────────────

  /**
   * Build the view for ONE player. The opponent's private answer values never appear
   * here until the round is revealed — only a boolean "submitted" flag.
   */
  snapshotFor(viewerId: string): RoomSnapshot {
    const r = this.round;
    let round: PublicRound | null = null;
    if (r) {
      const own = r.submissions.get(viewerId);
      const you: OwnSubmission | null = own
        ? {
            personalChoice: own.personalChoice,
            predictedChoice: own.predictedChoice,
            explanation: own.explanation,
            doubleDown: own.doubleDown,
          }
        : null;
      round = {
        id: r.id,
        number: r.number,
        total: this.settings.rounds,
        question: toPublicQuestion(r.question),
        special: r.special,
        rules: r.rules,
        phase: r.phase,
        startedAt: r.startedAt,
        deadline: r.deadline,
        paused: r.pausedAt !== null,
        submitted: Object.fromEntries(this.players.map((p) => [p.id, r.submissions.has(p.id)])),
        revealAt: r.revealAt,
        syncCode: r.syncCode,
        you,
        reveal: r.phase === 'revealed' ? r.reveal : null,
        nextReady: Object.fromEntries(this.players.map((p) => [p.id, r.nextReady.has(p.id)])),
      };
    }
    const players: PublicPlayer[] = this.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      connected: p.connected,
      ready: p.ready,
      score: p.score,
      isHost: p.id === this.hostId,
      wantsRematch: p.wantsRematch,
    }));
    return {
      code: this.code,
      status: this.status,
      hostId: this.hostId,
      settings: this.settings,
      players,
      round,
      summary: this.summary,
      matchId: this.matchId,
      serverNow: this.deps.clock.now(),
      youId: viewerId,
    };
  }

  dispose(): void {
    this.clearRoundTimer();
  }

  private touch(): void {
    this.lastActivity = this.deps.clock.now();
  }

  private changed(): void {
    this.deps.onChange(this);
  }

  private notice(n: { kind: 'info' | 'warning' | 'success'; message: string }): void {
    this.deps.onNotice?.(this, n);
  }
}

function isChoice(n: number): n is ChoiceIndex {
  return Number.isInteger(n) && n >= 0 && n <= 3;
}

export function toPublicQuestion(q: QuestionRecord): PublicQuestion {
  return {
    id: q.id,
    category: q.category,
    difficulty: q.difficulty,
    text: q.text,
    choices: q.choices,
    kind: q.kind,
    explanationPrompt: q.explanationPrompt,
    tags: q.tags,
  };
}
