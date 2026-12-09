import { motion, AnimatePresence } from 'framer-motion';
import { memo } from 'react';

export type Theme = 'default' | 'kahoot' | 'mrwhite' | 'headphone' | 'podium';

const palettes: Record<Theme, { base: string; blobs: [string, string, string]; grid: boolean }> = {
  default: {
    base: 'radial-gradient(ellipse at 50% -10%, #1b2a7a 0%, #0a1036 45%, #04061a 100%)',
    blobs: ['#3b82f6', '#a855f7', '#22d3ee'],
    grid: true,
  },
  kahoot: {
    base: 'radial-gradient(ellipse at 50% -10%, #1d4ed8 0%, #0b1a5c 45%, #040a26 100%)',
    blobs: ['#38bdf8', '#6366f1', '#2563eb'],
    grid: true,
  },
  mrwhite: {
    base: 'radial-gradient(ellipse at 50% 0%, #2a0d4a 0%, #12061f 50%, #050208 100%)',
    blobs: ['#7c3aed', '#be123c', '#4c1d95'],
    grid: false,
  },
  headphone: {
    base: 'radial-gradient(ellipse at 50% -10%, #0f5132 0%, #0b2a2a 40%, #070d16 100%)',
    blobs: ['#a3e635', '#fb923c', '#f472b6'],
    grid: true,
  },
  podium: {
    base: 'radial-gradient(ellipse at 50% 0%, #1a1530 0%, #07060f 55%, #000 100%)',
    blobs: ['#f8c94a', '#7c5a12', '#3b2f6b'],
    grid: false,
  },
};

export const Backdrop = memo(function Backdrop({ theme }: { theme: Theme }) {
  const p = palettes[theme];
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <AnimatePresence>
        <motion.div
          key={theme}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.1 }}
          style={{ background: p.base }}
        >
          <div className="backdrop-blob" style={{ width: '48vw', height: '48vw', left: '-12vw', top: '-14vw', background: p.blobs[0], opacity: 0.28 }} />
          <div className="backdrop-blob" style={{ width: '42vw', height: '42vw', right: '-10vw', top: '10vh', background: p.blobs[1], opacity: 0.24, animationDelay: '-3s', animationDuration: '12s' }} />
          <div className="backdrop-blob" style={{ width: '38vw', height: '38vw', left: '30vw', bottom: '-22vw', background: p.blobs[2], opacity: 0.2, animationDelay: '-6s', animationDuration: '14s' }} />
          {p.grid && <div className="backdrop-grid absolute inset-0" />}
          {theme === 'mrwhite' && <Fog />}
          {theme === 'podium' && <Spotlights />}
        </motion.div>
      </AnimatePresence>
      <div className="vignette absolute inset-0" />
    </div>
  );
});

function Fog() {
  return (
    <div className="absolute inset-0 opacity-60">
      <div
        className="absolute inset-x-[-20%] bottom-[-10%] h-[55%] animate-float"
        style={{ background: 'radial-gradient(ellipse at center, rgb(124 58 237 / 0.25), transparent 65%)', animationDuration: '16s' }}
      />
      <div
        className="absolute inset-x-[-10%] top-[20%] h-[40%] animate-float"
        style={{ background: 'radial-gradient(ellipse at 30% 50%, rgb(190 18 60 / 0.16), transparent 60%)', animationDuration: '20s', animationDelay: '-8s' }}
      />
    </div>
  );
}

function Spotlights() {
  return (
    <>
      <div
        className="absolute left-1/2 top-[-10%] h-[120%] w-[60vw] -translate-x-1/2"
        style={{ background: 'conic-gradient(from 180deg at 50% 0%, transparent 160deg, rgb(248 201 74 / 0.12) 180deg, transparent 200deg)' }}
      />
      <div
        className="absolute left-[15%] top-[-10%] h-[120%] w-[40vw] origin-top -rotate-12"
        style={{ background: 'conic-gradient(from 180deg at 50% 0%, transparent 165deg, rgb(255 255 255 / 0.05) 180deg, transparent 195deg)' }}
      />
      <div
        className="absolute right-[15%] top-[-10%] h-[120%] w-[40vw] origin-top rotate-12"
        style={{ background: 'conic-gradient(from 180deg at 50% 0%, transparent 165deg, rgb(255 255 255 / 0.05) 180deg, transparent 195deg)' }}
      />
    </>
  );
}
