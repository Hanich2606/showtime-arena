import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Lock, MonitorPlay, ShieldCheck, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { confirmDialog } from '../../components/Modal';
import { Avatar, Button, HostBar, HostSecret, IS_HOST, cx } from '../../components/ui';
import { END_REASON_LABEL, ROLE_LABEL } from '../../engine/mrwhite';
import { computeMWRoundPoints, computeR2Totals, eliminatedIds } from '../../engine/scoring';
import { act, useGame } from '../../engine/store';
import { sfx } from '../../engine/sound';
import { MWHeader, MysteryTitle, ROLE_STYLE, RoleBadge, useCurrentRound } from './shared';

export function RoundEnd() {
  const round = useCurrentRound();
  const current = useGame((s) => s.r2.current);
  const participants = useGame((s) => s.participants);
  const settings = useGame((s) => s.settings);
  const reveal = settings.mrWhite.revealRoleOnElimination;
  const names = useMemo(() => new Map(participants.map((p) => [p.id, p.name])), [participants]);
  if (!round) return null;
  const out = eliminatedIds(round);
  const pts = computeMWRoundPoints(round, settings);
  const publicReason =
    round.endReason === 'mrwhite-guessed' || round.endReason === 'host-ended' || round.endReason === 'turn-limit' || reveal
      ? END_REASON_LABEL[round.endReason ?? 'host-ended']
      : 'The round is over';

  const validate = async () => {
    const ok = await confirmDialog({
      title: `Validate round ${current + 1}?`,
      tone: 'mystery',
      confirmLabel: current < 2 ? 'Validate & next round' : 'Validate & finish Mr White',
      message: 'Points for this round are stored secretly. They will be added to the leaderboard in one silent batch at the end of the Mr White game.',
    });
    if (!ok) return;
    sfx.whoosh();
    act.r2ValidateRound();
  };

  return (
    <div className="flex h-full flex-col items-center-safe justify-center-safe overflow-y-auto px-6 pt-20 pb-32">
      <MWHeader>
        <MysteryTitle className="mt-4 text-[clamp(2.5rem,6vw,5rem)]">Round {current + 1} is over</MysteryTitle>
        <p className="mt-2 font-mystery text-xl text-white/60 italic">{publicReason}</p>
      </MWHeader>

      <div className="grid w-full max-w-3xl grid-cols-2 gap-4">
        {[
          { label: "Civilians' word", word: round.words.civilian, cls: 'border-sky-300/30 bg-sky-400/10 text-sky-200' },
          { label: "Undercover's word", word: round.words.undercover, cls: 'border-rose-300/30 bg-rose-500/10 text-rose-200' },
        ].map((w, i) => (
          <motion.div key={w.label} initial={{ rotateX: 90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ delay: 0.4 + i * 0.3, type: 'spring' }} className={cx('rounded-3xl border p-6 text-center', w.cls)}>
            <div className="text-sm font-bold tracking-widest uppercase opacity-80">{w.label}</div>
            <div className="mt-2 font-display text-[clamp(1.4rem,3.2vw,2.5rem)] leading-tight font-black break-words text-white">{w.word}</div>
          </motion.div>
        ))}
      </div>

      {out.length > 0 && (
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {out.map((id) => (
            <div key={id} className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pr-3 pl-1">
              <Avatar id={id} name={names.get(id) ?? ''} size={28} className="grayscale" />
              <span className="font-semibold line-through decoration-rose-400/70">{names.get(id)}</span>
              {reveal && <span className="text-xs font-bold uppercase" style={{ color: ROLE_STYLE[round.roles[id]].color }}>{ROLE_LABEL[round.roles[id]]}</span>}
            </div>
          ))}
        </div>
      )}

      {IS_HOST && (
        <div className="glass mt-10 w-full max-w-3xl rounded-3xl p-5">
          <div className="mb-3 flex items-center gap-2 font-display text-sm font-bold">
            <ShieldCheck size={18} className="text-violet-300" /> Private outcome review
          </div>
          <HostSecret label="Outcome & secret points">
            <div className="grid gap-1.5 sm:grid-cols-2">
              {participants.map((p) => (
                <div key={p.id} className={cx('flex items-center gap-2 rounded-xl bg-white/5 px-3 py-1.5', out.includes(p.id) && 'opacity-60')}>
                  <span className="flex-1 truncate text-sm font-semibold">{p.name}</span>
                  {round.roles[p.id] && <RoleBadge role={round.roles[p.id]} />}
                  <span className="w-10 text-right font-display text-sm text-violet-200">{pts[p.id] ? `+${pts[p.id]}` : '0'}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 text-xs text-white/45">
              Reason: {END_REASON_LABEL[round.endReason ?? 'host-ended']}
              {round.guess && ` · Mr White guessed "${round.guess.text || '—'}" (${round.guess.correct ? 'correct' : 'wrong'})`}
            </div>
          </HostSecret>
        </div>
      )}

      <HostBar>
        <Button variant="mystery" icon={<CheckCircle2 size={18} />} onClick={validate}>
          Validate outcome
        </Button>
      </HostBar>
    </div>
  );
}

export function Final() {
  const participants = useGame((s) => s.participants);
  const r2 = useGame((s) => s.r2);
  const settings = useGame((s) => s.settings);
  const totals = useMemo(() => computeR2Totals(r2, settings), [r2, settings]);
  const perRound = useMemo(() => r2.rounds.map((r) => (r.validated ? computeMWRoundPoints(r, settings) : {})), [r2, settings]);

  const apply = async () => {
    const ok = await confirmDialog({
      title: 'Apply Mr White scores silently?',
      tone: 'mystery',
      confirmLabel: 'Apply silently',
      message: 'All secret points from the three rounds are added at once. The public leaderboard will only show the new totals — no breakdown, no highlights.',
    });
    if (!ok) return;
    sfx.reveal();
    act.r2ApplyScores();
  };

  return (
    <div className="flex h-full flex-col items-center-safe justify-center-safe overflow-y-auto px-6 pt-20 pb-32">
      <motion.div animate={{ rotate: [0, 360] }} transition={{ duration: 14, repeat: Infinity, ease: 'linear' }} className="mb-10 grid h-32 w-32 place-items-center rounded-full border border-dashed border-violet-300/40">
        <Lock size={50} className="text-violet-200" />
      </motion.div>
      <MysteryTitle className="text-center text-[clamp(2.5rem,6vw,5rem)]">The masks fall</MysteryTitle>
      <p className="mt-4 font-mystery text-2xl text-white/60 italic">Secret scores are being sealed…</p>

      {IS_HOST && (
        <div className="glass mt-10 w-full max-w-3xl rounded-3xl p-5">
          <div className="mb-3 font-display text-sm font-bold">Secret Mr White points (host only)</div>
          <HostSecret label="Score breakdown">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-white/50">
                  <th className="py-1 text-left font-semibold">Player</th>
                  {[1, 2, 3].map((n) => (
                    <th key={n} className="w-16 text-right font-semibold">R{n}</th>
                  ))}
                  <th className="w-20 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {participants.map((p) => (
                  <tr key={p.id} className="border-t border-white/5">
                    <td className="py-1.5 font-semibold">{p.name}</td>
                    {[0, 1, 2].map((i) => (
                      <td key={i} className="text-right text-white/70">{perRound[i]?.[p.id] ?? 0}</td>
                    ))}
                    <td className="text-right font-display font-bold text-violet-200">{totals[p.id] ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </HostSecret>
        </div>
      )}

      <HostBar>
        <Button variant="mystery" icon={<Sparkles size={18} />} onClick={apply}>
          Apply scores silently
        </Button>
      </HostBar>
    </div>
  );
}

export function Done() {
  const rounds = useGame((s) => s.r2.rounds);
  const pairs = rounds.map((r) => r.words);
  return (
    <div className="flex h-full flex-col items-center-safe justify-center-safe overflow-y-auto px-6 pt-20 pb-32">
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 120 }} className="mb-8 grid h-28 w-28 place-items-center rounded-full bg-emerald-400/15 shadow-[0_0_100px_-10px_rgba(52,211,153,0.7)]">
        <ShieldCheck size={56} className="text-emerald-300" />
      </motion.div>
      <MysteryTitle className="text-center text-[clamp(2.5rem,6vw,5rem)]">Scores sealed</MysteryTitle>
      <p className="mt-4 max-w-2xl text-center text-xl text-white/60">The Mr White points have been added in secret. Who bluffed best? Only the leaderboard knows…</p>
      <div className="mt-10 grid w-full max-w-4xl gap-3 md:grid-cols-3">
        {pairs.map((w, i) => (
          <div key={i} className="glass rounded-2xl p-4 text-center">
            <div className="font-mystery text-xs tracking-[0.3em] text-violet-200/70 uppercase">Round {i + 1}</div>
            <div className="mt-2 text-lg font-bold">
              {w.civilian} <span className="text-white/40">vs</span> {w.undercover}
            </div>
          </div>
        ))}
      </div>
      <HostBar>
        <Button variant="secondary" icon={<MonitorPlay size={16} />} onClick={() => act.openLeaderboard()}>
          Reveal leaderboard
        </Button>
        <Button variant="primary" icon={<ArrowRight size={18} />} onClick={() => { sfx.whoosh(); act.goTo('r3'); }}>
          Continue to Round 3
        </Button>
      </HostBar>
    </div>
  );
}
