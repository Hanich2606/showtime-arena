import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  allocateWords, drawReserve, findDuplicates, planAllocation, randomTeams, wordKey, wordPool,
} from '../src/engine/headphone';
import { DEFAULT_CATEGORIES } from '../src/engine/words';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const POOL = wordPool(DEFAULT_CATEGORIES);

describe('word database', () => {
  it('contains exactly the 110 unique predefined words', () => {
    expect(POOL).toHaveLength(110);
    expect(new Set(POOL.map(wordKey)).size).toBe(110);
    for (const w of ['TikTok', 'Commissaire aux comptes', "Fil d'actualité", 'Crédit fournisseur', 'Retraite', 'Deadline']) {
      expect(POOL).toContain(w);
    }
  });
});

describe('allocation plan by participant count', () => {
  const cases: [number, number, number, boolean, number][] = [
    // participants, teams, required, ok, reserve-or-shortfall
    [10, 5, 50, true, 60],
    [20, 10, 100, true, 10],
    [22, 11, 110, true, 0],
    [23, 12, 120, false, 10], // odd: last team = 1 player + guest
    [24, 12, 120, false, 10],
    [30, 15, 150, false, 40],
    [3, 2, 20, true, 90],
  ];
  it.each(cases)('%i participants', (n, teams, required, ok, x) => {
    const plan = planAllocation(n, 10, DEFAULT_CATEGORIES);
    expect(plan.teams).toBe(teams);
    expect(plan.required).toBe(required);
    expect(plan.ok).toBe(ok);
    if (ok) expect(plan.reserve).toBe(x);
    else expect(plan.shortfall).toBe(x);
  });
});

describe('allocateWords', () => {
  it.each([4, 10, 20, 21, 22])('%i participants: 10 unique words per team, rest in reserve', (n) => {
    const teams = randomTeams(ids(n));
    const res = allocateWords(teams, POOL, 10);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    for (const t of res.teams) expect(t.words).toHaveLength(10);
    expect(findDuplicates(res.teams, res.reserve)).toEqual([]);
    expect(res.reserve.length + res.teams.length * 10).toBe(110);
    // reserve words never appear in a team sequence
    const inTeams = new Set(res.teams.flatMap((t) => t.words));
    expect(res.reserve.some((w) => inTeams.has(w))).toBe(false);
  });

  it('refuses (never duplicates) when teams exceed the database', () => {
    const res = allocateWords(randomTeams(ids(24)), POOL, 10);
    expect(res).toEqual({ ok: false, required: 120, available: 110, shortfall: 10 });
  });

  it('is randomized between runs', () => {
    const a = allocateWords(randomTeams(ids(10)), POOL, 10);
    const b = allocateWords(randomTeams(ids(10)), POOL, 10);
    if (!a.ok || !b.ok) throw new Error('allocation failed');
    expect(a.teams.flatMap((t) => t.words).join()).not.toBe(b.teams.flatMap((t) => t.words).join());
  });

  it('drawReserve consumes one word', () => {
    const { word, reserve } = drawReserve(['A', 'B', 'C']);
    expect(reserve).toHaveLength(2);
    expect(reserve).not.toContain(word);
    expect(drawReserve([]).word).toBeNull();
  });
});

// ── Store-level integration: full Round 3 flow ─────────────

async function freshStore() {
  vi.resetModules();
  return import('../src/engine/store');
}

describe('Round 3 store flow', () => {
  beforeEach(() => localStorage.clear());

  it('locks words, plays a session with reserve operations, scores both players', async () => {
    const { act, useGame } = await freshStore();
    act.startCompetition({ title: 'T', subtitle: '', logo: null, soundEnabled: false, names: ids(10).map((name) => ({ name })) });
    act.r3RandomTeams();
    expect(act.r3AllocateAndLock()).toBe(true);
    let s = useGame.getState();
    expect(s.r3.reserve).toHaveLength(60);
    const before = s.r3.teams.map((t) => [...t.words]);

    // session
    act.r3Countdown();
    act.r3Go();
    act.r3Answer('correct');
    act.r3Answer('pass');
    act.r3Answer('correct');
    s = useGame.getState();
    expect(s.r3.teams[0].cursor).toBe(3);

    // replace current word + add an extra word: both from the reserve, both logged
    const old = s.r3.teams[0].words[3];
    const rep = act.r3UseReserve('replace', 3)!;
    expect(rep).toBeTruthy();
    const extra = act.r3UseReserve('extra')!;
    s = useGame.getState();
    expect(s.r3.teams[0].words[3]).toBe(rep);
    expect(s.r3.teams[0].burned).toContain(old);
    expect(s.r3.teams[0].words).toHaveLength(11);
    expect(s.r3.teams[0].words[10]).toBe(extra);
    expect(s.r3.reserve).toHaveLength(58);
    expect(s.r3.reserveHistory.map((h) => h.mode)).toEqual(['replace', 'extra']);
    expect(findDuplicates(s.r3.teams, s.r3.reserve)).toEqual([]);

    // other teams' sequences never changed
    s.r3.teams.slice(1).forEach((t, i) => expect(t.words).toEqual(before[i + 1]));

    // time up → no more points
    act.r3TimeUp();
    act.r3Answer('correct');
    s = useGame.getState();
    expect(s.r3.phase).toBe('teamResult');
    expect(s.r3.teams[0].results.filter((r) => r.result === 'correct')).toHaveLength(2);

    // a finished team can't replay
    act.r3Countdown();
    expect(useGame.getState().r3.phase).toBe('teamResult');

    act.r3ValidateTeam();
    s = useGame.getState();
    for (const id of s.r3.teams[0].members) expect(s.participants.find((p) => p.id === id)!.scores.r3).toBe(20);
    expect(s.r3.current).toBe(1);
    expect(s.r3.phase).toBe('ready');
  });

  it('refuses to lock when words are missing (24 participants)', async () => {
    const { act, useGame } = await freshStore();
    act.startCompetition({ title: 'T', subtitle: '', logo: null, soundEnabled: false, names: ids(24).map((name) => ({ name })) });
    act.r3RandomTeams();
    expect(act.r3AllocateAndLock()).toBe(false);
    expect(useGame.getState().r3.allocated).toBe(false);
    expect(useGame.getState().r3.teams.every((t) => t.words.length === 0)).toBe(true);
  });

  it('works with 24 participants once enough words are added', async () => {
    const { act, useGame } = await freshStore();
    act.startCompetition({ title: 'T', subtitle: '', logo: null, soundEnabled: false, names: ids(24).map((name) => ({ name })) });
    act.updateSettings((s) => void s.headphone.categories.push({ id: 'x', name: 'Extra', emoji: '+', enabled: true, words: Array.from({ length: 15 }, (_, i) => `Mot extra ${i}`) }));
    act.r3RandomTeams();
    expect(act.r3AllocateAndLock()).toBe(true);
    const s = useGame.getState();
    expect(s.r3.teams).toHaveLength(12);
    expect(s.r3.reserve).toHaveLength(5);
    expect(findDuplicates(s.r3.teams, s.r3.reserve)).toEqual([]);
  });

  it('persists allocations and freezes a live session across a refresh', async () => {
    let mod = await freshStore();
    mod.act.startCompetition({ title: 'T', subtitle: '', logo: null, soundEnabled: false, names: ids(6).map((name) => ({ name })) });
    mod.act.r3RandomTeams();
    mod.act.r3AllocateAndLock();
    mod.act.r3Countdown();
    mod.act.r3Go();
    mod.act.r3Answer('correct');
    const words = mod.useGame.getState().r3.teams.map((t) => t.words);
    await new Promise((r) => setTimeout(r, 20)); // let the debounced save run

    mod = await freshStore(); // simulate a page refresh
    const s = mod.useGame.getState();
    expect(s.r3.teams.map((t) => t.words)).toEqual(words);
    expect(s.r3.timer.running).toBe(false);
    expect(s.r3.interrupted).toBe(true);
    expect(s.r3.teams[0].cursor).toBe(1);
    expect(s.r3.timer.remainingMs).toBeGreaterThan(80_000);

    mod.act.r3ToggleTimer(); // host resumes
    expect(mod.useGame.getState().r3.timer.running).toBe(true);
  });

  it('restart sequence burns the old words and draws 10 fresh reserve words', async () => {
    const { act, useGame } = await freshStore();
    act.startCompetition({ title: 'T', subtitle: '', logo: null, soundEnabled: false, names: ids(10).map((name) => ({ name })) });
    act.r3RandomTeams();
    act.r3AllocateAndLock();
    const old = [...useGame.getState().r3.teams[0].words];
    expect(act.r3RestartSequence()).toBe(true);
    const s = useGame.getState();
    expect(s.r3.teams[0].words).toHaveLength(10);
    expect(s.r3.teams[0].words.some((w) => old.includes(w))).toBe(false);
    expect(s.r3.reserve).toHaveLength(50);
    expect(findDuplicates(s.r3.teams, s.r3.reserve)).toEqual([]);
  });
});
