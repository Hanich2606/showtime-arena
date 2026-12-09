import { describe, expect, it } from 'vitest';
import { assignRoles, checkRoundEnd, newRound } from '../src/engine/mrwhite';
import { computeMWRoundPoints, computeR1Scores, rankParticipants, roleHolder } from '../src/engine/scoring';
import { defaultSettings } from '../src/engine/store';
import type { MWRound, Participant } from '../src/engine/types';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

describe('Mr White roles', () => {
  it.each([3, 4, 8, 15])('%i players: exactly one Mr White and one Undercover', (n) => {
    for (let k = 0; k < 50; k++) {
      const roles = Object.values(assignRoles(ids(n), []));
      expect(roles.filter((r) => r === 'mrwhite')).toHaveLength(1);
      expect(roles.filter((r) => r === 'undercover')).toHaveLength(1);
      expect(roles.filter((r) => r === 'civilian')).toHaveLength(n - 2);
    }
  });

  it('with 6+ players nobody gets a special role twice over 3 rounds', () => {
    const pair = { civilian: 'Amortissement', undercover: 'Provisions' };
    for (let k = 0; k < 100; k++) {
      const rounds: MWRound[] = [];
      for (let r = 0; r < 3; r++) rounds.push(newRound(pair, ids(6), rounds));
      const specials = rounds.flatMap((r) => [roleHolder(r, 'mrwhite'), roleHolder(r, 'undercover')]);
      expect(new Set(specials).size).toBe(6);
    }
  });

  it('with 4 players nobody keeps the same special role in consecutive rounds', () => {
    const pair = { civilian: 'TikTok', undercover: 'LinkedIn' };
    for (let k = 0; k < 100; k++) {
      const r1 = newRound(pair, ids(4), []);
      const r2 = newRound(pair, ids(4), [r1]);
      expect(roleHolder(r2, 'mrwhite')).not.toBe(roleHolder(r1, 'mrwhite'));
      expect(roleHolder(r2, 'undercover')).not.toBe(roleHolder(r1, 'undercover'));
    }
  });
});

describe('Mr White secret scoring', () => {
  const settings = defaultSettings();
  const base = (): MWRound => ({
    words: { civilian: 'Cabinet', undercover: 'Entreprise' },
    roles: { a: 'mrwhite', b: 'undercover', c: 'civilian', d: 'civilian', e: 'civilian' },
    revealed: [],
    speakingOrder: [],
    speakerIndex: 0,
    turns: [],
    guess: null,
    endReason: null,
    validated: true,
  });

  it('civilian voters who caught the undercover get +15, survivors get +10', () => {
    const r = base();
    r.turns.push({ votes: { c: 'b', d: 'b', e: 'c', a: 'b', b: 'c' }, eliminatedId: 'b' });
    const pts = computeMWRoundPoints(r, settings);
    expect(pts).toEqual({ c: 15, d: 15, a: 10 }); // a = Mr White survived
    expect(checkRoundEnd(r, ['a', 'b', 'c', 'd', 'e'], settings)).toBeNull();
  });

  it('Mr White eliminated but guesses: +20 guess, civilians +20, round ends', () => {
    const r = base();
    r.turns.push({ votes: {}, eliminatedId: 'a' });
    r.guess = { text: 'Cabinet', correct: true };
    const pts = computeMWRoundPoints(r, settings);
    expect(pts).toEqual({ c: 20, d: 20, e: 20, a: 20, b: 10 });
    expect(checkRoundEnd(r, ['a', 'b', 'c', 'd', 'e'], settings)).toBe('mrwhite-guessed');
  });

  it('innocent eliminated gives no bonus', () => {
    const r = base();
    r.turns.push({ votes: { a: 'c' }, eliminatedId: 'c' });
    expect(computeMWRoundPoints(r, settings)).toEqual({ a: 10, b: 10 });
  });
});

describe('Kahoot & ranking', () => {
  it('maps positions to the default table, 8th and below = 10', () => {
    const s = computeR1Scores(ids(10), [100, 80, 60, 50, 40, 30, 20, 10]);
    expect(Object.values(s)).toEqual([100, 80, 60, 50, 40, 30, 20, 10, 10, 10]);
  });

  it('ties share a rank', () => {
    const mk = (id: string, r1: number): Participant => ({ id, name: id, scores: { r1, r2: 0, r3: 0 }, adjustment: 0 });
    const ranked = rankParticipants([mk('a', 50), mk('b', 80), mk('c', 50), mk('d', 10)]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 2, 4]);
  });
});
