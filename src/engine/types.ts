// ─────────────────────────────────────────────────────────────
//  Core domain types for the competition engine
// ─────────────────────────────────────────────────────────────

export type Stage = 'welcome' | 'setup' | 'hub' | 'r1' | 'r2' | 'r3' | 'leaderboard' | 'podium';

export type RoundKey = 'r1' | 'r2' | 'r3';

export interface Participant {
  id: string;
  name: string;
  scores: Record<RoundKey, number>;
  /** Manual host correction, added to the total. */
  adjustment: number;
}

export interface TimerState {
  running: boolean;
  /** Epoch ms when the timer reaches 0 (only meaningful while running). */
  endsAt: number | null;
  /** Remaining ms when paused / not started. */
  remainingMs: number;
  durationMs: number;
}

// ── Settings ────────────────────────────────────────────────

export interface MrWhitePoints {
  undercoverSurvives: number;
  mrWhiteSurvives: number;
  civilianFindsUndercover: number;
  civilianFindsMrWhite: number;
  mrWhiteGuess: number;
}

export interface MrWhiteSettings {
  points: MrWhitePoints;
  /** Announce the role of an eliminated player on the public screen. */
  revealRoleOnElimination: boolean;
  /**
   * false (classic): Civilians & Undercover only see a word, they don't know which side they're on.
   * true: everybody sees their role name too.
   */
  showRoleNamesToPlayers: boolean;
  discussionSeconds: number;
  /** 0 = unlimited voting turns per round. */
  maxVotingTurns: number;
}

export interface WordCategory {
  id: string;
  name: string;
  emoji: string;
  enabled: boolean;
  words: string[];
}

export interface HeadphoneSettings {
  durationSec: number;
  pointsPerCorrect: number;
  pointsPerPass: number;
  /** Words locked to each team before the round starts. */
  wordsPerTeam: number;
  showWordOnPublic: boolean;
  categories: WordCategory[];
}

export interface Settings {
  title: string;
  subtitle: string;
  logo: string | null;
  soundEnabled: boolean;
  /** Index 0 = 1st place. The last value applies to every rank beyond the table. */
  kahootPoints: number[];
  mrWhite: MrWhiteSettings;
  headphone: HeadphoneSettings;
}

// ── Round 1: Kahoot ─────────────────────────────────────────

export type R1Phase = 'intro' | 'countdown' | 'entry' | 'results';

export interface R1State {
  phase: R1Phase;
  /** Participant ids ordered by Kahoot position (index 0 = 1st). */
  ranking: string[];
  validated: boolean;
  countdownAt: number | null;
}

// ── Round 2: Mr White ───────────────────────────────────────

export type Role = 'civilian' | 'undercover' | 'mrwhite';

export type MWPhase =
  | 'setup'
  | 'intro'
  | 'assign'
  | 'reveal'
  | 'clues'
  | 'discussion'
  | 'voting'
  | 'elimination'
  | 'guess'
  | 'roundEnd'
  | 'final'
  | 'done';

export interface WordPair {
  civilian: string;
  undercover: string;
}

export interface VotingTurn {
  /** voterId -> targetId (optional, host may skip detailed votes) */
  votes: Record<string, string>;
  eliminatedId: string | null;
}

export type RoundEndReason =
  | 'civilians-win'
  | 'mrwhite-guessed'
  | 'last-two'
  | 'turn-limit'
  | 'host-ended';

export interface MWRound {
  words: WordPair;
  roles: Record<string, Role>;
  /** Players who confirmed they saw their secret. */
  revealed: string[];
  speakingOrder: string[];
  speakerIndex: number;
  turns: VotingTurn[];
  guess: { text: string; correct: boolean } | null;
  endReason: RoundEndReason | null;
  validated: boolean;
}

export interface R2State {
  phase: MWPhase;
  wordPairs: WordPair[];
  rounds: MWRound[];
  current: number;
  timer: TimerState;
  /** Timestamp used to sync the suspense animation across screens. */
  cueAt: number | null;
  applied: boolean;
}

// ── Round 3: Headphones ─────────────────────────────────────

export type R3Phase = 'intro' | 'teams' | 'ready' | 'playing' | 'teamResult' | 'results';

export interface WordResult {
  word: string;
  result: 'correct' | 'pass';
}

export interface Team {
  id: string;
  name: string;
  /** 1 or 2 participant ids. A team of 1 plays with a non-scoring guest. */
  members: string[];
  /** Word sequence locked before the round starts (main allocation + reserve words added by the host). */
  words: string[];
  /** Index of the word currently shown to the clue-giver. */
  cursor: number;
  /** Words removed from the sequence by a host replacement (never reused). */
  burned: string[];
  played: boolean;
  validated: boolean;
  results: WordResult[];
  /** Manual correction to the number of correct answers (host review). */
  correctOverride: number | null;
}

export type ReserveMode = 'replace' | 'extra' | 'restart';

export interface ReserveEvent {
  at: number;
  teamId: string;
  teamName: string;
  word: string;
  mode: ReserveMode;
  /** The word that was taken out of the sequence (replace / restart). */
  replaced?: string;
}

export interface R3State {
  phase: R3Phase;
  teams: Team[];
  current: number;
  timer: TimerState;
  /** True once the teams are locked and every team has its word sequence. */
  allocated: boolean;
  /** "Stock d'imprévus": unused words, host-only, never part of a normal sequence. */
  reserve: string[];
  reserveHistory: ReserveEvent[];
  /** The page was closed/refreshed during a live session — the host must resume it. */
  interrupted: boolean;
  lastEvent: { kind: 'correct' | 'pass'; at: number } | null;
  countdownAt: number | null;
}

// ── Podium ──────────────────────────────────────────────────

/** 0 dark intro · 1 countdown · 2 third · 3 second · 4 winner · 5 finale */
export interface PodiumState {
  step: number;
  at: number;
}

export interface Snapshot {
  ranks: Record<string, number>;
  totals: Record<string, number>;
  at: number;
}

export interface GameState {
  version: 1;
  stage: Stage;
  /** Where to go back when leaving the leaderboard. */
  returnStage: Stage | null;
  settings: Settings;
  participants: Participant[];
  r1: R1State;
  r2: R2State;
  r3: R3State;
  podium: PodiumState;
  /** Ranking before the last official score update (for movement animations). */
  snapshot: Snapshot | null;
  paused: boolean;
  pausedTimers: ('r2' | 'r3')[];
  startedAt: number | null;
}
