import { motion } from 'framer-motion';
import { Headphones, Trophy, VenetianMask, Zap, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Theme } from './Backdrop';
import { cx } from './ui';

export interface RoundMeta {
  key: 'r1' | 'r2' | 'r3';
  number: number;
  title: string;
  tagline: string;
  theme: Theme;
  icon: LucideIcon;
  color: string;
  gradient: string;
}

export const ROUNDS: RoundMeta[] = [
  {
    key: 'r1',
    number: 1,
    title: 'Kahoot Quiz',
    tagline: 'Speed. Knowledge. Glory.',
    theme: 'kahoot',
    icon: Zap,
    color: '#38bdf8',
    gradient: 'from-sky-300 via-blue-400 to-indigo-400',
  },
  {
    key: 'r2',
    number: 2,
    title: 'Mr White',
    tagline: 'Trust no one.',
    theme: 'mrwhite',
    icon: VenetianMask,
    color: '#a855f7',
    gradient: 'from-violet-300 via-fuchsia-400 to-rose-500',
  },
  {
    key: 'r3',
    number: 3,
    title: 'Headphone Challenge',
    tagline: 'Can you hear me now?!',
    theme: 'headphone',
    icon: Headphones,
    color: '#a3e635',
    gradient: 'from-lime-300 via-amber-300 to-orange-400',
  },
];

export const FINAL_META = { title: 'Grand Finale', icon: Trophy, color: '#f8c94a' };

/** Big cinematic round title card. */
export function RoundTitle({ meta, children, mystery }: { meta: RoundMeta; children?: ReactNode; mystery?: boolean }) {
  const Icon = meta.icon;
  return (
    <div className="flex flex-col items-center text-center">
      <motion.div
        initial={{ scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 200, damping: 14, delay: 0.1 }}
        className="relative mb-8 grid h-32 w-32 place-items-center rounded-[36px]"
        style={{ background: `radial-gradient(circle at 30% 30%, ${meta.color}66, ${meta.color}11)`, boxShadow: `0 0 80px -10px ${meta.color}` }}
      >
        <motion.div
          className="absolute inset-0 rounded-[36px] border-2"
          style={{ borderColor: `${meta.color}88` }}
          animate={{ scale: [1, 1.25], opacity: [0.8, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
        <Icon size={64} color="white" strokeWidth={1.6} />
      </motion.div>
      <motion.div
        initial={{ opacity: 0, letterSpacing: '1em' }}
        animate={{ opacity: 1, letterSpacing: '0.45em' }}
        transition={{ duration: 1, delay: 0.2 }}
        className={cx('mb-4 text-lg font-semibold text-white/70 uppercase', mystery ? 'font-mystery' : 'font-display')}
      >
        Round {meta.number}
      </motion.div>
      <motion.h1
        initial={{ y: 40, opacity: 0, filter: 'blur(14px)' }}
        animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
        transition={{ duration: 0.9, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className={cx(
          'bg-gradient-to-b bg-clip-text pb-2 text-transparent',
          meta.gradient,
          mystery ? 'font-mystery text-[clamp(3.5rem,9vw,9rem)] font-black tracking-wide' : 'font-display text-[clamp(3rem,8vw,8rem)] font-black leading-[0.95]',
        )}
      >
        {meta.title}
      </motion.h1>
      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8 }}
        className={cx('mt-4 text-2xl text-white/70', mystery && 'font-mystery italic')}
      >
        {meta.tagline}
      </motion.p>
      {children && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }} className="mt-10 w-full">
          {children}
        </motion.div>
      )}
    </div>
  );
}

export function RuleCards({ rules, accent }: { rules: { icon: ReactNode; title: string; text: string }[]; accent: string }) {
  return (
    <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-3">
      {rules.map((r, i) => (
        <motion.div
          key={r.title}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.2 + i * 0.12 }}
          className="glass rounded-3xl p-5 text-left"
        >
          <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl" style={{ background: `${accent}26`, color: accent }}>
            {r.icon}
          </div>
          <div className="mb-1 font-display text-base font-bold">{r.title}</div>
          <div className="text-[15px] leading-snug text-white/65">{r.text}</div>
        </motion.div>
      ))}
    </div>
  );
}
