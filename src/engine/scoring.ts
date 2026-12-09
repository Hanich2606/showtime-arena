// ─────────────────────────────────────────────────────────────
//  Scoring engine — pure functions, no side effects.
// ─────────────────────────────────────────────────────────────
import type { MWRound, Participant, R2State, Settings, Snapshot, Team } from './types';

export const DEFAULT_KAHOOT_POINTS = [100, 80, 60, 50, 40, 30, 20, 10];

/** Points for a Kahoot position (1-based). The last table value covers every rank beyond the table. */
export function kahootPointsFor(rank: number, table: number[]): number {
  if (!table.length || rank < 1) return 0;
  return table[Math.min(rank, table.length) - 1] ?? 0;
}

export function computeR1Scores(ranking: string[], table: number[]): Record<string, number> {
  const out: Record<string, number> = {};
  ranking.forEach((id, i) => (out[id] = kahootPointsFor(i + 1, table)));
  return out;
}

// ── Mr White ────────────────────────────────────────────────

export function eliminatedIds(round: MWRound): string[] {
  return round.turns.map((t) => t.eliminatedId).filter((x): x is string => !!x);
}

export function aliveIds(round: MWRound, allIds: string[]): string[] {
  const out = new Set(eliminatedIds(round));
  return allIds.filter((id) => !out.has(id) && round.roles[id]);
}

export function roleHolder(round: MWRound, role: 'undercover' | 'mrwhite'): string | null {
  return Object.keys(round.roles).find((id) => round.roles[id] === role) ?? null;
}

/**
 * Secret per-player points earned in one Mr White round.
 * Civilians earn the "identify" bonus when they voted for the impostor on the turn the
 * impostor was eliminated. If the host skipped detailed votes for that turn, every
 * civilian still in play on that turn receives the bonus.
 */
export function computeMWRoundPoints(round: MWRound, settings: Settings): Record<string, number> {
  const pts = settings.mrWhite.points;
  const out: Record<string, number> = {};
  const add = (id: string, n: number) => (out[id] = (out[id] ?? 0) + n);
  const ids = Object.keys(round.roles);
  const civilians = ids.filter((id) => round.roles[id] === 'civilian');
  const eliminatedBefore = new Set<string>();

  for (const turn of round.turns) {
    const target = turn.eliminatedId;
    if (target) {
      const role = round.roles[target];
      if (role === 'undercover' || role === 'mrwhite') {
        const bonus = role === 'undercover' ? pts.civilianFindsUndercover : pts.civilianFindsMrWhite;
        const hasVotes = Object.keys(turn.votes).length > 0;
        const eligible = civilians.filter((c) => !eliminatedBefore.has(c));
        for (const c of eligible) {
          if (!hasVotes || turn.votes[c] === target) add(c, bonus);
        }
      }
      eliminatedBefore.add(target);
    }
  }

  const uc = roleHolder(round, 'undercover');
  const mw = roleHolder(round, 'mrwhite');
  if (uc && !eliminatedBefore.has(uc)) add(uc, pts.undercoverSurvives);
  if (mw && !eliminatedBefore.has(mw)) add(mw, pts.mrWhiteSurvives);
  if (mw && round.guess?.correct) add(mw, pts.mrWhiteGuess);
  return out;
}

/** Sum of validated Mr White rounds — kept secret until the host applies them. */
export function computeR2Totals(r2: R2State, settings: Settings): Record<string, number> {
  const out: Record<string, number> = {};
  for (const round of r2.rounds) {
    if (!round.validated) continue;
    const p = computeMWRoundPoints(round, settings);
    for (const [id, n] of Object.entries(p)) out[id] = (out[id] ?? 0) + n;
  }
  return out;
}

// ── Headphones ──────────────────────────────────────────────

export function teamCorrect(team: Team): number {
  if (team.correctOverride !== null) return team.correctOverride;
  return team.results.filter((r) => r.result === 'correct').length;
}

export function teamPasses(team: Team): number {
  return team.results.filter((r) => r.result === 'pass').length;
}

/** Points awarded to EACH member of the team. */
export function teamPointsPerPlayer(team: Team, settings: Settings): number {
  const h = settings.headphone;
  return teamCorrect(team) * h.pointsPerCorrect + teamPasses(team) * h.pointsPerPass;
}

export function computeR3Scores(teams: Team[], settings: Settings): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of teams) {
    if (!t.validated) continue;
    const p = teamPointsPerPlayer(t, settings);
    for (const id of t.members) out[id] = (out[id] ?? 0) + p;
  }
  return out;
}

// ── Totals & ranking ────────────────────────────────────────

export function totalOf(p: Participant): number {
  return p.scores.r1 + p.scores.r2 + p.scores.r3 + p.adjustment;
}

export interface Ranked {
  participant: Participant;
  total: number;
  /** Competition ranking: equal totals share the same rank (1, 2, 2, 4…). */
  rank: number;
}

export function rankBy(participants: Participant[], score: (p: Participant) => number): Ranked[] {
  const sorted = participants
    .map((p) => ({ participant: p, total: score(p) }))
    .sort((a, b) => b.total - a.total || a.participant.name.localeCompare(b.participant.name));
  let lastTotal = Number.NaN;
  let lastRank = 0;
  return sorted.map((r, i) => {
    const rank = r.total === lastTotal ? lastRank : i + 1;
    lastTotal = r.total;
    lastRank = rank;
    return { ...r, rank };
  });
}

export function rankParticipants(participants: Participant[]): Ranked[] {
  return rankBy(participants, totalOf);
}

export function takeSnapshot(participants: Participant[]): Snapshot {
  const ranks: Record<string, number> = {};
  const totals: Record<string, number> = {};
  for (const r of rankParticipants(participants)) {
    ranks[r.participant.id] = r.rank;
    totals[r.participant.id] = r.total;
  }
  return { ranks, totals, at: Date.now() };
}
