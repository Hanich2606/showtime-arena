// ─────────────────────────────────────────────────────────────
//  Competition store — single source of truth, persisted locally
//  and mirrored live to the public display window.
// ─────────────────────────────────────────────────────────────
import { create } from 'zustand';
import { produce, type Draft } from 'immer';
import type {
  GameState, MWPhase, R1Phase, R3Phase, RoundEndReason, RoundKey, Settings, Stage, Team, WordPair,
} from './types';
import { DEFAULT_CATEGORIES, DEFAULT_WORD_PAIRS } from './words';
import {
  DEFAULT_KAHOOT_POINTS, computeR1Scores, computeR2Totals, computeR3Scores, takeSnapshot,
} from './scoring';
import { checkRoundEnd, makeSpeakingOrder, newRound } from './mrwhite';
import {
  allocateWords, drawReserve, randomTeams, sequenceDone, wordKey, wordPool,
} from './headphone';
import { makeTimer, pauseTimer, startTimer, uid } from './utils';

const STORAGE_KEY = 'showtime-arena:v1';

export const IS_DISPLAY = typeof location !== 'undefined' && location.hash.replace('#', '').startsWith('display');

// ── Defaults ────────────────────────────────────────────────

export function defaultSettings(): Settings {
  return {
    title: 'The Grand Showdown',
    subtitle: 'Three games. One champion.',
    logo: null,
    soundEnabled: true,
    kahootPoints: [...DEFAULT_KAHOOT_POINTS],
    mrWhite: {
      points: {
        undercoverSurvives: 10,
        mrWhiteSurvives: 10,
        civilianFindsUndercover: 15,
        civilianFindsMrWhite: 20,
        mrWhiteGuess: 20,
      },
      revealRoleOnElimination: true,
      showRoleNamesToPlayers: false,
      discussionSeconds: 90,
      maxVotingTurns: 0,
    },
    headphone: {
      durationSec: 90,
      pointsPerCorrect: 10,
      pointsPerPass: 0,
      wordsPerTeam: 10,
      showWordOnPublic: false,
      categories: structuredClone(DEFAULT_CATEGORIES),
    },
  };
}

function freshRounds(settings: Settings, wordPairs?: WordPair[]) {
  return {
    r1: { phase: 'intro' as R1Phase, ranking: [], validated: false, countdownAt: null },
    r2: {
      phase: 'setup' as MWPhase,
      wordPairs: (wordPairs ?? DEFAULT_WORD_PAIRS).map((p) => ({ ...p })),
      rounds: [],
      current: 0,
      timer: makeTimer(settings.mrWhite.discussionSeconds),
      cueAt: null,
      applied: false,
    },
    r3: {
      phase: 'intro' as R3Phase,
      teams: [],
      current: 0,
      timer: makeTimer(settings.headphone.durationSec),
      allocated: false,
      reserve: [],
      reserveHistory: [],
      interrupted: false,
      lastEvent: null,
      countdownAt: null,
    },
  };
}

export function initialState(): GameState {
  const settings = defaultSettings();
  return {
    version: 1,
    stage: 'welcome',
    returnStage: null,
    settings,
    participants: [],
    ...freshRounds(settings),
    podium: { step: 0, at: 0 },
    snapshot: null,
    paused: false,
    pausedTimers: [],
    startedAt: null,
  };
}

function load(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as GameState;
    if (parsed.version !== 1) return initialState();
    const base = initialState();
    return recoverInterrupted({
      ...base,
      ...parsed,
      settings: {
        ...base.settings,
        ...parsed.settings,
        mrWhite: {
          ...base.settings.mrWhite,
          ...parsed.settings?.mrWhite,
          points: { ...base.settings.mrWhite.points, ...parsed.settings?.mrWhite?.points },
        },
        headphone: { ...base.settings.headphone, ...parsed.settings?.headphone },
      },
      r3: { ...base.r3, ...parsed.r3 },
    });
  } catch {
    return initialState();
  }
}

/**
 * A refresh / crash during a live session must never burn time or auto-restart a clock:
 * running timers are frozen and the host resumes the session explicitly.
 */
function recoverInterrupted(state: GameState): GameState {
  if (IS_DISPLAY) return state;
  const now = Date.now();
  const r3 = { ...state.r3 };
  if (r3.timer.running || (r3.phase === 'playing' && r3.countdownAt)) {
    r3.timer = pauseTimer(r3.timer, now);
    r3.countdownAt = null;
    r3.interrupted = true;
  }
  const r2 = { ...state.r2, timer: pauseTimer(state.r2.timer, now) };
  return { ...state, r2, r3 };
}

function freezeLiveTimers(state: GameState): GameState {
  if (!state.r3.timer.running && !state.r2.timer.running && !state.r3.countdownAt) return state;
  return recoverInterrupted(state);
}

export const useGame = create<GameState>()(() => load());

// ── Persistence & cross-window sync ─────────────────────────

if (!IS_DISPLAY) {
  const save = (state: GameState) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Could not save competition state', e);
    }
  };
  let pending: number | null = null;
  useGame.subscribe((state) => {
    if (pending !== null) clearTimeout(pending);
    pending = window.setTimeout(() => {
      pending = null;
      save(state);
    }, 0);
  });
  // Closing / refreshing the host page freezes live clocks so the session can be resumed exactly.
  window.addEventListener('pagehide', () => {
    if (pending !== null) clearTimeout(pending);
    save(freezeLiveTimers(useGame.getState()));
  });
} else {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    try {
      useGame.setState(e.newValue ? (JSON.parse(e.newValue) as GameState) : initialState(), true);
    } catch {
      /* ignore partial writes */
    }
  });
}

function mutate(fn: (d: Draft<GameState>) => void) {
  if (IS_DISPLAY) return; // the public display is strictly read-only
  useGame.setState(produce(useGame.getState(), fn), true);
}

const ids = () => useGame.getState().participants.map((p) => p.id);

function snapshot(d: Draft<GameState>) {
  d.snapshot = takeSnapshot(d.participants as GameState['participants']);
}

function applyRound(d: Draft<GameState>, key: RoundKey, scores: Record<string, number>) {
  for (const p of d.participants) p.scores[key] = scores[p.id] ?? 0;
}

// ── Actions ─────────────────────────────────────────────────

export const act = {
  // Navigation ------------------------------------------------
  goTo(stage: Stage) {
    mutate((d) => {
      d.stage = stage;
    });
  },

  openLeaderboard() {
    mutate((d) => {
      if (d.stage !== 'leaderboard') d.returnStage = d.stage;
      d.stage = 'leaderboard';
    });
  },

  closeLeaderboard() {
    mutate((d) => {
      d.stage = d.returnStage && d.returnStage !== 'leaderboard' ? d.returnStage : 'hub';
      d.returnStage = null;
    });
  },

  togglePause() {
    mutate((d) => {
      const now = Date.now();
      if (!d.paused) {
        d.paused = true;
        d.pausedTimers = [];
        if (d.r2.timer.running) {
          d.r2.timer = pauseTimer(d.r2.timer, now);
          d.pausedTimers.push('r2');
        }
        if (d.r3.timer.running) {
          d.r3.timer = pauseTimer(d.r3.timer, now);
          d.pausedTimers.push('r3');
        }
      } else {
        d.paused = false;
        if (d.pausedTimers.includes('r2')) d.r2.timer = startTimer(d.r2.timer, now);
        if (d.pausedTimers.includes('r3')) d.r3.timer = startTimer(d.r3.timer, now);
        d.pausedTimers = [];
      }
    });
  },

  // Setup -----------------------------------------------------
  startCompetition(input: {
    title: string;
    subtitle: string;
    logo: string | null;
    soundEnabled: boolean;
    names: { id?: string; name: string }[];
  }) {
    mutate((d) => {
      d.settings.title = input.title.trim() || 'The Grand Showdown';
      d.settings.subtitle = input.subtitle.trim();
      d.settings.logo = input.logo;
      d.settings.soundEnabled = input.soundEnabled;
      const existing = new Map(d.participants.map((p) => [p.id, p]));
      const started = d.r1.validated || d.r2.rounds.length > 0 || d.r3.teams.some((t) => t.played);
      d.participants = input.names.map(({ id, name }) => {
        const prev = id ? existing.get(id) : undefined;
        return prev && started
          ? { ...prev, name: name.trim() }
          : { id: id ?? uid('p_'), name: name.trim(), scores: { r1: 0, r2: 0, r3: 0 }, adjustment: 0 };
      });
      if (!started) {
        Object.assign(d, freshRounds(d.settings as Settings, d.r2.wordPairs as WordPair[]));
        d.snapshot = null;
      }
      d.startedAt = d.startedAt ?? Date.now();
      d.stage = 'hub';
    });
  },

  updateSettings(fn: (s: Draft<Settings>) => void) {
    mutate((d) => {
      fn(d.settings);
      // keep idle timers in sync with configured durations
      if (!d.r2.timer.running && d.r2.phase !== 'discussion') d.r2.timer = makeTimer(d.settings.mrWhite.discussionSeconds);
      if (!d.r3.timer.running && d.r3.phase !== 'playing') d.r3.timer = makeTimer(d.settings.headphone.durationSec);
    });
  },

  renameParticipant(id: string, name: string) {
    mutate((d) => {
      const p = d.participants.find((x) => x.id === id);
      if (p) p.name = name;
    });
  },

  setRoundScore(id: string, key: RoundKey, value: number) {
    mutate((d) => {
      const p = d.participants.find((x) => x.id === id);
      if (p) p.scores[key] = Number.isFinite(value) ? value : 0;
    });
  },

  setAdjustment(id: string, value: number) {
    mutate((d) => {
      const p = d.participants.find((x) => x.id === id);
      if (p) p.adjustment = Number.isFinite(value) ? value : 0;
    });
  },

  resetAll() {
    if (IS_DISPLAY) return;
    useGame.setState(initialState(), true);
  },

  /** Keep participants & settings, wipe every score and round. */
  restartCompetition() {
    mutate((d) => {
      for (const p of d.participants) {
        p.scores = { r1: 0, r2: 0, r3: 0 };
        p.adjustment = 0;
      }
      Object.assign(d, freshRounds(d.settings as Settings, d.r2.wordPairs as WordPair[]));
      d.snapshot = null;
      d.podium = { step: 0, at: 0 };
      d.paused = false;
      d.stage = 'hub';
    });
  },

  // Round 1 — Kahoot ------------------------------------------
  r1Phase(phase: R1Phase) {
    mutate((d) => {
      d.r1.phase = phase;
      if (phase === 'countdown') d.r1.countdownAt = Date.now();
    });
  },

  r1SetRanking(ranking: string[]) {
    mutate((d) => {
      d.r1.ranking = ranking;
    });
  },

  r1Validate() {
    mutate((d) => {
      snapshot(d);
      applyRound(d, 'r1', computeR1Scores(d.r1.ranking, d.settings.kahootPoints));
      d.r1.validated = true;
      d.r1.phase = 'results';
    });
  },

  // Round 2 — Mr White ----------------------------------------
  r2Phase(phase: MWPhase) {
    mutate((d) => {
      d.r2.phase = phase;
      d.r2.cueAt = Date.now();
    });
  },

  r2SetWordPairs(pairs: WordPair[]) {
    mutate((d) => {
      d.r2.wordPairs = pairs.map((p) => ({ civilian: p.civilian.trim(), undercover: p.undercover.trim() }));
    });
  },

  /** Creates the current round with brand-new random roles. */
  r2AssignRoles() {
    mutate((d) => {
      const all = ids();
      const prev = d.r2.rounds.slice(0, d.r2.current) as GameState['r2']['rounds'];
      d.r2.rounds[d.r2.current] = newRound(d.r2.wordPairs[d.r2.current] as WordPair, all, prev);
      d.r2.rounds.length = d.r2.current + 1;
      d.r2.phase = 'assign';
      d.r2.cueAt = Date.now();
      d.r2.timer = makeTimer(d.settings.mrWhite.discussionSeconds);
    });
  },

  r2ConfirmReveal(id: string) {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      if (r && !r.revealed.includes(id)) r.revealed.push(id);
    });
  },

  r2ResetReveal(id: string) {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      if (r) r.revealed = r.revealed.filter((x) => x !== id);
    });
  },

  r2StartClues() {
    mutate((d) => {
      d.r2.phase = 'clues';
      d.r2.cueAt = Date.now();
      const r = d.r2.rounds[d.r2.current];
      if (r) r.speakerIndex = 0;
    });
  },

  r2Speaker(delta: number) {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      if (!r) return;
      r.speakerIndex = Math.max(0, Math.min(r.speakingOrder.length, r.speakerIndex + delta));
    });
  },

  r2StartDiscussion() {
    mutate((d) => {
      d.r2.phase = 'discussion';
      d.r2.cueAt = Date.now();
      d.r2.timer = makeTimer(d.settings.mrWhite.discussionSeconds);
    });
  },

  r2Timer(action: 'start' | 'pause' | 'reset' | 'expire' | 'add30') {
    mutate((d) => {
      const t = d.r2.timer;
      if (action === 'start') d.r2.timer = startTimer(t);
      if (action === 'pause') d.r2.timer = pauseTimer(t);
      if (action === 'reset') d.r2.timer = makeTimer(d.settings.mrWhite.discussionSeconds);
      if (action === 'expire') d.r2.timer = { ...t, running: false, endsAt: null, remainingMs: 0 };
      if (action === 'add30') {
        d.r2.timer = t.running && t.endsAt
          ? { ...t, endsAt: t.endsAt + 30000 }
          : { ...t, remainingMs: t.remainingMs + 30000 };
      }
    });
  },

  r2StartVoting() {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      if (!r) return;
      d.r2.timer = pauseTimer(d.r2.timer);
      const last = r.turns[r.turns.length - 1];
      if (!last || last.eliminatedId) r.turns.push({ votes: {}, eliminatedId: null });
      d.r2.phase = 'voting';
      d.r2.cueAt = Date.now();
    });
  },

  r2SetVote(voter: string, target: string | null) {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      const turn = r?.turns[r.turns.length - 1];
      if (!turn) return;
      if (target) turn.votes[voter] = target;
      else delete turn.votes[voter];
    });
  },

  r2ClearVotes() {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      const turn = r?.turns[r.turns.length - 1];
      if (turn) turn.votes = {};
    });
  },

  r2Eliminate(id: string) {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      const turn = r?.turns[r.turns.length - 1];
      if (!turn) return;
      turn.eliminatedId = id;
      d.r2.phase = 'elimination';
      d.r2.cueAt = Date.now();
    });
  },

  /** Safe "back": cancels the elimination before anything else happened. */
  r2UndoElimination() {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      const turn = r?.turns[r.turns.length - 1];
      if (!turn) return;
      turn.eliminatedId = null;
      d.r2.phase = 'voting';
      d.r2.cueAt = Date.now();
    });
  },

  /** Continue after an elimination: Mr White guess, next voting turn, or end of round. */
  r2AfterElimination() {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      if (!r) return;
      const turn = r.turns[r.turns.length - 1];
      const all = ids();
      if (turn?.eliminatedId && r.roles[turn.eliminatedId] === 'mrwhite' && !r.guess) {
        d.r2.phase = 'guess';
        d.r2.cueAt = Date.now();
        return;
      }
      continueOrEnd(d, all);
    });
  },

  r2RecordGuess(text: string, correct: boolean) {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      if (!r) return;
      r.guess = { text: text.trim(), correct };
      d.r2.cueAt = Date.now();
    });
  },

  r2ClearGuess() {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      if (r) r.guess = null;
    });
  },

  r2AfterGuess() {
    mutate((d) => continueOrEnd(d, ids()));
  },

  r2EndRound(reason: RoundEndReason = 'host-ended') {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      if (!r) return;
      // drop an empty, unresolved voting turn
      const last = r.turns[r.turns.length - 1];
      if (last && !last.eliminatedId) r.turns.pop();
      r.endReason = reason;
      d.r2.timer = pauseTimer(d.r2.timer);
      d.r2.phase = 'roundEnd';
      d.r2.cueAt = Date.now();
    });
  },

  /** Host privately validates the outcome. Points stay hidden until the end of Mr White. */
  r2ValidateRound() {
    mutate((d) => {
      const r = d.r2.rounds[d.r2.current];
      if (!r) return;
      r.validated = true;
      if (d.r2.current < 2) {
        d.r2.current += 1;
        d.r2.phase = 'intro';
      } else {
        d.r2.phase = 'final';
      }
      d.r2.cueAt = Date.now();
    });
  },

  /** Silently applies every secret Mr White point in one batch. */
  r2ApplyScores() {
    mutate((d) => {
      snapshot(d);
      applyRound(d, 'r2', computeR2Totals(d.r2 as GameState['r2'], d.settings as Settings));
      d.r2.applied = true;
      d.r2.phase = 'done';
      d.r2.cueAt = Date.now();
    });
  },

  // Round 3 — Headphones --------------------------------------
  r3Phase(phase: R3Phase) {
    mutate((d) => {
      d.r3.phase = phase;
    });
  },

  r3RandomTeams() {
    mutate((d) => {
      if (d.r3.teams.some((t) => t.played || t.results.length)) return;
      d.r3.teams = randomTeams(ids());
      d.r3.allocated = false;
      d.r3.reserve = [];
    });
  },

  r3SetTeams(teams: Team[]) {
    mutate((d) => {
      if (d.r3.allocated) return;
      d.r3.teams = teams.map((t, i) => ({ ...t, name: `Team ${i + 1}` }));
    });
  },

  /**
   * Locks the teams and allocates every word sequence up-front.
   * Returns false (and changes nothing) when the database is too small.
   */
  r3AllocateAndLock(): boolean {
    let ok = false;
    mutate((d) => {
      const pool = wordPool(d.settings.headphone.categories as Settings['headphone']['categories']);
      const res = allocateWords(d.r3.teams as Team[], pool, d.settings.headphone.wordsPerTeam);
      if (!res.ok) return;
      ok = true;
      d.r3.teams = res.teams;
      d.r3.reserve = res.reserve;
      d.r3.reserveHistory = [];
      d.r3.allocated = true;
      d.r3.current = 0;
      d.r3.phase = 'ready';
      d.r3.timer = makeTimer(d.settings.headphone.durationSec);
    });
    return ok;
  },

  /** Back to team editing — only possible before any team has started. */
  r3UnlockTeams() {
    mutate((d) => {
      if (d.r3.teams.some((t) => t.played || t.results.length || t.cursor > 0)) return;
      d.r3.teams = d.r3.teams.map((t) => ({ ...t, words: [], burned: [], cursor: 0 }));
      d.r3.reserve = [];
      d.r3.reserveHistory = [];
      d.r3.allocated = false;
      d.r3.phase = 'teams';
    });
  },

  r3SelectTeam(index: number) {
    mutate((d) => {
      if (d.r3.phase === 'playing') return;
      const team = d.r3.teams[index];
      if (!team) return;
      d.r3.current = index;
      d.r3.phase = team.played ? 'teamResult' : 'ready';
      if (!team.played && team.cursor === 0) d.r3.timer = makeTimer(d.settings.headphone.durationSec);
    });
  },

  /** 3-2-1 countdown, then r3Go starts (or resumes) the clock. A finished team can never replay. */
  r3Countdown() {
    mutate((d) => {
      const team = d.r3.teams[d.r3.current];
      if (!team || team.played || !d.r3.allocated) return;
      const fresh = team.cursor === 0 && team.results.length === 0;
      if (fresh) d.r3.timer = makeTimer(d.settings.headphone.durationSec);
      d.r3.lastEvent = null;
      d.r3.phase = 'playing';
      d.r3.countdownAt = Date.now();
    });
  },

  r3Go() {
    mutate((d) => {
      d.r3.countdownAt = null;
      d.r3.interrupted = false;
      const team = d.r3.teams[d.r3.current];
      if (team && !sequenceDone(team as Team) && d.r3.timer.remainingMs > 0) d.r3.timer = startTimer(d.r3.timer);
    });
  },

  r3Answer(kind: 'correct' | 'pass') {
    mutate((d) => {
      const team = d.r3.teams[d.r3.current];
      if (!team || d.r3.phase !== 'playing' || !d.r3.timer.running) return;
      const word = team.words[team.cursor];
      if (!word) return;
      team.results.push({ word, result: kind });
      team.cursor += 1;
      d.r3.lastEvent = { kind, at: Date.now() };
      // sequence exhausted: freeze the clock, the host decides (reserve word or end)
      if (team.cursor >= team.words.length) d.r3.timer = pauseTimer(d.r3.timer);
    });
  },

  r3ToggleTimer() {
    mutate((d) => {
      const team = d.r3.teams[d.r3.current];
      if (d.r3.timer.running) {
        d.r3.timer = pauseTimer(d.r3.timer);
      } else if (team && !sequenceDone(team as Team) && d.r3.timer.remainingMs > 0) {
        d.r3.timer = startTimer(d.r3.timer);
        d.r3.interrupted = false;
      }
    });
  },

  /** Timer hit zero or host ended the session: no more points can be added. */
  r3EndSession() {
    mutate((d) => {
      const t = d.r3.timer;
      d.r3.timer = { ...t, running: false, endsAt: null, remainingMs: Math.max(0, t.running && t.endsAt ? t.endsAt - Date.now() : t.remainingMs) };
      d.r3.countdownAt = null;
      d.r3.interrupted = false;
      const team = d.r3.teams[d.r3.current];
      if (team) team.played = true;
      d.r3.phase = 'teamResult';
    });
  },

  r3TimeUp() {
    act.r3EndSession();
    mutate((d) => {
      d.r3.timer = { ...d.r3.timer, remainingMs: 0 };
    });
  },

  r3UndoLast() {
    mutate((d) => {
      const team = d.r3.teams[d.r3.current];
      if (!team || team.validated || !team.results.length) return;
      team.results.pop();
      team.cursor = Math.max(0, team.cursor - 1);
      d.r3.lastEvent = null;
    });
  },

  r3SetOverride(n: number | null) {
    mutate((d) => {
      const team = d.r3.teams[d.r3.current];
      if (team) team.correctOverride = n === null ? null : Math.max(0, Math.round(n));
    });
  },

  /**
   * "Utiliser un mot de réserve": draws one random unused reserve word.
   * mode 'replace' swaps the word at `index` (current or upcoming only), 'extra' appends it.
   * Returns the reserve word, or null when the reserve is empty / the target is invalid.
   */
  r3UseReserve(mode: 'replace' | 'extra', index?: number): string | null {
    let used: string | null = null;
    mutate((d) => {
      const team = d.r3.teams[d.r3.current];
      if (!team || team.validated) return;
      if (mode === 'replace' && (index === undefined || index < team.cursor || index >= team.words.length)) return;
      const { word, reserve } = drawReserve(d.r3.reserve as string[]);
      if (!word) return;
      d.r3.reserve = reserve;
      used = word;
      if (mode === 'replace') {
        const old = team.words[index!];
        team.burned.push(old);
        team.words[index!] = word;
        d.r3.reserveHistory.push({ at: Date.now(), teamId: team.id, teamName: team.name, word, mode, replaced: old });
      } else {
        team.words.push(word);
        d.r3.reserveHistory.push({ at: Date.now(), teamId: team.id, teamName: team.name, word, mode });
      }
    });
    return used;
  },

  /** Technical issue: burns the team's whole sequence and gives it a fresh one from the reserve. */
  r3RestartSequence(): boolean {
    let ok = false;
    mutate((d) => {
      const team = d.r3.teams[d.r3.current];
      const n = d.settings.headphone.wordsPerTeam;
      if (!team || team.validated || d.r3.reserve.length < n || d.r3.phase === 'playing') return;
      let reserve = d.r3.reserve as string[];
      const fresh: string[] = [];
      for (let i = 0; i < n; i++) {
        const r = drawReserve(reserve);
        reserve = r.reserve;
        fresh.push(r.word!);
      }
      const now = Date.now();
      team.words.forEach((old, i) =>
        d.r3.reserveHistory.push({ at: now, teamId: team.id, teamName: team.name, word: fresh[i] ?? '', mode: 'restart', replaced: old }),
      );
      team.burned.push(...team.words);
      team.words = fresh;
      team.cursor = 0;
      team.results = [];
      team.correctOverride = null;
      team.played = false;
      d.r3.reserve = reserve;
      d.r3.timer = makeTimer(d.settings.headphone.durationSec);
      d.r3.phase = 'ready';
      ok = true;
    });
    return ok;
  },

  /** Adds brand-new words to the Stock d'imprévus after allocation. Returns how many were accepted. */
  r3AddToReserve(words: string[]): number {
    let added = 0;
    mutate((d) => {
      const taken = new Set(
        [...d.r3.teams.flatMap((t) => [...t.words, ...t.burned]), ...d.r3.reserve].map((w) => wordKey(w)),
      );
      for (const raw of words) {
        const w = raw.trim();
        if (!w || taken.has(wordKey(w))) continue;
        taken.add(wordKey(w));
        d.r3.reserve.push(w);
        added++;
      }
    });
    return added;
  },

  /** Go to the next team that still has to play, or to the round results. */
  r3Next() {
    mutate((d) => {
      const next = d.r3.teams.findIndex((t) => !t.validated);
      if (next === -1) d.r3.phase = 'results';
      else {
        d.r3.current = next;
        d.r3.phase = d.r3.teams[next].played ? 'teamResult' : 'ready';
      }
    });
  },

  r3ValidateTeam() {
    mutate((d) => {
      const team = d.r3.teams[d.r3.current];
      if (!team) return;
      snapshot(d);
      team.validated = true;
      team.played = true;
      applyRound(d, 'r3', computeR3Scores(d.r3.teams as Team[], d.settings as Settings));
      const next = d.r3.teams.findIndex((t) => !t.validated);
      d.r3.timer = makeTimer(d.settings.headphone.durationSec);
      if (next === -1) {
        d.r3.phase = 'results';
      } else {
        d.r3.current = next;
        d.r3.phase = 'ready';
      }
    });
  },

  // Podium ----------------------------------------------------
  podiumOpen() {
    mutate((d) => {
      d.stage = 'podium';
      d.podium = { step: 0, at: Date.now() };
    });
  },

  podiumStep(step: number) {
    mutate((d) => {
      d.podium = { step, at: Date.now() };
    });
  },
};

// ── internal helpers (operate on drafts) ───────────────────

function continueOrEnd(d: Draft<GameState>, all: string[]) {
  const r = d.r2.rounds[d.r2.current];
  if (!r) return;
  const reason = checkRoundEnd(r as GameState['r2']['rounds'][number], all, d.settings as Settings);
  if (reason) {
    r.endReason = reason;
    d.r2.phase = 'roundEnd';
  } else {
    r.speakingOrder = makeSpeakingOrder(r as GameState['r2']['rounds'][number], all);
    r.speakerIndex = 0;
    d.r2.phase = 'clues';
  }
  d.r2.cueAt = Date.now();
}

export function exportState(): GameState {
  return useGame.getState();
}
