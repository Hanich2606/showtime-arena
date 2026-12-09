// ─────────────────────────────────────────────────────────────
//  Mr White game logic — role assignment, turn order, round end.
// ─────────────────────────────────────────────────────────────
import { aliveIds, eliminatedIds, roleHolder } from './scoring';
import type { MWRound, Role, RoundEndReason, Settings, VotingTurn, WordPair } from './types';
import { pick, shuffle } from './utils';

export const MIN_MW_PLAYERS = 3;

/**
 * Fair, unpredictable role assignment.
 * Exactly one Mr White and one Undercover; everybody else is a Civilian.
 * Nobody keeps a special role from a previous round — when the group is large
 * enough, nobody gets a special role twice in the whole game.
 */
export function assignRoles(ids: string[], previous: MWRound[]): Record<string, Role> {
  if (ids.length < MIN_MW_PLAYERS) throw new Error('Mr White needs at least 3 players');

  const prevMW = previous.map((r) => roleHolder(r, 'mrwhite')).filter(Boolean) as string[];
  const prevUC = previous.map((r) => roleHolder(r, 'undercover')).filter(Boolean) as string[];
  const everSpecial = new Set([...prevMW, ...prevUC]);
  const last = previous[previous.length - 1];
  const lastSpecial = new Set(
    last ? ([roleHolder(last, 'mrwhite'), roleHolder(last, 'undercover')].filter(Boolean) as string[]) : [],
  );

  // Progressive relaxation of constraints, from strictest to loosest.
  const pools: string[][] = [
    ids.filter((id) => !everSpecial.has(id)),
    ids.filter((id) => !lastSpecial.has(id)),
    ids.filter((id) => !prevMW.includes(id)),
    ids,
  ];

  let mw = '';
  let uc = '';
  for (const pool of pools) {
    if (pool.length >= 2) {
      const s = shuffle(pool);
      mw = s[0];
      uc = s[1];
      break;
    }
  }
  if (!mw) {
    const s = shuffle(ids);
    mw = s[0];
    uc = s[1];
  }

  const roles: Record<string, Role> = {};
  for (const id of ids) roles[id] = 'civilian';
  roles[mw] = 'mrwhite';
  roles[uc] = 'undercover';
  return roles;
}

/** Random speaking order; by tradition Mr White never speaks first. */
export function makeSpeakingOrder(round: MWRound, allIds: string[]): string[] {
  const alive = shuffle(aliveIds(round, allIds));
  if (alive.length > 1 && round.roles[alive[0]] === 'mrwhite') {
    const swap = 1 + Math.floor(Math.random() * (alive.length - 1));
    [alive[0], alive[swap]] = [alive[swap], alive[0]];
  }
  return alive;
}

export function newRound(words: WordPair, ids: string[], previous: MWRound[]): MWRound {
  const roles = assignRoles(ids, previous);
  const round: MWRound = {
    words: { ...words },
    roles,
    revealed: [],
    speakingOrder: [],
    speakerIndex: 0,
    turns: [],
    guess: null,
    endReason: null,
    validated: false,
  };
  round.speakingOrder = makeSpeakingOrder(round, ids);
  return round;
}

export function tally(turn: VotingTurn): { id: string; count: number }[] {
  const counts: Record<string, number> = {};
  for (const target of Object.values(turn.votes)) counts[target] = (counts[target] ?? 0) + 1;
  return Object.entries(counts)
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count);
}

/** Ids that share the highest vote count. */
export function topVoted(turn: VotingTurn): string[] {
  const t = tally(turn);
  if (!t.length) return [];
  return t.filter((x) => x.count === t[0].count).map((x) => x.id);
}

/** Automatic end-of-round detection after an elimination / Mr White guess. */
export function checkRoundEnd(round: MWRound, allIds: string[], settings: Settings): RoundEndReason | null {
  if (round.guess?.correct) return 'mrwhite-guessed';
  const out = new Set(eliminatedIds(round));
  const uc = roleHolder(round, 'undercover');
  const mw = roleHolder(round, 'mrwhite');
  if (uc && mw && out.has(uc) && out.has(mw)) return 'civilians-win';
  if (aliveIds(round, allIds).length <= 2) return 'last-two';
  const max = settings.mrWhite.maxVotingTurns;
  if (max > 0 && round.turns.filter((t) => t.eliminatedId).length >= max) return 'turn-limit';
  return null;
}

export const END_REASON_LABEL: Record<RoundEndReason, string> = {
  'civilians-win': 'Both impostors were unmasked',
  'mrwhite-guessed': 'Mr White cracked the secret word',
  'last-two': 'Only two players remain',
  'turn-limit': 'Voting turn limit reached',
  'host-ended': 'Round closed by the host',
};

export const ROLE_LABEL: Record<Role, string> = {
  civilian: 'Civilian',
  undercover: 'Undercover',
  mrwhite: 'Mr White',
};

export function randomPairs(pool: WordPair[], n: number, avoid: WordPair[] = []): WordPair[] {
  const avoidKey = new Set(avoid.map((p) => p.civilian.toLowerCase()));
  const candidates = shuffle(pool.filter((p) => !avoidKey.has(p.civilian.toLowerCase())));
  const out = candidates.slice(0, n);
  while (out.length < n) out.push(pick(pool));
  return out.map((p) => ({ ...p }));
}
