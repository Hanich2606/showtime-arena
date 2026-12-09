import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, Check, Flag, Gavel, MessageCircle, Pause, Play, Plus, RotateCcw, Skull, Timer, Undo2, Vote, X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { confirmDialog } from '../../components/Modal';
import { TimerRing, useNow, useTimer } from '../../components/Timing';
import { Avatar, Button, HostBar, HostSecret, IS_HOST, cx } from '../../components/ui';
import { ROLE_LABEL, tally, topVoted } from '../../engine/mrwhite';
import { aliveIds, eliminatedIds } from '../../engine/scoring';
import { act, useGame } from '../../engine/store';
import { sfx } from '../../engine/sound';
import { MWHeader, MysteryTitle, PlayerChip, ROLE_STYLE, SecretsButton, useCurrentRound } from './shared';

function useNames() {
  const participants = useGame((s) => s.participants);
  return useMemo(() => new Map(participants.map((p) => [p.id, p.name])), [participants]);
}

function useAlive() {
  const participants = useGame((s) => s.participants);
  const round = useCurrentRound();
  return useMemo(() => (round ? aliveIds(round, participants.map((p) => p.id)) : []), [round, participants]);
}

async function confirmEndRound() {
  const ok = await confirmDialog({
    title: 'End this round now?',
    tone: 'danger',
    confirmLabel: 'End round',
    message: 'Remaining Undercover / Mr White players will count as survivors. You will review the outcome privately before anything is scored.',
  });
  if (ok) act.r2EndRound('host-ended');
}

function EliminatedStrip() {
  const round = useCurrentRound();
  const names = useNames();
  const reveal = useGame((s) => s.settings.mrWhite.revealRoleOnElimination);
  if (!round) return null;
  const out = eliminatedIds(round);
  if (!out.length) return null;
  return (
    <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
      <span className="mr-2 text-sm font-semibold tracking-widest text-white/40 uppercase">Eliminated</span>
      {out.map((id) => (
        <div key={id} className="flex items-center gap-2 rounded-full border border-rose-400/20 bg-rose-500/10 py-1 pr-3 pl-1 opacity-80">
          <Avatar id={id} name={names.get(id) ?? ''} size={26} className="grayscale" />
          <span className="text-sm font-semibold line-through decoration-rose-400/70">{names.get(id)}</span>
          {reveal && <span className="text-xs font-bold uppercase" style={{ color: ROLE_STYLE[round.roles[id]].color }}>{ROLE_LABEL[round.roles[id]]}</span>}
        </div>
      ))}
    </div>
  );
}

// ── Clues ───────────────────────────────────────────────────

export function Clues() {
  const round = useCurrentRound();
  const names = useNames();
  if (!round) return null;
  const order = round.speakingOrder;
  const idx = round.speakerIndex;
  const speaker = order[idx];
  const allDone = idx >= order.length;
  const turn = round.turns.filter((t) => t.eliminatedId).length + 1;

  return (
    <div className="flex h-full flex-col items-center-safe justify-center-safe overflow-y-auto px-6 pt-20 pb-28">
      <MWHeader />
      <div className="mb-2 font-mystery text-lg tracking-[0.3em] text-white/50 uppercase">Turn {turn} · Give one clue about your word</div>
      <>
        <motion.div
          key={allDone ? 'done' : speaker}
          initial={{ opacity: 0, y: 30, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -30, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 200, damping: 20 }}
          className="my-8 flex flex-col items-center"
        >
          {allDone ? (
            <>
              <MessageCircle size={80} className="mb-6 text-violet-300" strokeWidth={1.2} />
              <MysteryTitle>All clues are in</MysteryTitle>
              <p className="mt-3 text-xl text-white/55">Time to debate. Who is lying?</p>
            </>
          ) : (
            <>
              <div className="relative">
                <motion.div className="absolute -inset-4 rounded-full border-2 border-violet-400/60" animate={{ scale: [1, 1.15, 1], opacity: [0.8, 0.2, 0.8] }} transition={{ duration: 1.8, repeat: Infinity }} />
                <Avatar id={speaker} name={names.get(speaker) ?? ''} size={150} />
              </div>
              <MysteryTitle className="mt-8 text-[clamp(3rem,7vw,6rem)]">{names.get(speaker)}</MysteryTitle>
              <p className="mt-2 text-2xl text-white/60">your clue, please…</p>
            </>
          )}
        </motion.div>
      </>

      <div className="flex max-w-6xl flex-wrap justify-center gap-2">
        {order.map((id, i) => (
          <div
            key={id}
            className={cx(
              'flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-semibold transition-all',
              i === idx ? 'border-violet-300/70 bg-violet-500/30' : i < idx ? 'border-white/10 bg-white/5 opacity-50' : 'border-white/10 bg-white/5',
            )}
          >
            <span className="grid h-6 w-6 place-items-center rounded-full bg-black/40 text-xs">{i + 1}</span>
            {names.get(id)}
            {i < idx && <Check size={14} className="text-violet-300" />}
          </div>
        ))}
      </div>
      <EliminatedStrip />

      <HostBar>
        <SecretsButton />
        <Button variant="ghost" icon={<Flag size={16} />} onClick={confirmEndRound}>
          End round
        </Button>
        <Button variant="ghost" icon={<ArrowLeft size={16} />} disabled={idx === 0} onClick={() => act.r2Speaker(-1)}>
          Prev
        </Button>
        {!allDone ? (
          <Button variant="mystery" icon={<ArrowRight size={18} />} onClick={() => { sfx.click(); act.r2Speaker(1); }}>
            Next speaker
          </Button>
        ) : (
          <>
            <Button variant="secondary" icon={<Vote size={16} />} onClick={() => act.r2StartVoting()}>
              Skip to vote
            </Button>
            <Button variant="mystery" icon={<Timer size={18} />} onClick={() => act.r2StartDiscussion()}>
              Start discussion
            </Button>
          </>
        )}
      </HostBar>
    </div>
  );
}

// ── Discussion ──────────────────────────────────────────────

export function Discussion() {
  const timer = useGame((s) => s.r2.timer);
  const alive = useAlive();
  const names = useNames();
  const onExpire = useCallback(() => {
    sfx.buzzer();
    act.r2Timer('expire');
  }, []);
  const remaining = useTimer(timer, onExpire, true);
  const notStarted = !timer.running && remaining === timer.durationMs;

  return (
    <div className="flex h-full flex-col items-center-safe justify-center-safe overflow-y-auto px-6 pt-20 pb-28">
      <MWHeader>
        <MysteryTitle className="mt-4 text-[clamp(2.2rem,5vw,4.2rem)]">Debate. Accuse. Defend.</MysteryTitle>
      </MWHeader>
      <TimerRing remaining={remaining} duration={timer.durationMs} size={300} colors={['#c084fc', '#f472b6', '#ef4444']} label={timer.running ? 'Discussion' : remaining === 0 ? "Time's up" : 'Paused'} />
      <div className="mt-10 flex max-w-5xl flex-wrap justify-center gap-3">
        {alive.map((id) => (
          <PlayerChip key={id} id={id} name={names.get(id) ?? ''} size={36} />
        ))}
      </div>
      <EliminatedStrip />
      <HostBar>
        <SecretsButton />
        <Button variant="ghost" icon={<RotateCcw size={16} />} onClick={() => act.r2Timer('reset')}>
          Reset
        </Button>
        <Button variant="ghost" icon={<Plus size={16} />} onClick={() => act.r2Timer('add30')}>
          30s
        </Button>
        <Button variant="secondary" icon={timer.running ? <Pause size={16} /> : <Play size={16} />} onClick={() => act.r2Timer(timer.running ? 'pause' : 'start')} disabled={remaining === 0}>
          {timer.running ? 'Pause' : notStarted ? 'Start timer' : 'Resume'}
        </Button>
        <Button variant="mystery" icon={<Vote size={18} />} onClick={() => { sfx.whoosh(); act.r2StartVoting(); }}>
          Go to vote
        </Button>
      </HostBar>
    </div>
  );
}

// ── Voting ──────────────────────────────────────────────────

export function Voting() {
  const round = useCurrentRound();
  const alive = useAlive();
  const names = useNames();
  const [override, setOverride] = useState<string | null>(null);
  const turn = round?.turns[round.turns.length - 1];
  const counts = useMemo(() => (turn ? tally(turn) : []), [turn]);
  const top = useMemo(() => (turn ? topVoted(turn) : []), [turn]);
  if (!round || !turn) return null;

  const votesCast = Object.keys(turn.votes).filter((v) => alive.includes(v)).length;
  const max = Math.max(1, ...counts.map((c) => c.count));
  const countOf = (id: string) => counts.find((c) => c.id === id)?.count ?? 0;
  const target = override ?? (top.length === 1 ? top[0] : null);

  const eliminate = async () => {
    if (!target) return;
    const ok = await confirmDialog({
      title: `Eliminate ${names.get(target)}?`,
      tone: 'danger',
      confirmLabel: 'Confirm elimination',
      message: top.length > 1 && !override ? 'There is a tie.' : `${names.get(target)} will be eliminated for the rest of this round.`,
    });
    if (!ok) return;
    act.r2Eliminate(target);
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto px-6 pt-20 pb-32">
      <MWHeader>
        <MysteryTitle className="mt-4 text-[clamp(2.2rem,5vw,4.2rem)]">Who is the impostor?</MysteryTitle>
        <p className="mt-2 text-lg text-white/55">
          {votesCast} / {alive.length} votes recorded
        </p>
      </MWHeader>

      <div className={cx('mx-auto grid w-full max-w-7xl gap-6', IS_HOST && 'lg:grid-cols-[1fr_1fr]')}>
        {/* Public tally */}
        <div className="glass rounded-[28px] p-6">
          <div className="space-y-3">
            {[...alive]
              .sort((a, b) => countOf(b) - countOf(a) || (names.get(a) ?? '').localeCompare(names.get(b) ?? ''))
              .map((id) => {
                const c = countOf(id);
                const lead = c > 0 && c === max;
                return (
                  <motion.div layout key={id} className="flex items-center gap-3" transition={{ type: 'spring', stiffness: 200, damping: 25 }}>
                    <Avatar id={id} name={names.get(id) ?? ''} size={40} />
                    <div className="w-32 truncate text-lg font-semibold">{names.get(id)}</div>
                    <div className="relative h-10 flex-1 overflow-hidden rounded-xl bg-white/5">
                      <motion.div
                        className={cx('absolute inset-y-0 left-0 rounded-xl', lead ? 'bg-gradient-to-r from-violet-500 to-rose-500' : 'bg-violet-400/40')}
                        initial={{ width: 0 }}
                        animate={{ width: `${(c / max) * 100}%` }}
                        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                      />
                      <div className="relative flex h-full items-center px-3 font-display font-bold">{c > 0 ? c : ''}</div>
                    </div>
                    {IS_HOST && (
                      <button
                        onClick={() => setOverride(override === id ? null : id)}
                        title="Select as eliminated"
                        className={cx('grid h-10 w-10 cursor-pointer place-items-center rounded-xl border transition', target === id ? 'border-rose-400 bg-rose-500/30 text-white' : 'border-white/10 text-white/40 hover:text-white')}
                      >
                        <Skull size={16} />
                      </button>
                    )}
                  </motion.div>
                );
              })}
          </div>
        </div>

        {/* Host vote entry */}
        {IS_HOST && (
          <div className="glass rounded-[28px] p-6">
            <div className="mb-1 flex items-center justify-between">
              <div className="font-display text-base font-bold">Record the votes</div>
              <Button size="sm" variant="ghost" icon={<X size={14} />} onClick={() => act.r2ClearVotes()} disabled={!votesCast}>
                Clear
              </Button>
            </div>
            <p className="mb-4 text-sm text-white/50">Optional but recommended: voters are used to award the "identified the impostor" bonus. Or just pick the eliminated player with the skull.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {alive.map((voter) => (
                <label key={voter} className="flex items-center gap-2 rounded-xl bg-white/5 p-2">
                  <Avatar id={voter} name={names.get(voter) ?? ''} size={28} />
                  <span className="w-20 truncate text-sm font-semibold">{names.get(voter)}</span>
                  <span className="text-white/30">→</span>
                  <select
                    value={turn.votes[voter] ?? ''}
                    onChange={(e) => {
                      sfx.tick();
                      act.r2SetVote(voter, e.target.value || null);
                    }}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-white/10 bg-[#1a0d2e] px-2 text-sm outline-none focus:border-violet-300/60"
                  >
                    <option value="">—</option>
                    {alive
                      .filter((t) => t !== voter)
                      .map((t) => (
                        <option key={t} value={t}>
                          {names.get(t)}
                        </option>
                      ))}
                  </select>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      <HostBar>
        <SecretsButton />
        <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => act.r2Phase('discussion')}>
          Discussion
        </Button>
        <Button variant="ghost" icon={<Flag size={16} />} onClick={confirmEndRound}>
          End round
        </Button>
        <Button variant="danger" icon={<Gavel size={18} />} disabled={!target} onClick={eliminate}>
          {target ? `Eliminate ${names.get(target)}` : top.length > 1 ? 'Tie — pick with ☠' : 'Select who is out'}
        </Button>
      </HostBar>
    </div>
  );
}

// ── Elimination (synced suspense sequence) ──────────────────

const SUSPENSE_MS = 2800;
const ROLE_AT_MS = 4600;

export function Elimination() {
  const round = useCurrentRound();
  const cueAt = useGame((s) => s.r2.cueAt) ?? Date.now();
  const reveal = useGame((s) => s.settings.mrWhite.revealRoleOnElimination);
  const names = useNames();
  const now = useNow(true, 30);
  const elapsed = now - cueAt;
  const fired = useRef<Set<string>>(new Set());
  const turn = round?.turns[round.turns.length - 1];
  const id = turn?.eliminatedId ?? '';
  const role = round?.roles[id];

  useEffect(() => {
    if (!IS_HOST) return;
    const once = (k: string, fn: () => void) => {
      if (!fired.current.has(k)) {
        fired.current.add(k);
        fn();
      }
    };
    if (elapsed < 400) once('drum', () => sfx.drumroll(SUSPENSE_MS / 1000 - 0.2));
    if (elapsed >= SUSPENSE_MS) once('elim', () => sfx.elimination());
    if (reveal && elapsed >= ROLE_AT_MS) once('role', () => (role === 'civilian' ? sfx.pass() : sfx.reveal()));
  }, [elapsed, reveal, role]);

  if (!round || !turn || !role) return null;
  const stage = elapsed < SUSPENSE_MS ? 0 : elapsed < ROLE_AT_MS || !reveal ? 1 : 2;
  const roleColor = ROLE_STYLE[role].color;

  return (
    <div className="flex h-full flex-col items-center justify-center overflow-hidden px-6">
      <>
        {stage === 0 ? (
          <motion.div key="s0" exit={{ opacity: 0, scale: 1.4 }} className="text-center">
            <motion.div animate={{ scale: [1, 1.12, 1, 1.12, 1] }} transition={{ duration: 1.4, repeat: Infinity }} className="mx-auto mb-10 grid h-32 w-32 place-items-center rounded-full bg-rose-600/20 shadow-[0_0_120px_-10px_rgba(225,29,72,0.9)]">
              <Gavel size={60} className="text-rose-200" />
            </motion.div>
            <MysteryTitle>The group has decided…</MysteryTitle>
          </motion.div>
        ) : (
          <motion.div key="s1" className="flex flex-col items-center text-center">
            <motion.div initial={{ scale: 3, opacity: 0, filter: 'blur(20px)' }} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} transition={{ type: 'spring', stiffness: 160, damping: 14 }} className="relative">
              <Avatar id={id} name={names.get(id) ?? ''} size={170} className={stage === 2 ? '' : 'grayscale'} />
              <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.4, type: 'spring' }} className="absolute -right-4 -bottom-4 grid h-16 w-16 place-items-center rounded-full bg-rose-600 shadow-lg">
                <Skull size={34} />
              </motion.div>
            </motion.div>
            <MysteryTitle className="mt-10 text-[clamp(3rem,7vw,6rem)]">{names.get(id)}</MysteryTitle>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-2 font-mystery text-2xl tracking-[0.3em] text-rose-300 uppercase">
              is eliminated
            </motion.div>
            {stage === 2 && (
              <motion.div initial={{ opacity: 0, y: 30, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 14 }} className="mt-10">
                <div className="font-mystery text-lg text-white/55 italic">and was…</div>
                <div className="mt-2 font-mystery text-[clamp(2.5rem,6vw,5rem)] font-black uppercase" style={{ color: roleColor, textShadow: `0 0 50px ${roleColor}` }}>
                  {role === 'civilian' ? 'a Civilian' : role === 'undercover' ? 'the Undercover' : 'Mr White!'}
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </>

      <HostBar>
        <SecretsButton />
        <Button variant="ghost" icon={<Undo2 size={16} />} onClick={() => act.r2UndoElimination()}>
          Undo
        </Button>
        <Button variant="mystery" icon={<ArrowRight size={18} />} disabled={stage === 0} onClick={() => act.r2AfterElimination()}>
          {role === 'mrwhite' && !round.guess ? "Mr White's last chance" : 'Continue'}
        </Button>
      </HostBar>
    </div>
  );
}

// ── Mr White's guess ────────────────────────────────────────

export function Guess() {
  const round = useCurrentRound();
  const names = useNames();
  const [text, setText] = useState('');
  if (!round) return null;
  const mw = Object.keys(round.roles).find((id) => round.roles[id] === 'mrwhite') ?? '';
  const g = round.guess;

  const record = (correct: boolean) => {
    if (correct) {
      sfx.fanfare();
    } else sfx.buzzer();
    act.r2RecordGuess(text, correct);
  };

  return (
    <div className="flex h-full flex-col items-center-safe justify-center-safe overflow-y-auto px-6 pt-20 pb-28">
      <MWHeader />
      <Avatar id={mw} name={names.get(mw) ?? ''} size={130} />
      <MysteryTitle className="mt-6 text-center">{names.get(mw)}, one last chance</MysteryTitle>
      <p className="mt-3 font-mystery text-2xl text-white/60 italic">What is the Civilians' secret word?</p>

      <AnimatePresence>
        {g && (
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-10 text-center">
            {g.text && <div className="mb-2 text-xl text-white/60">"{g.text}"</div>}
            <div className={cx('font-mystery text-[clamp(2.5rem,6vw,5rem)] font-black uppercase', g.correct ? 'text-emerald-300' : 'text-rose-400')} style={{ textShadow: g.correct ? '0 0 50px #34d399' : '0 0 50px #f43f5e' }}>
              {g.correct ? 'Correct!' : 'Wrong!'}
            </div>
            {g.correct && <div className="mt-2 text-xl text-white/70">The word was <b className="text-white">{round.words.civilian}</b></div>}
          </motion.div>
        )}
      </AnimatePresence>

      {IS_HOST && !g && (
        <div className="glass mt-10 w-full max-w-xl rounded-3xl p-5">
          <div className="mb-3 text-sm text-white/55">Host: type Mr White's answer (optional) and judge it.</div>
          <HostSecret label="Civilian word" className="mb-3">
            <div className="rounded-2xl border border-sky-300/25 bg-sky-400/10 px-4 py-2 text-center font-display text-lg font-black">{round.words.civilian}</div>
          </HostSecret>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Mr White's guess…"
            className="h-12 w-full rounded-2xl border border-white/10 bg-black/30 px-4 text-lg outline-none focus:border-violet-300/60"
          />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Button variant="danger" size="lg" icon={<X size={20} />} onClick={() => record(false)}>
              Wrong
            </Button>
            <Button variant="success" size="lg" icon={<Check size={20} />} onClick={() => record(true)}>
              Correct
            </Button>
          </div>
        </div>
      )}

      <HostBar>
        {g && (
          <Button variant="ghost" icon={<Undo2 size={16} />} onClick={() => act.r2ClearGuess()}>
            Change verdict
          </Button>
        )}
        <Button variant="mystery" icon={<ArrowRight size={18} />} disabled={!g} onClick={() => act.r2AfterGuess()}>
          Continue
        </Button>
      </HostBar>
    </div>
  );
}
