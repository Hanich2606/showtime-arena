import { AnimatePresence, motion, Reorder } from 'framer-motion';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CheckCircle2, GripVertical, ListOrdered, MonitorPlay, Pencil, Play, RotateCcw, Trophy, Undo2, X, Zap,
} from 'lucide-react';
import { useMemo } from 'react';
import { confirmDialog } from '../../components/Modal';
import { ROUNDS, RoundTitle, RuleCards } from '../../components/RoundIntro';
import { CountdownSplash } from '../../components/Timing';
import { AnimatedNumber, Avatar, Button, HostBar, IS_HOST, cx } from '../../components/ui';
import { burst } from '../../components/confetti';
import { kahootPointsFor } from '../../engine/scoring';
import { act, useGame } from '../../engine/store';
import { sfx } from '../../engine/sound';
import { ordinal } from '../../engine/utils';

const META = ROUNDS[0];

export function Round1() {
  const phase = useGame((s) => s.r1.phase);
  return (
    <div className="h-full">
      {(phase === 'intro' || phase === 'countdown') && <Intro />}
      {phase === 'entry' && (IS_HOST ? <Entry /> : <EntryPublic />)}
      {phase === 'results' && <Results />}
    </div>
  );
}

function PointsStrip() {
  const table = useGame((s) => s.settings.kahootPoints);
  return (
    <div className="mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-2">
      {table.map((p, i) => (
        <div key={i} className="glass flex items-center gap-2 rounded-2xl px-4 py-2">
          <span className="font-display text-sm text-white/60">{i === table.length - 1 ? `${ordinal(i + 1)}+` : ordinal(i + 1)}</span>
          <span className="font-display text-lg font-black text-sky-300">{p}</span>
        </div>
      ))}
    </div>
  );
}

function Intro() {
  const phase = useGame((s) => s.r1.phase);
  const countdownAt = useGame((s) => s.r1.countdownAt);
  return (
    <div className="flex h-full items-center-safe justify-center-safe overflow-y-auto px-6 pt-20 pb-28">
      <RoundTitle meta={META}>
        <RuleCards
          accent={META.color}
          rules={[
            { icon: <Zap size={22} />, title: 'Play the Kahoot', text: 'Everyone answers the quiz on Kahoot. Speed and accuracy both count.' },
            { icon: <ListOrdered size={22} />, title: 'Final ranking', text: 'The host enters the final Kahoot positions into the arena.' },
            { icon: <Trophy size={22} />, title: 'Points by position', text: 'The higher you finish, the more points you bank for the grand total.' },
          ]}
        />
        <PointsStrip />
      </RoundTitle>
      {phase === 'countdown' && countdownAt && (
        <CountdownSplash startedAt={countdownAt} color={META.color} steps={['3', '2', '1', 'QUIZ!']} onDone={() => act.r1Phase('entry')} />
      )}
      <HostBar>
        <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => act.goTo('hub')}>
          Lobby
        </Button>
        <Button variant="secondary" icon={<ListOrdered size={16} />} onClick={() => act.r1Phase('entry')}>
          Skip to results entry
        </Button>
        <Button variant="kahoot" icon={<Play size={18} fill="currentColor" />} onClick={() => act.r1Phase('countdown')} disabled={phase === 'countdown'}>
          Start the quiz
        </Button>
      </HostBar>
    </div>
  );
}

// ── Host: ranking entry ─────────────────────────────────────

function Entry() {
  const participants = useGame((s) => s.participants);
  const ranking = useGame((s) => s.r1.ranking);
  const table = useGame((s) => s.settings.kahootPoints);
  const validated = useGame((s) => s.r1.validated);
  const byId = useMemo(() => new Map(participants.map((p) => [p.id, p])), [participants]);
  const validRanking = ranking.filter((id) => byId.has(id));
  const unranked = participants.filter((p) => !validRanking.includes(p.id));

  const place = (id: string) => {
    sfx.click();
    act.r1SetRanking([...validRanking, id]);
  };
  const remove = (id: string) => act.r1SetRanking(validRanking.filter((x) => x !== id));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= validRanking.length) return;
    const r = validRanking.slice();
    [r[i], r[j]] = [r[j], r[i]];
    act.r1SetRanking(r);
  };

  const validate = async () => {
    const ok = await confirmDialog({
      title: validated ? 'Re-apply Round 1 scores?' : 'Validate Round 1 results?',
      tone: 'primary',
      confirmLabel: 'Validate & apply points',
      message: (
        <div>
          <p className="mb-3">These points will be added to the global leaderboard:</p>
          <div className="max-h-64 space-y-1 overflow-y-auto rounded-2xl bg-black/30 p-3">
            {validRanking.map((id, i) => (
              <div key={id} className="flex justify-between text-sm">
                <span>
                  <b className="inline-block w-10 text-white/50">{ordinal(i + 1)}</b> {byId.get(id)?.name}
                </span>
                <b className="text-sky-300">+{kahootPointsFor(i + 1, table)}</b>
              </div>
            ))}
          </div>
        </div>
      ),
    });
    if (!ok) return;
    sfx.fanfare();
    act.r1Validate();
  };

  return (
    <div className="h-full overflow-y-auto px-6 pt-24 pb-32">
      <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="glass rounded-[28px] p-6">
          <div className="mb-1 font-display text-lg font-bold">Who finished where?</div>
          <p className="mb-5 text-sm text-white/55">Click participants in their Kahoot finishing order — the first click is 1st place.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <AnimatePresence>
              {unranked.map((p) => (
                <motion.button
                  layout
                  key={p.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8, x: 40 }}
                  onClick={() => place(p.id)}
                  className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-2.5 text-left transition hover:border-sky-400/60 hover:bg-sky-400/10"
                >
                  <Avatar id={p.id} name={p.name} size={36} />
                  <span className="flex-1 truncate font-semibold">{p.name}</span>
                  <span className="rounded-lg bg-sky-400/20 px-2 py-1 font-display text-xs font-bold text-sky-200 opacity-0 transition group-hover:opacity-100">
                    {ordinal(validRanking.length + 1)}
                  </span>
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
          {!unranked.length && (
            <div className="flex flex-col items-center py-10 text-center text-white/60">
              <CheckCircle2 size={40} className="mb-3 text-emerald-400" />
              Everyone has a position. Review the ranking and validate.
            </div>
          )}
          {unranked.length > 0 && validRanking.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              className="mt-4"
              icon={<ArrowDown size={15} />}
              onClick={() => act.r1SetRanking([...validRanking, ...unranked.map((p) => p.id)])}
            >
              Append the remaining {unranked.length} in this order
            </Button>
          )}
        </div>

        <div className="glass rounded-[28px] p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="font-display text-lg font-bold">Kahoot ranking</div>
              <div className="text-sm text-white/55">Drag to reorder · {validRanking.length}/{participants.length} placed</div>
            </div>
            <Button size="sm" variant="ghost" icon={<RotateCcw size={15} />} onClick={() => act.r1SetRanking([])} disabled={!validRanking.length}>
              Clear
            </Button>
          </div>
          <Reorder.Group axis="y" values={validRanking} onReorder={(r) => act.r1SetRanking(r)} className="space-y-2">
            {validRanking.map((id, i) => {
              const p = byId.get(id)!;
              const pts = kahootPointsFor(i + 1, table);
              return (
                <Reorder.Item
                  key={id}
                  value={id}
                  className="flex cursor-grab items-center gap-3 rounded-2xl border border-white/10 bg-gradient-to-r from-sky-500/15 to-indigo-500/5 p-2 pr-3 active:cursor-grabbing"
                >
                  <GripVertical size={16} className="text-white/30" />
                  <div className={cx('grid h-9 w-12 place-items-center rounded-xl font-display text-sm font-black', i < 3 ? 'bg-sky-400 text-sky-950' : 'bg-white/10')}>{ordinal(i + 1)}</div>
                  <Avatar id={id} name={p.name} size={32} />
                  <span className="flex-1 truncate font-semibold">{p.name}</span>
                  <span className="font-display text-sm font-bold text-sky-300">+{pts}</span>
                  <div className="flex items-center">
                    <button onClick={() => move(i, -1)} className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white" aria-label="Move up">
                      <ArrowUp size={15} />
                    </button>
                    <button onClick={() => move(i, 1)} className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white" aria-label="Move down">
                      <ArrowDown size={15} />
                    </button>
                    <button onClick={() => remove(id)} className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-white/50 hover:bg-red-500/20 hover:text-red-300" aria-label="Remove">
                      <X size={15} />
                    </button>
                  </div>
                </Reorder.Item>
              );
            })}
          </Reorder.Group>
          {!validRanking.length && <div className="rounded-2xl border border-dashed border-white/15 py-12 text-center text-white/40">No one placed yet</div>}
        </div>
      </div>

      <HostBar>
        <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => act.r1Phase('intro')}>
          Back
        </Button>
        {validated && (
          <Button variant="secondary" icon={<Undo2 size={16} />} onClick={() => act.r1Phase('results')}>
            Cancel edit
          </Button>
        )}
        <Button variant="kahoot" icon={<CheckCircle2 size={18} />} disabled={unranked.length > 0} onClick={validate}>
          Review & validate
        </Button>
      </HostBar>
    </div>
  );
}

function EntryPublic() {
  const total = useGame((s) => s.participants.length);
  const placed = useGame((s) => s.r1.ranking.length);
  return (
    <div className="grid h-full place-items-center px-6">
      <div className="text-center">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 6, repeat: Infinity, ease: 'linear' }} className="mx-auto mb-10 h-40 w-40 rounded-full border-4 border-dashed border-sky-400/50" />
        <div className="font-display text-sm font-semibold tracking-[0.4em] text-sky-300 uppercase">Round 1 · Kahoot</div>
        <h1 className="mt-4 font-display text-[clamp(2.5rem,6vw,5.5rem)] font-black">Results incoming…</h1>
        <p className="mt-4 text-2xl text-white/60">The host is entering the final Kahoot ranking.</p>
        <div className="mx-auto mt-10 h-3 w-[min(600px,80vw)] overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-400" animate={{ width: `${total ? (placed / total) * 100 : 0}%` }} />
        </div>
      </div>
    </div>
  );
}

// ── Animated results ────────────────────────────────────────

function Results() {
  const participants = useGame((s) => s.participants);
  const ranking = useGame((s) => s.r1.ranking);
  const table = useGame((s) => s.settings.kahootPoints);
  const byId = useMemo(() => new Map(participants.map((p) => [p.id, p])), [participants]);
  const rows = ranking.filter((id) => byId.has(id));
  const n = rows.length;
  const top = rows.slice(0, 3);
  const rest = rows.slice(3);

  return (
    <div className="h-full overflow-y-auto px-6 pt-24 pb-32">
      <div className="mx-auto max-w-6xl">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-10 text-center">
          <div className="font-display text-sm font-semibold tracking-[0.4em] text-sky-300 uppercase">Round 1 results</div>
          <h1 className="mt-3 font-display text-[clamp(2.5rem,5vw,4.5rem)] font-black">Kahoot Champions</h1>
        </motion.div>

        <div className="mb-8 grid items-end gap-4 md:grid-cols-3">
          {[1, 0, 2].map((idx) => {
            const id = top[idx];
            if (!id) return <div key={idx} />;
            const p = byId.get(id)!;
            const height = idx === 0 ? 'md:min-h-[280px]' : idx === 1 ? 'md:min-h-[240px]' : 'md:min-h-[210px]';
            const color = idx === 0 ? '#f8c94a' : idx === 1 ? '#d7deea' : '#d08a4e';
            return (
              <motion.div
                key={id}
                initial={{ y: 80, opacity: 0, scale: 0.9 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                transition={{ delay: 0.8 + (2 - idx) * 0.6 + rest.length * 0.08, type: 'spring', stiffness: 140, damping: 16 }}
                onAnimationComplete={() => {
                  if (idx === 0 && IS_HOST) {
                    sfx.reveal();
                    burst(['#38bdf8', '#818cf8', '#ffffff', '#f8c94a'], 120);
                  }
                }}
                className={cx('glass-strong relative flex flex-col items-center justify-end overflow-hidden rounded-[32px] p-6 text-center', height)}
                style={{ boxShadow: `0 0 0 2px ${color}77, 0 30px 80px -30px ${color}` }}
              >
                <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: color }} />
                <div className="mb-3 font-display text-5xl font-black" style={{ color }}>
                  {ordinal(idx + 1)}
                </div>
                <Avatar id={id} name={p.name} size={idx === 0 ? 84 : 68} />
                <div className="mt-3 text-2xl font-bold">{p.name}</div>
                <div className="mt-1 font-display text-3xl font-black text-sky-300">
                  +<AnimatedNumber value={kahootPointsFor(idx + 1, table)} from={0} duration={1.2} />
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className={cx('grid gap-2', rest.length > 6 && 'md:grid-cols-2')}>
          {rest
            .map((id, k) => ({ id, i: k + 3 }))
            .reverse()
            .map(({ id, i }, order) => {
              const p = byId.get(id)!;
              return (
                <motion.div
                  key={id}
                  initial={{ x: -40, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.3 + order * 0.08 }}
                  className="glass flex items-center gap-4 rounded-2xl px-4 py-3"
                  style={{ order: i }}
                >
                  <span className="w-12 font-display text-lg font-black text-white/60">{ordinal(i + 1)}</span>
                  <Avatar id={id} name={p.name} size={36} />
                  <span className="flex-1 truncate text-lg font-semibold">{p.name}</span>
                  <span className="font-display text-xl font-bold text-sky-300">+{kahootPointsFor(i + 1, table)}</span>
                </motion.div>
              );
            })}
        </div>
        {n === 0 && <div className="text-center text-white/50">No ranking recorded.</div>}
      </div>

      <HostBar>
        <Button variant="ghost" icon={<Pencil size={16} />} onClick={() => act.r1Phase('entry')}>
          Edit ranking
        </Button>
        <Button variant="secondary" icon={<MonitorPlay size={16} />} onClick={() => act.openLeaderboard()}>
          Global leaderboard
        </Button>
        <Button variant="primary" icon={<ArrowRight size={18} />} onClick={() => { sfx.whoosh(); act.goTo('r2'); }}>
          Continue to Round 2
        </Button>
      </HostBar>
    </div>
  );
}
