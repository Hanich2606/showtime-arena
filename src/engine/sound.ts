// ─────────────────────────────────────────────────────────────
//  Synthesized game-show sound effects (Web Audio, no assets,
//  works offline). Only the host window plays sounds.
// ─────────────────────────────────────────────────────────────
import { IS_DISPLAY, useGame } from './store';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function ac(): AudioContext | null {
  if (IS_DISPLAY) return null;
  if (!useGame.getState().settings.soundEnabled) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

interface ToneOpts {
  freq: number;
  to?: number;
  dur: number;
  type?: OscillatorType;
  vol?: number;
  delay?: number;
  attack?: number;
}

function tone({ freq, to, dur, type = 'sine', vol = 0.3, delay = 0, attack = 0.01 }: ToneOpts) {
  const c = ac();
  if (!c || !master) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur: number, { vol = 0.2, delay = 0, filter = 1200, q = 0.8, sweepTo }: { vol?: number; delay?: number; filter?: number; q?: number; sweepTo?: number } = {}) {
  const c = ac();
  if (!c || !master) return;
  const t0 = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(filter, t0);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

export const sfx = {
  /** Make sure the audio context is unlocked by a user gesture. */
  unlock() {
    ac();
  },
  click() {
    tone({ freq: 880, to: 660, dur: 0.06, type: 'triangle', vol: 0.12 });
  },
  tick() {
    tone({ freq: 1200, dur: 0.05, type: 'square', vol: 0.06 });
  },
  beep() {
    tone({ freq: 660, dur: 0.18, type: 'sine', vol: 0.3 });
  },
  go() {
    tone({ freq: 880, dur: 0.45, type: 'sawtooth', vol: 0.18 });
    tone({ freq: 1320, dur: 0.45, type: 'sine', vol: 0.2 });
  },
  whoosh() {
    noise(0.45, { vol: 0.25, filter: 400, sweepTo: 4000, q: 1.2 });
  },
  correct() {
    tone({ freq: 784, dur: 0.12, type: 'triangle', vol: 0.3 });
    tone({ freq: 1047, dur: 0.12, type: 'triangle', vol: 0.3, delay: 0.09 });
    tone({ freq: 1568, dur: 0.3, type: 'sine', vol: 0.25, delay: 0.18 });
  },
  pass() {
    tone({ freq: 420, to: 220, dur: 0.25, type: 'triangle', vol: 0.22 });
  },
  buzzer() {
    tone({ freq: 140, dur: 0.9, type: 'sawtooth', vol: 0.25 });
    tone({ freq: 147, dur: 0.9, type: 'square', vol: 0.12 });
  },
  reveal() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, dur: 0.5, type: 'sine', vol: 0.16, delay: i * 0.06 }));
  },
  mystery() {
    tone({ freq: 110, dur: 2.2, type: 'sawtooth', vol: 0.08, attack: 0.6 });
    tone({ freq: 164.8, dur: 2.2, type: 'sine', vol: 0.12, attack: 0.6 });
    tone({ freq: 233, dur: 2.2, type: 'sine', vol: 0.06, attack: 0.9 });
  },
  heartbeat() {
    tone({ freq: 60, dur: 0.18, type: 'sine', vol: 0.5 });
    tone({ freq: 55, dur: 0.2, type: 'sine', vol: 0.4, delay: 0.22 });
  },
  drumroll(seconds = 2.5) {
    const hits = Math.floor(seconds * 18);
    for (let i = 0; i < hits; i++) {
      noise(0.07, { vol: 0.05 + (i / hits) * 0.18, delay: i / 18, filter: 220, q: 0.7 });
    }
    noise(0.6, { vol: 0.35, delay: seconds, filter: 3000, q: 0.4 }); // cymbal
    tone({ freq: 80, dur: 0.5, vol: 0.5, delay: seconds });
  },
  fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    const times = [0, 0.14, 0.28, 0.42, 0.7, 0.84];
    notes.forEach((f, i) => {
      tone({ freq: f, dur: i === notes.length - 1 ? 0.9 : 0.2, type: 'sawtooth', vol: 0.12, delay: times[i] });
      tone({ freq: f / 2, dur: i === notes.length - 1 ? 0.9 : 0.2, type: 'triangle', vol: 0.15, delay: times[i] });
    });
  },
  elimination() {
    tone({ freq: 300, to: 60, dur: 1.1, type: 'sawtooth', vol: 0.22 });
    noise(0.9, { vol: 0.18, filter: 200, sweepTo: 60 });
  },
  score() {
    [660, 880, 1100].forEach((f, i) => tone({ freq: f, dur: 0.1, type: 'square', vol: 0.06, delay: i * 0.05 }));
  },
};
