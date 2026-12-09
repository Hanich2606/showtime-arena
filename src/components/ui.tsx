import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { sfx } from '../engine/sound';
import { hueFor, initials } from '../engine/utils';
import { IS_DISPLAY } from '../engine/store';

export const IS_HOST = !IS_DISPLAY;

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

// ── Button ──────────────────────────────────────────────────

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold' | 'success' | 'mystery' | 'kahoot' | 'party';
type Size = 'sm' | 'md' | 'lg' | 'xl';

const variants: Record<Variant, string> = {
  primary: 'bg-gradient-to-r from-volt via-violet to-neon text-white shadow-[0_10px_40px_-10px_rgba(168,85,247,0.8)] hover:brightness-110',
  secondary: 'glass text-white hover:bg-white/15',
  ghost: 'text-white/70 hover:text-white hover:bg-white/10',
  danger: 'bg-gradient-to-r from-rose-600 to-red-500 text-white shadow-[0_10px_40px_-12px_rgba(239,68,68,0.8)] hover:brightness-110',
  gold: 'bg-gradient-to-b from-[#ffe9a8] via-gold to-gold-deep text-[#2a1a00] shadow-[0_10px_40px_-10px_rgba(248,201,74,0.8)] hover:brightness-110',
  success: 'bg-gradient-to-r from-emerald-500 to-lime-500 text-[#03200f] shadow-[0_10px_40px_-12px_rgba(132,204,22,0.8)] hover:brightness-110',
  mystery: 'bg-gradient-to-r from-[#5b21b6] via-[#7c3aed] to-[#be123c] text-white shadow-[0_10px_40px_-10px_rgba(124,58,237,0.9)] hover:brightness-110',
  kahoot: 'bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500 text-white shadow-[0_10px_40px_-10px_rgba(59,130,246,0.9)] hover:brightness-110',
  party: 'bg-gradient-to-r from-lime-400 via-amber-400 to-orange-500 text-[#1f1300] shadow-[0_10px_40px_-10px_rgba(251,146,60,0.9)] hover:brightness-110',
};

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm gap-1.5 rounded-xl',
  md: 'h-11 px-5 text-[15px] gap-2 rounded-2xl',
  lg: 'h-14 px-7 text-lg gap-2.5 rounded-2xl',
  xl: 'h-20 px-10 text-2xl gap-3 rounded-3xl font-display',
};

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  silent?: boolean;
}

export function Button({ variant = 'secondary', size = 'md', icon, className, children, silent, onClick, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      onClick={(e) => {
        if (!silent) sfx.click();
        onClick?.(e);
      }}
      className={cx(
        'inline-flex select-none items-center justify-center font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 cursor-pointer',
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

// ── Avatar ──────────────────────────────────────────────────

export function Avatar({ id, name, size = 40, className }: { id: string; name: string; size?: number; className?: string }) {
  const h = hueFor(id);
  return (
    <div
      className={cx('grid shrink-0 place-items-center rounded-full font-display font-bold text-white', className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(135deg, hsl(${h} 85% 60%), hsl(${(h + 50) % 360} 80% 45%))`,
        boxShadow: `0 0 0 2px rgb(255 255 255 / 0.15), 0 8px 24px -8px hsl(${h} 90% 50% / 0.8)`,
      }}
    >
      {initials(name)}
    </div>
  );
}

// ── Animated counter ────────────────────────────────────────

export function AnimatedNumber({ value, from, duration = 1.2, className }: { value: number; from?: number; duration?: number; className?: string }) {
  const mv = useMotionValue(from ?? value);
  const rounded = useTransform(mv, (v) => Math.round(v).toLocaleString());
  const first = useRef(true);
  useEffect(() => {
    if (first.current && from === undefined) {
      first.current = false;
      mv.set(value);
      return;
    }
    first.current = false;
    const c = animate(mv, value, { duration, ease: [0.16, 1, 0.3, 1] });
    return () => c.stop();
  }, [value, duration, mv, from]);
  return <motion.span className={className}>{rounded}</motion.span>;
}

// ── Form controls ───────────────────────────────────────────

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl px-1 py-2">
      <span>
        <span className="block font-medium text-white">{label}</span>
        {hint && <span className="block text-sm text-white/50">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-gradient-to-r from-volt to-violet' : 'bg-white/15')}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 600, damping: 35 }}
          className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow', checked ? 'right-1' : 'left-1')}
        />
      </button>
    </label>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  const { label, className, ...rest } = props;
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-sm font-medium text-white/60">{label}</span>}
      <input
        {...rest}
        className={cx(
          'h-12 w-full rounded-2xl border border-white/10 bg-white/[0.06] px-4 text-white placeholder-white/30 outline-none transition focus:border-electric/70 focus:bg-white/[0.09] focus:ring-4 focus:ring-electric/15',
          className,
        )}
      />
    </label>
  );
}

export function NumberInput({ value, onChange, min, max, step = 1, className, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; className?: string; label?: string }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = (s: string) => {
    let n = Number(s);
    if (!Number.isFinite(n) || s.trim() === '') n = value;
    if (min !== undefined) n = Math.max(min, n);
    if (max !== undefined) n = Math.min(max, n);
    onChange(n);
    setText(String(n));
  };
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-sm font-medium text-white/60">{label}</span>}
      <input
        type="number"
        value={text}
        step={step}
        onChange={(e) => setText(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && commit((e.target as HTMLInputElement).value)}
        className={cx(
          'h-11 w-24 rounded-xl border border-white/10 bg-white/[0.06] px-3 text-center font-display text-white outline-none transition focus:border-electric/70 focus:ring-4 focus:ring-electric/15',
          className,
        )}
      />
    </label>
  );
}

// ── Host-only secret wrapper (blurred until explicitly revealed) ──

export function HostSecret({ children, label = 'Host eyes only', className }: { children: ReactNode; label?: string; className?: string }) {
  const [shown, setShown] = useState(false);
  if (!IS_HOST) return null;
  return (
    <div className={cx('relative', className)}>
      <div className={cx('transition-all duration-300', !shown && 'pointer-events-none select-none blur-xl')}>{children}</div>
      {!shown ? (
        <button
          onClick={() => setShown(true)}
          className="absolute inset-0 grid cursor-pointer place-items-center rounded-2xl bg-black/30 text-center"
        >
          <span className="flex items-center gap-2 rounded-full border border-white/15 bg-black/60 px-4 py-2 text-sm font-semibold text-white/90">
            <Eye size={16} /> {label} — click to reveal
          </span>
        </button>
      ) : (
        <button
          onClick={() => setShown(false)}
          className="absolute -top-3 right-3 flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-black/80 px-3 py-1 text-xs font-semibold text-white/80 hover:text-white"
        >
          <EyeOff size={13} /> Hide
        </button>
      )}
    </div>
  );
}

// ── Press & hold (guards host-only exits from curious players) ──

export function HoldButton({ onDone, children, ms = 1200, className }: { onDone: () => void; children: ReactNode; ms?: number; className?: string }) {
  const [p, setP] = useState(0);
  const raf = useRef<number | null>(null);
  const start = useRef(0);
  const stop = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
    setP(0);
  };
  const begin = () => {
    start.current = performance.now();
    const loop = () => {
      const v = Math.min(1, (performance.now() - start.current) / ms);
      setP(v);
      if (v >= 1) {
        stop();
        onDone();
        return;
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
  };
  return (
    <button
      onPointerDown={begin}
      onPointerUp={stop}
      onPointerLeave={stop}
      className={cx('relative overflow-hidden rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs font-semibold text-white/60 select-none cursor-pointer', className)}
    >
      <span className="absolute inset-y-0 left-0 bg-white/20" style={{ width: `${p * 100}%` }} />
      <span className="relative">{children}</span>
    </button>
  );
}

// ── Layout helpers ──────────────────────────────────────────

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('font-display text-xs font-semibold tracking-[0.35em] uppercase text-white/55', className)}>{children}</div>;
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('glass rounded-3xl p-6', className)}>{children}</div>;
}

/** Fixed bottom host dock — not rendered on the public display. */
export function HostBar({ children, className }: { children: ReactNode; className?: string }) {
  if (!IS_HOST) return null;
  return (
    <motion.div
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28, delay: 0.15 }}
      className={cx('fixed bottom-5 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-3xl glass-strong p-2.5', className)}
    >
      <span className="hidden pl-2 pr-1 text-[10px] font-bold tracking-[0.25em] text-white/35 uppercase xl:inline">Host</span>
      {children}
    </motion.div>
  );
}

export function HostOnly({ children }: { children: ReactNode }) {
  return IS_HOST ? <>{children}</> : null;
}
