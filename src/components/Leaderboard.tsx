import { motion } from 'framer-motion';
import { ChevronDown, ChevronUp, Crown, Minus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { rankBy, rankParticipants, type Ranked } from '../engine/scoring';
import type { Participant, Snapshot } from '../engine/types';
import { AnimatedNumber, Avatar, cx } from './ui';

const medal = (rank: number) =>
  rank === 1
    ? 'from-[#fff1b8] via-gold to-gold-deep text-[#2a1a00]'
    : rank === 2
      ? 'from-white via-silver to-slate-400 text-slate-900'
      : rank === 3
        ? 'from-[#ffd2a8] via-bronze to-[#8a4f22] text-[#2a1200]'
        : 'from-white/15 to-white/5 text-white';

/**
 * Public leaderboard: totals & ranks only. When a snapshot exists it first shows the
 * previous standings, then animates every row to its new position.
 */
export function Leaderboard({
  participants,
  snapshot,
  animateFromSnapshot = true,
  scoreOf,
  accent = '#38bdf8',
}: {
  participants: Participant[];
  snapshot?: Snapshot | null;
  animateFromSnapshot?: boolean;
  /** Custom score (e.g. a single round). Defaults to grand total. */
  scoreOf?: (p: Participant) => number;
  accent?: string;
}) {
  const current = useMemo(
    () => (scoreOf ? rankBy(participants, scoreOf) : rankParticipants(participants)),
    [participants, scoreOf],
  );
  const canAnimate = animateFromSnapshot && !scoreOf && !!snapshot;
  const [phase, setPhase] = useState<'before' | 'after'>(canAnimate ? 'before' : 'after');

  useEffect(() => {
    if (!canAnimate) return;
    setPhase('before');
    const t = setTimeout(() => setPhase('after'), 1100);
    return () => clearTimeout(t);
  }, [canAnimate, snapshot?.at]);

  const rows: (Ranked & { from: number; delta: number })[] = useMemo(() => {
    if (phase === 'before' && snapshot) {
      return participants
        .map((p) => ({
          participant: p,
          total: snapshot.totals[p.id] ?? 0,
          rank: snapshot.ranks[p.id] ?? participants.length,
          from: snapshot.totals[p.id] ?? 0,
          delta: 0,
        }))
        .sort((a, b) => a.rank - b.rank || a.participant.name.localeCompare(b.participant.name));
    }
    return current.map((r) => {
      const prevRank = canAnimate && snapshot ? snapshot.ranks[r.participant.id] : undefined;
      return {
        ...r,
        from: canAnimate && snapshot ? snapshot.totals[r.participant.id] ?? 0 : r.total,
        delta: prevRank !== undefined ? prevRank - r.rank : 0,
      };
    });
  }, [phase, snapshot, participants, current, canAnimate]);

  const twoCols = participants.length > 9;
  const dense = participants.length > 16;

  return (
    <div className={cx('grid w-full gap-x-6', twoCols ? 'grid-cols-2' : 'grid-cols-1', dense ? 'gap-y-1.5' : 'gap-y-2.5')}>
      {rows.map((r, i) => {
        const isTop = r.rank <= 3;
        const up = phase === 'after' && r.delta > 0;
        const down = phase === 'after' && r.delta < 0;
        return (
          <motion.div
            layout
            key={r.participant.id}
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{
              layout: { type: 'spring', stiffness: 120, damping: 20 },
              opacity: { delay: i * 0.04 },
              x: { delay: i * 0.04, type: 'spring', stiffness: 200, damping: 24 },
            }}
            className={cx(
              'relative flex items-center gap-4 overflow-hidden rounded-2xl border px-4',
              dense ? 'h-12' : twoCols ? 'h-14' : 'h-16',
              isTop ? 'border-white/20 bg-white/[0.09]' : 'border-white/8 bg-white/[0.04]',
            )}
            style={up ? { boxShadow: `0 0 0 1px ${accent}55, 0 0 30px -8px #4ade80` } : undefined}
          >
            {up && (
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-emerald-400/25 to-transparent"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 1, 0] }}
                transition={{ duration: 1.8, delay: 0.3 }}
              />
            )}
            <div
              className={cx(
                'relative grid shrink-0 place-items-center rounded-xl bg-gradient-to-b font-display font-black',
                medal(r.rank),
                dense ? 'h-8 w-8 text-sm' : 'h-10 w-10 text-base',
              )}
            >
              {r.rank === 1 && !dense ? <Crown size={18} strokeWidth={2.5} /> : r.rank}
            </div>
            <Avatar id={r.participant.id} name={r.participant.name} size={dense ? 30 : 38} />
            <div className={cx('relative min-w-0 flex-1 truncate font-semibold', dense ? 'text-base' : 'text-xl')}>{r.participant.name}</div>
            <div className="relative w-12 shrink-0">
              {up && (
                <motion.span initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex items-center text-sm font-bold text-emerald-400">
                  <ChevronUp size={18} strokeWidth={3} />
                  {r.delta}
                </motion.span>
              )}
              {down && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 0.6 }} className="flex items-center text-sm font-semibold text-sky-200/70">
                  <ChevronDown size={16} strokeWidth={2.5} />
                  {-r.delta}
                </motion.span>
              )}
              {phase === 'after' && canAnimate && r.delta === 0 && <Minus size={14} className="text-white/20" />}
            </div>
            <div className={cx('relative w-24 shrink-0 text-right font-display font-bold tabular-nums', dense ? 'text-lg' : 'text-2xl', isTop && 'text-gold')}>
              <AnimatedNumber value={r.total} from={r.from} duration={1.4} />
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
