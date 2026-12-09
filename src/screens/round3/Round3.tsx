import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle, ArrowLeft, Check, CheckCircle2, Dices, Flag, Headphones, LifeBuoy, ListChecks, Lock, LockOpen, Megaphone,
  MonitorPlay, Pause, Play, RefreshCcw, Replace, Timer, Trophy, Undo2, Users, X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { confirmDialog, Modal } from '../../components/Modal';
import { Leaderboard } from '../../components/Leaderboard';
import { ROUNDS, RoundTitle, RuleCards } from '../../components/RoundIntro';
import { CountdownSplash, TimerRing, useTimer } from '../../components/Timing';
import { AnimatedNumber, Avatar, Button, HostBar, HostSecret, IS_HOST, NumberInput, cx } from '../../components/ui';
import { burst } from '../../components/confetti';
import { currentWord, findDuplicates, planAllocation, sequenceDone } from '../../engine/headphone';
import { teamCorrect, teamPasses, teamPointsPerPlayer } from '../../engine/scoring';
import { act, useGame } from '../../engine/store';
import { sfx } from '../../engine/sound';
import type { Team } from '../../engine/types';

const META = ROUNDS[2];
const PARTY = ['#a3e635', '#fb923c', '#f472b6', '#22d3ee', '#facc15'];

export function Round3() {
  const phase = useGame((s) => s.r3.phase);
  return (
    <>
      <motion.div key={phase} className="h-full" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3 }}>
        {phase === 'intro' && <Intro />}
        {phase === 'teams' && <Teams />}
        {phase === 'ready' && <Ready />}
        {phase === 'playing' && <Playing />}
        {phase === 'teamResult' && <TeamResult />}
        {phase === 'results' && <Results />}
      </motion.div>
    </>
  );
}

// ── helpers ─────────────────────────────────────────────────

function useNames() {
  const participants = useGame((s) => s.participants);
  return useMemo(() => new Map(participants.map((p) => [p.id, p.name])), [participants]);
}

function teamLabel(team: Team, names: Map<string, string>) {
  const m = team.members.map((id) => names.get(id) ?? '?');
  return m.length === 1 ? `${m[0]} + guest` : m.join(' & ');
}

function usePlan() {
  const participants = useGame((s) => s.participants.length);
  const teams = useGame((s) => s.r3.teams.length);
  const h = useGame((s) => s.settings.headphone);
  return planAllocation(participants, h.wordsPerTeam, h.categories, teams || undefined);
}

/** Pause the live clock while the host confirms something, then restore it. */
async function withClockPaused<T>(fn: () => Promise<T>): Promise<T> {
  const wasRunning = useGame.getState().r3.timer.running;
  if (wasRunning) act.r3ToggleTimer();
  try {
    return await fn();
  } finally {
    const s = useGame.getState();
    if (wasRunning && !s.r3.timer.running && s.r3.phase === 'playing') act.r3ToggleTimer();
  }
}

// ── Host statistics panel ───────────────────────────────────

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: 'warn' | 'ok' }) {
  return (
    <div className="rounded-2xl bg-black/25 px-3 py-2.5">
      <div className="text-[11px] font-semibold tracking-wider text-white/45 uppercase">{label}</div>
      <div className={cx('font-display text-xl font-black', tone === 'warn' ? 'text-rose-300' : tone === 'ok' ? 'text-lime-300' : 'text-white')}>{value}</div>
    </div>
  );
}

function WordStats() {
  const plan = usePlan();
  const r3 = useGame((s) => s.r3);
  const participants = useGame((s) => s.participants.length);
  const names = useNames();
  const team = r3.teams[r3.current];
  const allocatedMain = r3.allocated ? r3.teams.length * plan.wordsPerTeam : 0;
  const dupes = r3.allocated ? findDuplicates(r3.teams, r3.reserve) : [];
  return (
    <div className="glass rounded-3xl p-4">
      <div className="mb-3 flex items-center gap-2 font-display text-sm font-bold">
        <ListChecks size={16} className="text-lime-300" /> Word management
        {r3.allocated ? (
          <span className="ml-auto flex items-center gap-1 rounded-full bg-lime-400/15 px-2 py-0.5 text-[11px] font-bold text-lime-200"><Lock size={11} /> Locked</span>
        ) : (
          <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white/60">Not allocated</span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Participants" value={participants} />
        <Stat label="Teams" value={plan.teams} />
        <Stat label="Words required" value={plan.required} />
        <Stat label="Database" value={plan.available} tone={plan.shortfall ? 'warn' : undefined} />
        <Stat label="Main allocated" value={allocatedMain} tone={r3.allocated ? 'ok' : undefined} />
        <Stat label="Reserve left" value={r3.allocated ? r3.reserve.length : plan.reserve} tone={(r3.allocated ? r3.reserve.length : plan.reserve) === 0 ? 'warn' : undefined} />
        <Stat label="Current team" value={r3.allocated && team ? team.name.replace('Team ', '#') : '—'} />
        <Stat label="Word" value={r3.allocated && team ? `${Math.min(team.cursor + 1, team.words.length)}/${team.words.length}` : '—'} />
      </div>
      {r3.allocated && team && <div className="mt-2 truncate text-xs text-white/50">{team.name}: {teamLabel(team, names)}</div>}
      {plan.shortfall > 0 && !r3.allocated && (
        <div className="mt-3 flex gap-2 rounded-2xl border border-rose-400/40 bg-rose-500/15 p-3 text-sm text-rose-100">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>
            Not enough words: {plan.teams} teams × {plan.wordsPerTeam} = {plan.required} needed, but the database has only {plan.available}. Add at least <b>{plan.shortfall}</b> word(s) in Settings → Headphones, or lower "words per team". No duplicates will ever be generated.
          </span>
        </div>
      )}
      {dupes.length > 0 && <div className="mt-3 rounded-2xl bg-rose-500/20 p-2 text-xs text-rose-100">Integrity warning — duplicated words: {dupes.join(', ')}</div>}
    </div>
  );
}

// ── Stock d'imprévus ────────────────────────────────────────

function ReservePanel() {
  const reserve = useGame((s) => s.r3.reserve);
  const history = useGame((s) => s.r3.reserveHistory);
  return (
    <div className="glass rounded-3xl p-4">
      <div className="mb-2 flex items-center gap-2 font-display text-sm font-bold">
        <LifeBuoy size={16} className="text-orange-300" /> Stock d'imprévus
        <span className="ml-auto rounded-full bg-orange-400/15 px-2 py-0.5 text-xs font-bold text-orange-200">{reserve.length} left</span>
      </div>
      <p className="mb-3 text-xs text-white/45">Emergency words, host-only. Never part of a normal team sequence.</p>
      <HostSecret label="Reserve words">
        <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
          {reserve.map((w) => (
            <span key={w} className="rounded-lg bg-white/8 px-2 py-0.5 text-xs text-white/70">{w}</span>
          ))}
          {!reserve.length && <span className="text-xs text-white/40">Reserve is empty.</span>}
        </div>
      </HostSecret>
      {history.length > 0 && (
        <div className="mt-3 max-h-32 space-y-1 overflow-y-auto border-t border-white/10 pt-2">
          <div className="text-[11px] font-bold tracking-wider text-white/40 uppercase">Usage history</div>
          {[...history].reverse().map((h, i) => (
            <div key={i} className="text-xs text-white/60">
              <span className="text-white/35">{new Date(h.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span> · {h.teamName} ·{' '}
              {h.mode === 'extra' ? <>added <b className="text-white/85">{h.word}</b></> : <>{h.mode === 'restart' ? 'restart:' : ''} <s>{h.replaced}</s> → <b className="text-white/85">{h.word}</b></>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Dialog behind the "Utiliser un mot de réserve" button. */
function ReserveDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const r3 = useGame((s) => s.r3);
  const team = r3.teams[r3.current];
  const [mode, setMode] = useState<'replace' | 'extra'>('replace');
  const [index, setIndex] = useState<number>(team?.cursor ?? 0);
  useEffect(() => {
    if (open && team) {
      setIndex(team.cursor);
      setMode(sequenceDone(team) ? 'extra' : 'replace');
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!team) return null;
  const upcoming = team.words.map((w, i) => ({ w, i })).filter(({ i }) => i >= team.cursor);

  const apply = () => {
    const word = act.r3UseReserve(mode, mode === 'replace' ? index : undefined);
    if (word) sfx.reveal();
    else sfx.buzzer();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Utiliser un mot de réserve"
      icon={<LifeBuoy size={20} className="text-orange-300" />}
      width="max-w-xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="party" icon={<Check size={18} />} disabled={!r3.reserve.length || (mode === 'replace' && !upcoming.length)} onClick={apply}>
            Confirm — draw a reserve word
          </Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-white/60">
        A random unused word is drawn from the Stock d'imprévus ({r3.reserve.length} left) for <b>{team.name}</b>. It is consumed immediately and logged. The clock stays paused until you close this dialog.
      </p>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {(['replace', 'extra'] as const).map((m) => (
          <button
            key={m}
            disabled={m === 'replace' && !upcoming.length}
            onClick={() => setMode(m)}
            className={cx('cursor-pointer rounded-2xl border p-3 text-left transition disabled:opacity-30', mode === m ? 'border-orange-300/70 bg-orange-400/15' : 'border-white/10 bg-white/5')}
          >
            <div className="font-semibold">{m === 'replace' ? 'Replace a word' : 'Add an extra word'}</div>
            <div className="text-xs text-white/50">{m === 'replace' ? 'Swap the current or an upcoming word' : 'Append to the end of the sequence'}</div>
          </button>
        ))}
      </div>
      {mode === 'replace' && (
        <HostSecret label="Team sequence">
          <div className="grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto">
            {upcoming.map(({ w, i }) => (
              <button
                key={i}
                onClick={() => setIndex(i)}
                className={cx('flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm', index === i ? 'border-orange-300/70 bg-orange-400/15' : 'border-white/10 bg-white/5')}
              >
                <span className="w-6 text-white/40">{i + 1}</span>
                <span className="flex-1 truncate font-semibold">{w}</span>
                {i === team.cursor && <span className="text-[10px] font-bold text-lime-300 uppercase">now</span>}
              </button>
            ))}
          </div>
        </HostSecret>
      )}
      {!r3.reserve.length && <div className="mt-3 rounded-xl bg-rose-500/15 p-3 text-sm text-rose-100">The reserve is empty — add words in Settings → Headphones (new words only go to the reserve once allocation is locked).</div>}
    </Modal>
  );
}

// ── Intro ───────────────────────────────────────────────────

function Intro() {
  const pts = useGame((s) => s.settings.headphone.pointsPerCorrect);
  const dur = useGame((s) => s.settings.headphone.durationSec);
  const per = useGame((s) => s.settings.headphone.wordsPerTeam);
  const hasTeams = useGame((s) => s.r3.teams.length > 0);
  return (
    <div className="flex h-full items-center-safe justify-center-safe overflow-y-auto px-6 pt-20 pb-28">
      <div className="w-full max-w-6xl">
        <RoundTitle meta={META}>
          <RuleCards
            accent={META.color}
            rules={[
              { icon: <Headphones size={22} />, title: 'Teams of two', text: 'One player wears headphones blasting music. The other one gives the clues.' },
              { icon: <Timer size={22} />, title: `${dur} seconds`, text: `Each team gets ${per} secret words locked in advance. Guess as many as possible before the buzzer.` },
              { icon: <Trophy size={22} />, title: `+${pts} each`, text: 'Every word guessed earns points for both teammates. Passing costs nothing.' },
            ]}
          />
        </RoundTitle>
        {IS_HOST && <div className="mx-auto mt-8 max-w-3xl"><WordStats /></div>}
      </div>
      <HostBar>
        <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => act.goTo('hub')}>Lobby</Button>
        <Button
          variant="party"
          icon={<Users size={18} />}
          onClick={() => {
            if (!hasTeams) act.r3RandomTeams();
            act.r3Phase('teams');
          }}
        >
          Form the teams
        </Button>
      </HostBar>
    </div>
  );
}

// ── Teams ───────────────────────────────────────────────────

function Teams() {
  const teams = useGame((s) => s.r3.teams);
  const allocated = useGame((s) => s.r3.allocated);
  const names = useNames();
  const plan = usePlan();
  const [sel, setSel] = useState<string | null>(null);

  const swap = (id: string) => {
    if (allocated) return;
    if (!sel) return setSel(id);
    if (sel === id) return setSel(null);
    const next = teams.map((t) => ({ ...t, members: t.members.map((m) => (m === sel ? id : m === id ? sel : m)) }));
    act.r3SetTeams(next);
    setSel(null);
    sfx.click();
  };

  const lock = async () => {
    if (!plan.ok) {
      sfx.buzzer();
      return;
    }
    const ok = await confirmDialog({
      title: 'Lock teams & allocate words?',
      tone: 'success',
      confirmLabel: 'Lock & allocate',
      message: (
        <>
          <p>
            The database will be shuffled and each of the <b>{plan.teams}</b> teams receives exactly <b>{plan.wordsPerTeam}</b> unique words ({plan.required} in total).
          </p>
          <p className="mt-2">The remaining <b>{plan.reserve}</b> words become the Stock d'imprévus. Allocations are locked and survive page refreshes.</p>
        </>
      ),
    });
    if (!ok) return;
    if (act.r3AllocateAndLock()) {
      sfx.reveal();
      burst(PARTY, 80);
    } else sfx.buzzer();
  };

  return (
    <div className="h-full overflow-y-auto px-6 pt-24 pb-32">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 text-center">
          <div className="font-display text-sm font-semibold tracking-[0.4em] text-lime-300 uppercase">Round 3 · Headphone Challenge</div>
          <h1 className="mt-3 font-display text-[clamp(2.2rem,5vw,4.2rem)] font-black">The duos</h1>
          {IS_HOST && !allocated && <p className="mt-2 text-white/55">Click two players to swap them between teams.</p>}
        </div>
        <div className={cx('grid gap-6', IS_HOST && 'lg:grid-cols-[1fr_360px]')}>
          <div className="grid content-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {teams.map((t, i) => (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 30, rotate: i % 2 ? 2 : -2 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ delay: i * 0.06, type: 'spring', stiffness: 200, damping: 18 }}
                className="glass relative overflow-hidden rounded-3xl p-4"
              >
                <div className="absolute inset-x-0 top-0 h-1" style={{ background: PARTY[i % PARTY.length] }} />
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-display text-sm font-black" style={{ color: PARTY[i % PARTY.length] }}>{t.name}</span>
                  {allocated && <span className="flex items-center gap-1 text-xs text-white/50"><Lock size={12} /> {t.words.length} words</span>}
                </div>
                <div className="space-y-2">
                  {t.members.map((id) => (
                    <button
                      key={id}
                      disabled={!IS_HOST || allocated}
                      onClick={() => swap(id)}
                      className={cx('flex w-full items-center gap-3 rounded-2xl border p-2 text-left transition', sel === id ? 'border-lime-300 bg-lime-400/20' : 'border-white/10 bg-white/5', IS_HOST && !allocated && 'cursor-pointer hover:border-white/30')}
                    >
                      <Avatar id={id} name={names.get(id) ?? ''} size={36} />
                      <span className="font-semibold">{names.get(id)}</span>
                    </button>
                  ))}
                  {t.members.length === 1 && <div className="rounded-2xl border border-dashed border-white/15 p-2.5 text-sm text-white/45">+ guest partner (non-scoring)</div>}
                </div>
              </motion.div>
            ))}
          </div>
          {IS_HOST && (
            <div className="space-y-4">
              <WordStats />
              {allocated && <ReservePanel />}
            </div>
          )}
        </div>
      </div>
      <HostBar>
        <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => act.r3Phase('intro')}>Back</Button>
        {!allocated ? (
          <>
            <Button variant="secondary" icon={<Dices size={16} />} onClick={() => act.r3RandomTeams()}>Shuffle teams</Button>
            <Button variant="party" icon={<Lock size={18} />} onClick={lock} disabled={!plan.ok}>Lock teams & allocate words</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" icon={<LockOpen size={16} />} disabled={teams.some((t) => t.played || t.cursor > 0)} onClick={() => act.r3UnlockTeams()}>Unlock</Button>
            <Button variant="party" icon={<Play size={18} />} onClick={() => act.r3Phase('ready')}>Go to the game</Button>
          </>
        )}
      </HostBar>
    </div>
  );
}

// ── Ready (between teams) ───────────────────────────────────

function TeamList() {
  const teams = useGame((s) => s.r3.teams);
  const current = useGame((s) => s.r3.current);
  const names = useNames();
  const settings = useGame((s) => s.settings);
  return (
    <div className="glass rounded-3xl p-4">
      <div className="mb-2 font-display text-sm font-bold">Teams</div>
      <div className="max-h-[38vh] space-y-1.5 overflow-y-auto">
        {teams.map((t, i) => (
          <button
            key={t.id}
            onClick={() => act.r3SelectTeam(i)}
            className={cx('flex w-full cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition', i === current ? 'border-lime-300/60 bg-lime-400/10' : 'border-white/5 bg-white/5 hover:border-white/20')}
          >
            <span className="w-16 shrink-0 font-display text-xs font-bold text-white/60">{t.name}</span>
            <span className="flex-1 truncate">{teamLabel(t, names)}</span>
            {t.validated ? (
              <span className="font-display text-xs font-bold text-lime-300">+{teamPointsPerPlayer(t, settings)}</span>
            ) : t.played ? (
              <span className="text-[10px] font-bold text-orange-300 uppercase">review</span>
            ) : t.cursor > 0 ? (
              <span className="text-[10px] font-bold text-amber-300 uppercase">paused</span>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}

function Ready() {
  const r3 = useGame((s) => s.r3);
  const names = useNames();
  const wordsPerTeam = useGame((s) => s.settings.headphone.wordsPerTeam);
  const team = r3.teams[r3.current];
  if (!team) return null;
  const resuming = team.cursor > 0 || team.results.length > 0;
  const done = r3.teams.filter((t) => t.validated).length;

  const restart = async () => {
    const ok = await confirmDialog({
      title: `Restart ${team.name}'s word sequence?`,
      tone: 'danger',
      confirmLabel: 'Burn sequence & draw from reserve',
      message: `For technical issues only. All ${team.words.length} words of this team are discarded forever and ${wordsPerTeam} fresh words are drawn from the Stock d'imprévus (${r3.reserve.length} left). Recorded answers are cleared.`,
    });
    if (ok && !act.r3RestartSequence()) sfx.buzzer();
  };

  return (
    <div className="h-full overflow-y-auto px-6 pt-24 pb-32">
      <div className={cx('mx-auto grid max-w-7xl gap-6', IS_HOST && 'lg:grid-cols-[1fr_380px]')}>
        <div className="flex flex-col items-center justify-center text-center">
          <div className="font-display text-sm font-semibold tracking-[0.4em] text-lime-300 uppercase">
            Next up · {done + 1} / {r3.teams.length}
          </div>
          <motion.h1 key={team.id} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 14 }} className="mt-3 bg-gradient-to-r from-lime-300 via-amber-300 to-orange-400 bg-clip-text font-display text-[clamp(3rem,8vw,7rem)] font-black text-transparent">
            {team.name}
          </motion.h1>
          <div className="mt-8 flex flex-wrap justify-center gap-8">
            {team.members.map((id, i) => (
              <motion.div key={id} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 + i * 0.15 }} className="flex flex-col items-center">
                <Avatar id={id} name={names.get(id) ?? ''} size={120} />
                <div className="mt-4 text-3xl font-bold">{names.get(id)}</div>
              </motion.div>
            ))}
            {team.members.length === 1 && (
              <div className="flex flex-col items-center opacity-60">
                <div className="grid h-[120px] w-[120px] place-items-center rounded-full border-2 border-dashed border-white/30"><Users size={40} /></div>
                <div className="mt-4 text-3xl font-bold">Guest</div>
              </div>
            )}
          </div>
          <p className="mt-10 text-2xl text-white/60">Headphones on. Volume up. Clue-giver, get ready…</p>
          {IS_HOST && r3.interrupted && (
            <div className="mt-6 flex items-center gap-2 rounded-2xl border border-amber-300/40 bg-amber-400/15 px-4 py-3 text-amber-100">
              <AlertTriangle size={18} /> The previous session was interrupted — it can be resumed exactly where it stopped.
            </div>
          )}
        </div>
        {IS_HOST && (
          <div className="space-y-4">
            <WordStats />
            <TeamList />
            <ReservePanel />
          </div>
        )}
      </div>
      <HostBar>
        <Button variant="ghost" icon={<Users size={16} />} onClick={() => act.r3Phase('teams')}>Teams</Button>
        <Button variant="ghost" icon={<RefreshCcw size={16} />} disabled={team.validated || r3.reserve.length < wordsPerTeam} onClick={restart} title="Technical issue: new sequence from the reserve">
          Restart sequence
        </Button>
        <Button variant="party" size="lg" icon={<Play size={20} fill="currentColor" />} disabled={team.played} onClick={() => act.r3Countdown()}>
          {resuming ? 'Resume team session' : 'Start team session'}
        </Button>
      </HostBar>
    </div>
  );
}

// ── Live session ────────────────────────────────────────────

function Playing() {
  const r3 = useGame((s) => s.r3);
  const showWordOnPublic = useGame((s) => s.settings.headphone.showWordOnPublic);
  const names = useNames();
  const team = r3.teams[r3.current];
  const [reserveOpen, setReserveOpen] = useState<null | { resume: boolean }>(null);
  const onExpire = useCallback(() => {
    sfx.buzzer();
    act.r3TimeUp();
  }, []);
  const remaining = useTimer(r3.timer, onExpire, true);
  const word = currentWord(team);
  const correct = team ? team.results.filter((r) => r.result === 'correct').length : 0;
  const exhausted = team ? sequenceDone(team) : false;
  const live = r3.timer.running && !!word;

  const answer = useCallback((kind: 'correct' | 'pass') => {
    const s = useGame.getState().r3;
    const t = s.teams[s.current];
    if (!s.timer.running || !currentWord(t)) return;
    if (kind === 'correct') sfx.correct();
    else sfx.pass();
    act.r3Answer(kind);
  }, []);

  // keyboard shortcuts for the host: → / Space = correct, ← / P = pass
  useEffect(() => {
    if (!IS_HOST) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select') || reserveOpen) return;
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        answer('correct');
      } else if (e.key === 'ArrowLeft' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        answer('pass');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer, reserveOpen]);

  // public confetti pop on correct answers
  useEffect(() => {
    if (r3.lastEvent?.kind === 'correct' && Date.now() - r3.lastEvent.at < 800) burst(PARTY, 50);
  }, [r3.lastEvent]);

  if (!team) return null;

  const replaceCurrent = () =>
    withClockPaused(async () => {
      const ok = await confirmDialog({
        title: 'Replace the current word?',
        tone: 'gold',
        confirmLabel: 'Replace with a reserve word',
        message: `“${word}” is discarded for good and replaced by a random word from the Stock d'imprévus (${r3.reserve.length} left). No points are recorded for it.`,
      });
      if (ok) {
        if (act.r3UseReserve('replace', team.cursor)) sfx.reveal();
        else sfx.buzzer();
      }
    });

  const openReserve = () => {
    const wasRunning = useGame.getState().r3.timer.running;
    if (wasRunning) act.r3ToggleTimer();
    setReserveOpen({ resume: wasRunning });
  };

  const closeReserve = () => {
    const resume = !!reserveOpen?.resume;
    setReserveOpen(null);
    const s = useGame.getState();
    const t = s.r3.teams[s.r3.current];
    if (resume && t && !sequenceDone(t) && !s.r3.timer.running) act.r3ToggleTimer();
  };

  const endSession = () =>
    withClockPaused(async () => {
      const ok = await confirmDialog({ title: 'End this session now?', tone: 'danger', confirmLabel: 'End session', message: 'The clock stops and no more answers can be recorded for this team.' });
      if (ok) {
        sfx.buzzer();
        act.r3EndSession();
      }
    });

  const showWord = IS_HOST || showWordOnPublic;
  const notStarted = !!r3.countdownAt;

  return (
    <div className="h-full overflow-y-auto px-6 pt-24 pb-36">
      <div className="mx-auto flex max-w-7xl flex-col items-center">
        <div className="mb-4 flex flex-wrap items-center justify-center gap-3">
          <span className="rounded-full bg-lime-400/15 px-3 py-1 font-display text-sm font-black text-lime-200">{team.name}</span>
          <span className="text-lg font-semibold text-white/80">{teamLabel(team, names)}</span>
          <span className="rounded-full bg-white/10 px-3 py-1 font-display text-sm font-bold">
            Word {Math.min(team.cursor + 1, team.words.length)}/{team.words.length}
          </span>
        </div>

        <div className="grid w-full items-center gap-8 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div className="flex justify-center">
            <TimerRing remaining={remaining} duration={r3.timer.durationMs} size={240} label={r3.timer.running ? 'Time left' : remaining === 0 ? "Time's up" : 'Paused'} />
          </div>

          <div className="relative min-h-[300px] min-w-0" style={{ perspective: 1200 }}>
            <AnimatePresence mode="popLayout">
              <motion.div
                key={(word ?? 'none') + team.cursor}
                initial={{ rotateX: -90, opacity: 0, y: 40 }}
                animate={{ rotateX: 0, opacity: 1, y: 0 }}
                exit={{ x: r3.lastEvent?.kind === 'pass' ? -300 : 300, opacity: 0, rotate: r3.lastEvent?.kind === 'pass' ? -12 : 12 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                className="grid min-h-[300px] place-items-center rounded-[40px] border-2 border-white/20 bg-gradient-to-br from-white/15 to-white/5 p-8 text-center shadow-[0_30px_100px_-30px_rgba(163,230,53,0.6)]"
              >
                {exhausted ? (
                  <div>
                    <CheckCircle2 size={64} className="mx-auto mb-4 text-lime-300" />
                    <div className="font-display text-4xl font-black">All {team.words.length} words played!</div>
                    {IS_HOST && <div className="mt-3 text-white/60">Clock paused. Add a reserve word to continue, or end the session.</div>}
                  </div>
                ) : notStarted ? (
                  <div className="font-display text-4xl font-black text-white/50">Get ready…</div>
                ) : showWord && word ? (
                  <div>
                    <div className="mb-3 text-sm font-bold tracking-[0.35em] text-lime-200/70 uppercase">{IS_HOST ? 'Clue-giver: make them guess' : 'The word is'}</div>
                    <div className="font-display text-[clamp(2.4rem,5.5vw,5.5rem)] leading-[1.05] font-black [overflow-wrap:anywhere] hyphens-auto">{word}</div>
                  </div>
                ) : (
                  <div>
                    <Headphones size={90} className="mx-auto text-lime-300" />
                    <div className="mt-4 font-display text-3xl font-black text-white/70">Secret word</div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
            {r3.interrupted && IS_HOST && !r3.timer.running && (
              <div className="absolute inset-x-6 -bottom-5 rounded-2xl bg-amber-400 px-4 py-2 text-center text-sm font-bold text-amber-950">Session interrupted — press Resume to continue</div>
            )}
          </div>

          <div className="flex flex-col items-center">
            <div className="text-sm font-bold tracking-[0.3em] text-white/50 uppercase">Correct</div>
            <motion.div key={correct} initial={{ scale: 1.8, color: '#a3e635' }} animate={{ scale: 1, color: '#ffffff' }} transition={{ type: 'spring', stiffness: 300, damping: 14 }} className="font-display text-[8rem] leading-none font-black">
              {correct}
            </motion.div>
            <div className="mt-1 text-white/50">{teamPasses(team)} passed</div>
          </div>
        </div>

        {IS_HOST && (
          <div className="mt-10 grid w-full max-w-3xl grid-cols-2 gap-4">
            <Button variant="danger" size="xl" className="h-28" icon={<X size={34} />} disabled={!live} onClick={() => answer('pass')}>
              Pass
            </Button>
            <Button variant="success" size="xl" className="h-28" icon={<Check size={36} />} disabled={!live} onClick={() => answer('correct')}>
              Correct
            </Button>
            <div className="col-span-2 text-center text-xs text-white/35">Keyboard: → / Space = Correct · ← / P = Pass</div>
          </div>
        )}
      </div>

      {r3.countdownAt && <CountdownSplash startedAt={r3.countdownAt} color="#a3e635" steps={['3', '2', '1', 'GO!']} onDone={() => act.r3Go()} />}
      <ReserveDialog open={!!reserveOpen} onClose={closeReserve} />

      <HostBar>
        <Button variant="ghost" icon={<Undo2 size={16} />} disabled={!team.results.length} onClick={() => act.r3UndoLast()}>Undo</Button>
        <Button variant="ghost" icon={<Replace size={16} />} disabled={!word || !r3.reserve.length || notStarted} onClick={replaceCurrent}>Replace current word</Button>
        <Button variant="secondary" icon={<LifeBuoy size={16} />} disabled={!r3.reserve.length || notStarted} onClick={openReserve}>Utiliser un mot de réserve</Button>
        <Button
          variant="secondary"
          icon={r3.timer.running ? <Pause size={16} /> : <Play size={16} />}
          disabled={notStarted || exhausted || remaining === 0}
          onClick={() => act.r3ToggleTimer()}
        >
          {r3.timer.running ? 'Pause' : 'Resume'}
        </Button>
        <Button variant="danger" icon={<Flag size={16} />} disabled={notStarted} onClick={endSession}>End session</Button>
      </HostBar>
    </div>
  );
}

// ── Team result ─────────────────────────────────────────────

function TeamResult() {
  const r3 = useGame((s) => s.r3);
  const settings = useGame((s) => s.settings);
  const names = useNames();
  const team = r3.teams[r3.current];
  useEffect(() => {
    if (IS_HOST && team) {
      sfx.fanfare();
      burst(PARTY, 140);
    }
  }, [team?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!team) return null;
  const correct = teamCorrect(team);
  const pts = teamPointsPerPlayer(team, settings);

  const validate = async () => {
    const ok = await confirmDialog({
      title: `Validate ${team.name}'s score?`,
      tone: 'success',
      confirmLabel: `Award +${pts} to each player`,
      message: `${correct} correct answer(s) → +${pts} points for ${teamLabel(team, names)}. This team's word sequence is then closed for good.`,
    });
    if (!ok) return;
    sfx.score();
    act.r3ValidateTeam();
  };

  return (
    <div className="h-full overflow-y-auto px-6 pt-24 pb-32">
      <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
        <div className="font-display text-sm font-semibold tracking-[0.4em] text-lime-300 uppercase">{team.name} · time's up</div>
        <h1 className="mt-3 font-display text-[clamp(2rem,4.5vw,3.6rem)] font-black">{teamLabel(team, names)}</h1>
        <div className="mt-8 flex items-end gap-10">
          <div>
            <div className="text-sm font-bold tracking-[0.3em] text-white/50 uppercase">Correct</div>
            <div className="font-display text-[9rem] leading-none font-black text-lime-300">
              <AnimatedNumber value={correct} from={0} duration={1.2} />
            </div>
          </div>
          <div className="pb-4">
            <div className="text-sm font-bold tracking-[0.3em] text-white/50 uppercase">Points each</div>
            <div className="font-display text-7xl font-black text-orange-300">
              +<AnimatedNumber value={pts} from={0} duration={1.6} />
            </div>
          </div>
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {team.results.map((r, i) => (
            <motion.span
              key={i}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.5 + i * 0.05 }}
              className={cx('flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold', r.result === 'correct' ? 'bg-lime-400/20 text-lime-100' : 'bg-white/8 text-white/45 line-through')}
            >
              {r.result === 'correct' ? <Check size={14} /> : <X size={14} />} {r.word}
            </motion.span>
          ))}
        </div>
        {IS_HOST && !team.validated && (
          <div className="glass mt-8 flex items-center gap-4 rounded-2xl px-5 py-3">
            <span className="text-sm text-white/60">Manual correction of correct answers</span>
            <NumberInput value={correct} min={0} max={99} onChange={(n) => act.r3SetOverride(n === team.results.filter((r) => r.result === 'correct').length ? null : n)} />
            {team.correctOverride !== null && <Button size="sm" variant="ghost" onClick={() => act.r3SetOverride(null)}>Reset</Button>}
          </div>
        )}
      </div>
      <HostBar>
        <Button variant="ghost" icon={<Users size={16} />} onClick={() => act.r3Phase('ready')}>Teams</Button>
        <Button variant="ghost" icon={<Undo2 size={16} />} disabled={team.validated || !team.results.length} onClick={() => act.r3UndoLast()}>Undo last answer</Button>
        {team.validated ? (
          <Button variant="party" onClick={() => act.r3Next()}>Next</Button>
        ) : (
          <Button variant="party" icon={<CheckCircle2 size={18} />} onClick={validate}>Validate team score</Button>
        )}
      </HostBar>
    </div>
  );
}

// ── Round 3 results ─────────────────────────────────────────

function Results() {
  const participants = useGame((s) => s.participants);
  const scoreOf = useCallback((p: (typeof participants)[number]) => p.scores.r3, []);
  useEffect(() => {
    if (IS_HOST) sfx.fanfare();
  }, []);
  return (
    <div className="h-full overflow-y-auto px-6 pt-24 pb-32">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 text-center">
          <div className="font-display text-sm font-semibold tracking-[0.4em] text-lime-300 uppercase">Round 3 results</div>
          <h1 className="mt-3 bg-gradient-to-r from-lime-300 via-amber-300 to-orange-400 bg-clip-text font-display text-[clamp(2.5rem,5vw,4.5rem)] font-black text-transparent">Headphone heroes</h1>
        </div>
        <Leaderboard participants={participants} scoreOf={scoreOf} accent="#a3e635" />
      </div>
      <HostBar>
        <Button variant="ghost" icon={<Users size={16} />} onClick={() => act.r3Phase('ready')}>Teams</Button>
        <Button variant="secondary" icon={<MonitorPlay size={16} />} onClick={() => act.openLeaderboard()}>Global leaderboard</Button>
        <Button variant="gold" icon={<Megaphone size={18} />} onClick={() => { sfx.whoosh(); act.podiumOpen(); }}>Grand finale</Button>
      </HostBar>
    </div>
  );
}
