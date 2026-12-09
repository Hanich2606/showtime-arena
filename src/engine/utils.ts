import type { TimerState } from './types';

/** Cryptographically strong random integer in [0, max). Works on file:// and http. */
export function randomInt(max: number): number {
  if (max <= 0) return 0;
  const buf = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / max) * max;
  let x: number;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % max;
}

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick<T>(arr: readonly T[]): T {
  return arr[randomInt(arr.length)];
}

export function uid(prefix = ''): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return prefix + Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 10);
}

// ── Timer helpers (timestamp based so every window agrees) ──

export function makeTimer(seconds: number): TimerState {
  const ms = Math.max(1, seconds) * 1000;
  return { running: false, endsAt: null, remainingMs: ms, durationMs: ms };
}

export function timerRemaining(t: TimerState, now = Date.now()): number {
  if (t.running && t.endsAt) return Math.max(0, t.endsAt - now);
  return Math.max(0, t.remainingMs);
}

export function startTimer(t: TimerState, now = Date.now()): TimerState {
  if (t.running) return t;
  return { ...t, running: true, endsAt: now + t.remainingMs };
}

export function pauseTimer(t: TimerState, now = Date.now()): TimerState {
  if (!t.running) return t;
  return { ...t, running: false, endsAt: null, remainingMs: timerRemaining(t, now) };
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Stable pleasant hue per participant id. */
export function hueFor(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
  return h;
}
