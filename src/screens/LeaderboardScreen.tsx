import { motion } from 'framer-motion';
import { ArrowLeft, RotateCcw, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Leaderboard } from '../components/Leaderboard';
import { Button, HostBar, IS_HOST } from '../components/ui';
import { act, useGame } from '../engine/store';
import { sfx } from '../engine/sound';

export function LeaderboardScreen() {
  const participants = useGame((s) => s.participants);
  const snapshot = useGame((s) => s.snapshot);
  const [replay, setReplay] = useState(0);

  useEffect(() => {
    if (IS_HOST) sfx.whoosh();
  }, [replay]);

  return (
    <div className="h-full overflow-y-auto px-6 pt-24 pb-32">
      <div className="mx-auto max-w-6xl">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-10 flex flex-col items-center text-center">
          <motion.div initial={{ rotate: -20, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 12 }} className="mb-5 grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-b from-[#fff1b8] via-gold to-gold-deep text-[#2a1a00] shadow-[0_0_80px_-10px_rgba(248,201,74,0.8)]">
            <Trophy size={40} />
          </motion.div>
          <div className="font-display text-sm font-semibold tracking-[0.4em] text-white/50 uppercase">Overall standings</div>
          <h1 className="mt-2 font-display text-[clamp(2.5rem,5vw,4.5rem)] font-black text-shine">Leaderboard</h1>
        </motion.div>
        <Leaderboard key={replay} participants={participants} snapshot={snapshot} />
      </div>
      <HostBar>
        <Button variant="ghost" icon={<RotateCcw size={16} />} onClick={() => setReplay((r) => r + 1)}>
          Replay animation
        </Button>
        <Button variant="primary" icon={<ArrowLeft size={16} />} onClick={() => act.closeLeaderboard()}>
          Back
        </Button>
      </HostBar>
    </div>
  );
}
