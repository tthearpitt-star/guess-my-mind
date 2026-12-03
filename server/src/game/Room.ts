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
  SyncState,
} from '../../../shared/types/index.ts';
import type { Clock, Persistence, PlayerProfile, Result } from '../types/index.ts';
import { commentaryFor } from './commentary.ts';
import { pickQuestion } from './questionPicker.ts';
import { applyEvents, ev, scoreRound, type ScoringSubmission } from './scoring.ts';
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
  hearts: number;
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

const emptySync = (): SyncState => ({ score: 0, matches: 0, answered: 0, streak: 0, bestStreak: 0, compatibility: 0 });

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
  sync: SyncState = emptySync();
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
    return { ...p, connected: true, ready: false, hearts: 0, wantsRematch: false };
  }

  hasPlayer(id: string): boolean {
    return this.players.some((p) => p.id === id);
  }

  player(id: string): PlayerState | undefined {
    return this.players.find((p) => p.id === id);
  }

  partnerOf(id: string): PlayerState | undefined {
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
    const spicyTurnedOn = settings.spicy && !this.settings.spicy;
    this.settings = settings;
    // Everyone re-confirms by readying up again after the host changes the rules.
    for (const p of this.players) if (p.id !== this.hostId) p.ready = false;
    if (spicyTurnedOn) this.notice({ kind: 'warning', message: '🌶️ Spicy 18+ questions are now ON for this room' });
    this.touch();
    this.changed();
    return { ok: true };
  }

  start(byId: string): Result {
    if (byId !== this.hostId) return { ok: false, error: 'Only the host can start the game.' };
    if (this.status !== 'lobby') return { ok: false, error: 'The match already started.' };
    if (this.players.length < 2) return { ok: false, error: 'Waiting for a second player.' };
    if (!this.players.every((p) => p.ready && p.connected)) return { ok: false, error: 'Both players must be connected and ready.' };
    if (modeById(this.settings.mode).adult && !this.settings.spicy) return { ok: false, error: 'Spicy mode needs the 18+ confirmation.' };

    this.status = 'playing';
    this.matchId = this.deps.newId();
    this.summary = null;
    this.completed = [];
    this.scoreKeys.clear();
    this.sync = emptySync();
    for (const p of this.players) {
      p.hearts = 0;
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
      allowAdult: this.settings.spicy,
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
      r.submissions.set(p.id, { choice: null, explanation: '', elapsedMs: null, submittedAt: now, timedOut: true });
    }
    this.lockRound();
  }

  submit(
    playerId: string,
    input: { roundId: string; questionId: string; choice: number; explanation: string },
  ): Result<{ duplicate: boolean }> {
    const r = this.round;
    if (this.status !== 'playing' || !r) return { ok: false, error: 'No round in progress.' };
    if (!this.hasPlayer(playerId)) return { ok: false, error: 'You are not in this room.' };
    if (input.roundId !== r.id) return { ok: false, error: 'That round is already over.' };
    if (input.questionId !== r.question.id) return { ok: false, error: 'Question mismatch.' };

    const existing = r.submissions.get(playerId);
    if (existing) {
      const same = !existing.timedOut && existing.choice === input.choice;
      return same ? { ok: true, data: { duplicate: true } } : { ok: false, error: 'Your answer is already locked.' };
    }
    if (r.phase !== 'answering') return { ok: false, error: 'Answers are locked for this round.' };
    if (!isChoice(input.choice)) return { ok: false, error: 'Pick one of the four answers.' };
    const explanation = r.rules.explanation === 'off' ? '' : input.explanation.trim();
    if (r.rules.explanation === 'required' && explanation.length < 2) {
      return { ok: false, error: 'This round needs a short reason.' };
    }

    const now = this.deps.clock.now();
    const sub: Submission = {
      choice: input.choice,
      explanation,
      elapsedMs: Math.max(0, now - r.startedAt - r.pausedTotal),
      submittedAt: now,
      timedOut: false,
    };
    r.submissions.set(playerId, sub);
    this.deps.persistence.answerLocked({ roundId: r.id, playerId, choice: sub.choice, explanation: sub.explanation, submittedAt: now });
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

  /**
   * What an answer means, for comparison. "Who's more likely" answers resolve to the person
   * picked, so Alice→"Me" and Bob→"You" both mean Alice and count as a match.
   */
  private canonical(q: QuestionRecord, playerId: string, choice: ChoiceIndex | null): string | null {
    if (choice === null) return null;
    if (q.kind === 'who' && choice <= 1) {
      const partner = this.partnerOf(playerId)?.id ?? playerId;
      return `person:${choice === 0 ? playerId : partner}`;
    }
    return `choice:${choice}`;
  }

  private reveal(roundId: string): void {
    const r = this.round;
    if (!r || r.id !== roundId || r.phase !== 'locked') return;
    r.timer = null;
    const ids = this.players.map((p) => p.id);
    const submissions: Record<string, ScoringSubmission> = {};
    const canonical: Record<string, string | null> = {};
    for (const id of ids) {
      const s = r.submissions.get(id);
      if (s) submissions[id] = s;
      canonical[id] = this.canonical(r.question, id, s?.choice ?? null);
    }
    const trivia = r.question.kind === 'trivia' ? (r.question.answerIndex ?? null) : null;
    const result = scoreRound({
      rules: r.rules,
      playerIds: ids,
      submissions,
      canonical,
      triviaAnswerIndex: trivia,
      streakBefore: this.sync.streak,
      final: r.special === 'final_battle',
    });
    const applied = this.applyScoreEvents(r.id, result.events);

    const answers: Record<string, RevealedAnswer> = {};
    for (const id of ids) {
      const s = r.submissions.get(id);
      answers[id] = {
        choice: s?.choice ?? null,
        explanation: s?.explanation ?? '',
        timedOut: s?.timedOut ?? true,
        elapsedMs: s?.elapsedMs ?? null,
      };
    }

    const everyoneAnswered = ids.every((id) => answers[id]!.choice !== null);
    if (everyoneAnswered) this.sync.answered++;
    if (result.matched) this.sync.matches++;
    this.sync.streak = result.streak;
    this.sync.bestStreak = Math.max(this.sync.bestStreak, result.streak);
    this.sync.compatibility = this.sync.answered ? Math.round((this.sync.matches / this.sync.answered) * 100) : 0;

    const canHeart: Record<string, boolean> = {};
    const hearted: Record<string, boolean> = {};
    for (const id of ids) {
      const partner = this.partnerOf(id);
      canHeart[id] = r.rules.heartBonus > 0 && !!partner && (answers[partner.id]?.explanation.length ?? 0) > 0;
      hearted[id] = false;
    }

    const names = [this.players[0]?.name ?? 'Player 1', this.players[1]?.name ?? 'Player 2'] as [string, string];
    const agreedOn =
      result.matched && r.question.kind === 'who' && (answers[ids[0]!]?.choice ?? 9) <= 1
        ? (this.player(canonical[ids[0]!]!.slice('person:'.length))?.name ?? null)
        : null;
    r.reveal = {
      roundId: r.id,
      syncCode: r.syncCode ?? '',
      answers,
      matched: result.matched,
      triviaAnswerIndex: trivia,
      scoreEvents: applied,
      roundPoints: applied.reduce((s, e) => s + e.points, 0),
      total: this.sync.score,
      streak: this.sync.streak,
      commentary: commentaryFor({
        names,
        matched: result.matched,
        streak: result.streak,
        timedOut: [!!answers[ids[0]!]?.timedOut, !!answers[ids[1] ?? '']?.timedOut],
        doubleLoss: applied.some((e) => e.reason === 'DOUBLE_LOSS'),
        special: r.special,
        category: r.question.category,
        agreedOn,
        random: this.deps.random,
      }),
      hearted,
      canHeart,
    };
    r.phase = 'revealed';
    r.revealAt = null;
    this.deps.persistence.roundRevealed(r.id, r.syncCode ?? '');
    this.deps.persistence.scoreEvents(r.id, applied);
    this.touch();
    this.changed();
  }

  /** Idempotent score application keyed by round + reason (+ receiving player for hearts). */
  private applyScoreEvents(roundId: string, events: ScoreEventPublic[]): ScoreEventPublic[] {
    const fresh = events.filter((e) => {
      const key = `${roundId}:${e.reason}:${e.playerId ?? 'pair'}`;
      if (this.scoreKeys.has(key)) return false;
      this.scoreKeys.add(key);
      return true;
    });
    const { total, applied } = applyEvents(this.sync.score, fresh);
    this.sync.score = total;
    return applied;
  }

  /** A player hearts their partner's reason this round (+heartBonus to the Sync Score). */
  heart(byId: string, roundId: string): Result {
    const r = this.round;
    if (!r || r.id !== roundId || r.phase !== 'revealed' || !r.reveal) return { ok: false, error: 'That round is closed.' };
    const partner = this.partnerOf(byId);
    if (!this.hasPlayer(byId) || !partner) return { ok: false, error: 'Unknown player.' };
    if (r.reveal.hearted[byId]) return { ok: true };
    if (!r.reveal.canHeart[byId]) return { ok: false, error: 'There’s no reason to heart this round.' };
    const applied = this.applyScoreEvents(r.id, [ev(r.rules.heartBonus, 'HEART', partner.id)]);
    if (applied.length) partner.hearts++;
    r.reveal.scoreEvents = [...r.reveal.scoreEvents, ...applied];
    r.reveal.roundPoints = r.reveal.scoreEvents.reduce((s, e) => s + e.points, 0);
    r.reveal.total = this.sync.score;
    r.reveal.hearted = { ...r.reveal.hearted, [byId]: true };
    r.reveal.canHeart = { ...r.reveal.canHeart, [byId]: false };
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
      players: this.players.map((p) => ({ id: p.id, name: p.name, hearts: p.hearts })),
      sync: { ...this.sync },
      rounds: this.completed,
      now: this.finishedAt,
    });
    this.round = null;
    this.deps.persistence.roomStatus(this.id, 'FINISHED');
    this.deps.persistence.matchCompleted({ roomId: this.id, summary: this.summary, playerIds: this.players.map((p) => p.id) });
    this.changed();
  }

  requestRematch(playerId: string): Result {
    if (this.status !== 'finished') return { ok: false, error: 'The match is not finished.' };
    const p = this.player(playerId);
    if (!p) return { ok: false, error: 'You are not in this room.' };
    if (this.players.length < 2) return { ok: false, error: 'Your partner has left.' };
    p.wantsRematch = true;
    this.touch();
    if (this.players.every((x) => x.wantsRematch)) {
      this.status = 'lobby';
      this.round = null;
      this.matchId = null;
      this.finishedAt = null;
      this.sync = emptySync();
      for (const x of this.players) {
        x.ready = false;
        x.wantsRematch = false;
        x.hearts = 0;
      }
      this.deps.persistence.roomStatus(this.id, 'LOBBY');
      this.notice({ kind: 'success', message: 'Rematch! Ready up when you are.' });
    }
    this.changed();
    return { ok: true };
  }

  // ───────────────────────────── views ─────────────────────────────

  /**
   * Build the view for ONE player. The partner's answer never appears here until the
   * round is revealed — only a boolean "submitted" flag.
   */
  snapshotFor(viewerId: string): RoomSnapshot {
    const r = this.round;
    let round: PublicRound | null = null;
    if (r) {
      const own = r.submissions.get(viewerId);
      const you: OwnSubmission | null = own ? { choice: own.choice, explanation: own.explanation } : null;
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
      hearts: p.hearts,
      isHost: p.id === this.hostId,
      wantsRematch: p.wantsRematch,
    }));
    return {
      code: this.code,
      status: this.status,
      hostId: this.hostId,
      settings: this.settings,
      players,
      sync: { ...this.sync },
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
