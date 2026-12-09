// ─────────────────────────────────────────────────────────────
//  Headphone challenge logic — teams, locked word allocation and
//  the "Stock d'imprévus" reserve. Pure functions only.
// ─────────────────────────────────────────────────────────────
import type { Team, WordCategory } from './types';
import { randomInt, shuffle, uid } from './utils';

export const wordKey = (w: string) => w.trim().toLocaleLowerCase('fr');

export function emptyTeam(members: string[], name: string): Team {
  return {
    id: uid('t_'),
    name,
    members,
    words: [],
    cursor: 0,
    burned: [],
    played: false,
    validated: false,
    results: [],
    correctOverride: null,
  };
}

/** Teams of two. With an odd count, the last team has one player + a non-scoring guest. */
export function teamCount(participants: number): number {
  return Math.ceil(participants / 2);
}

/** Random pairs. */
export function randomTeams(ids: string[]): Team[] {
  const s = shuffle(ids);
  const teams: Team[] = [];
  for (let i = 0; i < s.length; i += 2) teams.push(emptyTeam(s.slice(i, i + 2), `Team ${teams.length + 1}`));
  return teams;
}

/** Deduplicated main database (enabled categories only, case/accent-sensitive trim). */
export function wordPool(categories: WordCategory[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of categories) {
    if (!c.enabled) continue;
    for (const w of c.words) {
      const k = wordKey(w);
      if (k && !seen.has(k)) {
        seen.add(k);
        out.push(w.trim());
      }
    }
  }
  return out;
}

export interface AllocationPlan {
  participants: number;
  teams: number;
  wordsPerTeam: number;
  required: number;
  available: number;
  /** Words left for the Stock d'imprévus after the main allocation. */
  reserve: number;
  /** Missing words when the database is too small (0 when OK). */
  shortfall: number;
  ok: boolean;
}

export function planAllocation(participants: number, wordsPerTeam: number, categories: WordCategory[], teams?: number): AllocationPlan {
  const t = teams ?? teamCount(participants);
  const available = wordPool(categories).length;
  const required = t * wordsPerTeam;
  const shortfall = Math.max(0, required - available);
  return {
    participants,
    teams: t,
    wordsPerTeam,
    required,
    available,
    reserve: Math.max(0, available - required),
    shortfall,
    ok: shortfall === 0 && t > 0,
  };
}

export type AllocationResult =
  | { ok: true; teams: Team[]; reserve: string[] }
  | { ok: false; required: number; available: number; shortfall: number };

/**
 * Shuffles the database and locks exactly `wordsPerTeam` unique words per team.
 * Every leftover word goes to the reserve. Never duplicates — fails instead.
 */
export function allocateWords(teams: Team[], pool: string[], wordsPerTeam: number): AllocationResult {
  const required = teams.length * wordsPerTeam;
  if (pool.length < required) {
    return { ok: false, required, available: pool.length, shortfall: required - pool.length };
  }
  const deck = shuffle(pool);
  const out = teams.map((t, i) => ({
    ...t,
    words: deck.slice(i * wordsPerTeam, (i + 1) * wordsPerTeam),
    cursor: 0,
    burned: [],
    results: [],
    played: false,
    validated: false,
    correctOverride: null,
  }));
  return { ok: true, teams: out, reserve: deck.slice(required) };
}

/** Random reserve word, removed from the reserve. */
export function drawReserve(reserve: string[]): { word: string | null; reserve: string[] } {
  if (!reserve.length) return { word: null, reserve };
  const i = randomInt(reserve.length);
  const rest = reserve.slice();
  const [word] = rest.splice(i, 1);
  return { word, reserve: rest };
}

export function currentWord(team: Team | undefined): string | null {
  if (!team) return null;
  return team.words[team.cursor] ?? null;
}

export function sequenceDone(team: Team): boolean {
  return team.cursor >= team.words.length;
}

/** Words of a team that can still be replaced (current + upcoming). */
export function replaceableIndexes(team: Team): number[] {
  const out: number[] = [];
  for (let i = team.cursor; i < team.words.length; i++) out.push(i);
  return out;
}

/** Integrity check: no word may appear twice across sequences, burned words and the reserve. */
export function findDuplicates(teams: Team[], reserve: string[]): string[] {
  const seen = new Map<string, number>();
  const all = [...teams.flatMap((t) => [...t.words, ...t.burned]), ...reserve];
  for (const w of all) seen.set(wordKey(w), (seen.get(wordKey(w)) ?? 0) + 1);
  return [...seen.entries()].filter(([, n]) => n > 1).map(([w]) => w);
}

export function categoryOf(word: string, categories: WordCategory[]): WordCategory | undefined {
  const k = wordKey(word);
  return categories.find((c) => c.words.some((w) => wordKey(w) === k));
}
