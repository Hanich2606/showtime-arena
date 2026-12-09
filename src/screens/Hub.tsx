import { motion } from 'framer-motion';
import { Check, ChevronRight, Lock, Pencil, Play, Trophy } from 'lucide-react';
import { confirmDialog } from '../components/Modal';
import { ROUNDS } from '../components/RoundIntro';
import { Avatar, Button, HostBar, IS_HOST, cx } from '../components/ui';
import { act, useGame } from '../engine/store';
import { sfx } from '../engine/sound';
import type { GameState } from '../engine/types';

export function roundStatus(s: GameState) {
  const r1 = s.r1.validated;
  const r2 = s.r2.applied;
  const r3 = s.r3.teams.length > 0 && s.r3.teams.every((t) => t.validated);
  return { r1, r2, r3 };
}

export function Hub() {
  const state = useGame();
  const done = roundStatus(state);
  const nextKey = !done.r1 ? 'r1' : !done.r2 ? 'r2' : !done.r3 ? 'r3' : 'podium';
  const { title, subtitle, logo } = state.settings;

  const enter = async (key: 'r1' | 'r2' | 'r3' | 'podium') => {
    if (key !== nextKey && !(key !== 'podium' && done[key])) {
      const ok = await confirmDialog({
        title: 'Jump ahead?',
        message: 'The previous round is not finished yet. You can come back to it at any time from the lobby.',
        confirmLabel: 'Go anyway',
      });
      if (!ok) return;
    }
    sfx.whoosh();
    if (key === 'podium') act.podiumOpen();
    else act.goTo(key);
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto px-6 pt-24 pb-32">
      <div className="mx-auto w-full max-w-7xl flex-1">
        <div className="mb-12 flex flex-col items-center text-center">
          {logo && <motion.img initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} src={logo} alt="" className="mb-6 h-20 w-20 rounded-2xl object-contain" />}
          <motion.h1 initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-display text-[clamp(2.5rem,5.5vw,5rem)] leading-none font-black text-shine">
            {title}
          </motion.h1>
          {subtitle && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-4 text-xl text-white/60">{subtitle}</motion.p>}
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {ROUNDS.map((r, i) => {
            const isDone = done[r.key];
            const isNext = nextKey === r.key;
            const Icon = r.icon;
            return (
              <motion.button
                key={r.key}
                disabled={!IS_HOST}
                onClick={() => enter(r.key)}
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.15 + i * 0.1, type: 'spring', stiffness: 160, damping: 20 }}
                whileHover={IS_HOST ? { y: -6 } : undefined}
                className={cx(
                  'group relative overflow-hidden rounded-[32px] p-7 text-left transition',
                  IS_HOST && 'cursor-pointer',
                  isNext ? 'glass-strong' : 'glass',
                  !isNext && !isDone && 'opacity-70',
                )}
                style={isNext ? { boxShadow: `0 0 0 2px ${r.color}99, 0 30px 80px -20px ${r.color}88` } : undefined}
              >
                <div className="absolute -top-16 -right-16 h-48 w-48 rounded-full opacity-30 blur-3xl" style={{ background: r.color }} />
                <div className="relative flex items-start justify-between">
                  <div className="grid h-16 w-16 place-items-center rounded-2xl" style={{ background: `${r.color}26`, color: r.color }}>
                    <Icon size={32} />
                  </div>
                  <div
                    className={cx(
                      'flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tracking-wider uppercase',
                      isDone ? 'bg-emerald-400/15 text-emerald-300' : isNext ? 'bg-white/15 text-white' : 'bg-black/30 text-white/40',
                    )}
                  >
                    {isDone ? <><Check size={13} /> Complete</> : isNext ? <><motion.span animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 1.4, repeat: Infinity }} className="h-2 w-2 rounded-full" style={{ background: r.color }} /> Up next</> : <><Lock size={12} /> Later</>}
                  </div>
                </div>
                <div className="relative mt-8 font-display text-sm font-semibold tracking-[0.3em] text-white/50 uppercase">Round {r.number}</div>
                <div className={cx('relative mt-2 bg-gradient-to-r bg-clip-text font-display text-3xl font-black text-transparent', r.gradient)}>{r.title}</div>
                <div className="relative mt-2 text-white/60">{r.tagline}</div>
                {IS_HOST && (
                  <div className="relative mt-6 flex items-center gap-1 text-sm font-semibold text-white/70 group-hover:text-white">
                    {isDone ? 'Review round' : 'Enter round'} <ChevronRight size={16} />
                  </div>
                )}
              </motion.button>
            );
          })}
        </div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-12">
          <div className="mb-4 text-center font-display text-xs font-semibold tracking-[0.4em] text-white/40 uppercase">{state.participants.length} contestants</div>
          <div className="flex flex-wrap justify-center gap-3">
            {state.participants.map((p, i) => (
              <motion.div
                key={p.id}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.7 + i * 0.03, type: 'spring', stiffness: 300, damping: 20 }}
                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1.5 pr-4 pl-1.5"
              >
                <Avatar id={p.id} name={p.name} size={30} />
                <span className="font-semibold">{p.name}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      <HostBar>
        <Button variant="ghost" icon={<Pencil size={16} />} onClick={() => act.goTo('setup')}>
          Participants
        </Button>
        <Button variant="secondary" icon={<Trophy size={16} />} onClick={() => act.openLeaderboard()}>
          Leaderboard
        </Button>
        {nextKey === 'podium' ? (
          <Button variant="gold" icon={<Trophy size={18} />} onClick={() => enter('podium')}>
            Grand finale
          </Button>
        ) : (
          <Button variant="primary" icon={<Play size={18} fill="currentColor" />} onClick={() => enter(nextKey)}>
            Start Round {ROUNDS.find((r) => r.key === nextKey)!.number}
          </Button>
        )}
      </HostBar>
    </div>
  );
}
