import { motion } from 'framer-motion';
import { Headphones, Play, Sparkles, VenetianMask, Zap } from 'lucide-react';
import { useMemo } from 'react';
import { Button, IS_HOST } from '../components/ui';
import { act, useGame } from '../engine/store';
import { sfx } from '../engine/sound';

export function Welcome() {
  const title = useGame((s) => s.settings.title);
  const subtitle = useGame((s) => s.settings.subtitle);
  const logo = useGame((s) => s.settings.logo);
  const hasPlayers = useGame((s) => s.participants.length > 0);
  const stars = useMemo(
    () => Array.from({ length: 40 }, (_, i) => ({ i, x: Math.random() * 100, y: Math.random() * 100, d: 2 + Math.random() * 4, s: 1 + Math.random() * 2.5 })),
    [],
  );
  const words = (IS_HOST && !hasPlayers ? 'Showtime Arena' : title).split(' ');

  return (
    <div className="relative grid h-full place-items-center overflow-hidden px-6">
      {stars.map((s) => (
        <motion.div
          key={s.i}
          className="absolute rounded-full bg-white"
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s }}
          animate={{ opacity: [0.1, 0.9, 0.1] }}
          transition={{ duration: s.d, repeat: Infinity, delay: s.d / 2 }}
        />
      ))}

      {/* rotating halo */}
      <div className="absolute left-1/2 top-1/2 h-[80vmin] w-[80vmin] -translate-x-1/2 -translate-y-1/2 animate-spin-slow rounded-full opacity-40" style={{ background: 'conic-gradient(from 0deg, transparent, #3b82f6, transparent 30%, #a855f7, transparent 60%, #f472b6, transparent 90%)', filter: 'blur(60px)' }} />

      <div className="relative z-10 flex flex-col items-center text-center">
        {logo && (
          <motion.img initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} src={logo} alt="" className="mb-8 h-28 w-28 rounded-3xl object-contain" />
        )}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mb-6 flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm font-semibold tracking-[0.3em] text-white/70 uppercase">
          <Sparkles size={14} className="text-gold" /> Live competition
        </motion.div>
        <h1 className="font-display text-[clamp(3rem,10vw,10rem)] leading-[0.92] font-black">
          {words.map((w, i) => (
            <motion.span
              key={i}
              className="mx-[0.12em] inline-block text-shine"
              initial={{ y: 80, opacity: 0, rotateX: -80 }}
              animate={{ y: 0, opacity: 1, rotateX: 0 }}
              transition={{ delay: 0.35 + i * 0.15, type: 'spring', stiffness: 120, damping: 14 }}
            >
              {w}
            </motion.span>
          ))}
        </h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="mt-6 max-w-2xl text-2xl text-white/65">
          {IS_HOST && !hasPlayers ? 'The live game-show platform for your competition.' : subtitle || 'The show is about to begin…'}
        </motion.p>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }} className="mt-12 flex items-center gap-4">
          {[Zap, VenetianMask, Headphones].map((Icon, i) => (
            <motion.div
              key={i}
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.3 }}
              className="grid h-16 w-16 place-items-center rounded-2xl glass"
              style={{ color: ['#38bdf8', '#a855f7', '#a3e635'][i] }}
            >
              <Icon size={30} />
            </motion.div>
          ))}
        </motion.div>

        {IS_HOST ? (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.5 }} className="mt-14">
            <Button
              variant="primary"
              size="xl"
              icon={<Play size={26} fill="currentColor" />}
              onClick={() => {
                sfx.whoosh();
                act.goTo('setup');
              }}
            >
              {hasPlayers ? 'Edit competition' : 'Create the competition'}
            </Button>
          </motion.div>
        ) : (
          <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 2.5, repeat: Infinity }} className="mt-14 font-display text-sm tracking-[0.5em] text-white/60 uppercase">
            Get ready
          </motion.div>
        )}
      </div>
    </div>
  );
}
