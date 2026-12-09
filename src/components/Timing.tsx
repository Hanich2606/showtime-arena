import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { sfx } from '../engine/sound';
import type { TimerState } from '../engine/types';
import { formatClock, timerRemaining } from '../engine/utils';
import { IS_HOST, cx } from './ui';

/** Re-renders on every animation frame while `active`. */
export function useNow(active = true, fps = 30): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    // setInterval (not rAF) so timers & cues keep advancing even when the window is in the background
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000 / fps);
    return () => window.clearInterval(id);
  }, [active, fps]);
  return now;
}

/** Remaining ms of a synced timer + host-side expiry callback. */
export function useTimer(timer: TimerState, onExpire?: () => void, tickSound = false) {
  const now = useNow(timer.running);
  const remaining = timerRemaining(timer, now);
  const fired = useRef(false);
  const lastSec = useRef<number | null>(null);

  useEffect(() => {
    if (!timer.running) {
      fired.current = false;
      return;
    }
    if (remaining <= 0 && !fired.current && IS_HOST) {
      fired.current = true;
      onExpire?.();
    }
  }, [remaining, timer.running, onExpire]);

  useEffect(() => {
    if (!IS_HOST || !tickSound || !timer.running) return;
    const s = Math.ceil(remaining / 1000);
    if (s !== lastSec.current) {
      lastSec.current = s;
      if (s <= 10 && s > 0) sfx.tick();
    }
  }, [remaining, tickSound, timer.running]);

  return remaining;
}

// ── 3·2·1·GO splash, synced by timestamp ────────────────────

export function CountdownSplash({
  startedAt,
  onDone,
  steps = ['3', '2', '1', 'GO!'],
  stepMs = 900,
  color = '#38bdf8',
}: {
  startedAt: number;
  onDone?: () => void;
  steps?: string[];
  stepMs?: number;
  color?: string;
}) {
  const now = useNow(true, 60);
  const idx = Math.floor((now - startedAt) / stepMs);
  const done = useRef(false);
  const lastIdx = useRef(-1);

  useEffect(() => {
    if (!IS_HOST) return;
    if (idx !== lastIdx.current && idx >= 0 && idx < steps.length) {
      lastIdx.current = idx;
      if (idx === steps.length - 1) sfx.go();
      else sfx.beep();
    }
    if (idx >= steps.length && !done.current) {
      done.current = true;
      onDone?.();
    }
  }, [idx, steps.length, onDone]);

  const label = idx >= 0 && idx < steps.length ? steps[idx] : null;
  return (
    <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-black/40 backdrop-blur-[2px]">
      <AnimatePresence mode="popLayout">
        {label && (
          <motion.div
            key={label + idx}
            initial={{ scale: 2.6, opacity: 0, filter: 'blur(12px)' }}
            animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 22 }}
            className="font-display text-[22vh] leading-none font-black"
            style={{ color, textShadow: `0 0 60px ${color}, 0 0 140px ${color}88` }}
          >
            {label}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Circular timer ──────────────────────────────────────────

export function TimerRing({
  remaining,
  duration,
  size = 260,
  stroke = 16,
  colors = ['#a3e635', '#fb923c', '#ef4444'],
  className,
  label,
}: {
  remaining: number;
  duration: number;
  size?: number;
  stroke?: number;
  colors?: [string, string, string];
  className?: string;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = duration > 0 ? Math.max(0, Math.min(1, remaining / duration)) : 0;
  const secs = remaining / 1000;
  const color = secs > 30 ? colors[0] : secs > 10 ? colors[1] : colors[2];
  const urgent = secs <= 10 && secs > 0;
  return (
    <div className={cx('relative grid place-items-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(255 255 255 / 0.1)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ filter: `drop-shadow(0 0 12px ${color})`, transition: 'stroke 0.4s' }}
        />
      </svg>
      <motion.div
        className="absolute inset-0 grid place-items-center"
        animate={urgent ? { scale: [1, 1.08, 1] } : { scale: 1 }}
        transition={urgent ? { duration: 1, repeat: Infinity } : undefined}
      >
        <div className="text-center">
          <div className="font-display font-black tabular-nums" style={{ fontSize: size * 0.24, color: urgent ? color : 'white' }}>
            {formatClock(remaining)}
          </div>
          {label && <div className="mt-1 text-xs font-semibold tracking-[0.3em] text-white/50 uppercase">{label}</div>}
        </div>
      </motion.div>
    </div>
  );
}
