import { AnimatePresence, motion } from 'framer-motion';
import {
  Calculator, Coffee, Expand, Home, MonitorUp, Pause, Play, Settings as SettingsIcon, Shrink, Trophy, Volume2, VolumeX,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Backdrop, type Theme } from './components/Backdrop';
import { ConfirmHost } from './components/Modal';
import { ROUNDS } from './components/RoundIntro';
import { Button, IS_HOST, cx } from './components/ui';
import { act, useGame } from './engine/store';
import { sfx } from './engine/sound';
import type { Stage } from './engine/types';
import { Welcome } from './screens/Welcome';
import { Setup } from './screens/Setup';
import { Hub } from './screens/Hub';
import { Round1 } from './screens/round1/Round1';
import { Round2 } from './screens/round2/Round2';
import { Round3 } from './screens/round3/Round3';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { Podium } from './screens/Podium';
import { ScoresModal, SettingsModal } from './screens/HostModals';

function themeFor(stage: Stage, returnStage: Stage | null): Theme {
  const s = stage === 'leaderboard' ? returnStage ?? 'hub' : stage;
  if (s === 'r1') return 'kahoot';
  if (s === 'r2') return 'mrwhite';
  if (s === 'r3') return 'headphone';
  if (s === 'podium') return 'podium';
  return 'default';
}

function useFullscreen() {
  const [fs, setFs] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const on = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  };
  return { fs, toggle };
}

export default function App() {
  const stage = useGame((s) => s.stage);
  const returnStage = useGame((s) => s.returnStage);
  const paused = useGame((s) => s.paused);
  const theme = themeFor(stage, returnStage);

  // unlock audio on the first interaction
  useEffect(() => {
    const unlock = () => sfx.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  useEffect(() => {
    document.title = IS_HOST ? `${useGame.getState().settings.title} · Host` : `${useGame.getState().settings.title} · Live`;
  }, [stage]);

  return (
    <div className="relative h-full w-full">
      <Backdrop theme={theme} />
      {IS_HOST ? <HostChrome /> : <PublicChrome />}
      <main className="relative h-full w-full">
        <>
          <motion.div
            key={stage}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.03, filter: 'blur(10px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.98, filter: 'blur(8px)' }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <StageView stage={stage} />
          </motion.div>
        </>
      </main>
      <AnimatePresence>{paused && <PauseOverlay />}</AnimatePresence>
      {IS_HOST && <ConfirmHost />}
    </div>
  );
}

function StageView({ stage }: { stage: Stage }) {
  switch (stage) {
    case 'welcome':
      return <Welcome />;
    case 'setup':
      return IS_HOST ? <Setup /> : <Welcome />;
    case 'hub':
      return <Hub />;
    case 'r1':
      return <Round1 />;
    case 'r2':
      return <Round2 />;
    case 'r3':
      return <Round3 />;
    case 'leaderboard':
      return <LeaderboardScreen />;
    case 'podium':
      return <Podium />;
  }
}

// ── Host chrome: top bar with every control ─────────────────

const STEPS: { stage: Stage; label: string }[] = [
  { stage: 'hub', label: 'Lobby' },
  { stage: 'r1', label: 'R1 · Kahoot' },
  { stage: 'r2', label: 'R2 · Mr White' },
  { stage: 'r3', label: 'R3 · Headphones' },
  { stage: 'podium', label: 'Finale' },
];

function HostChrome() {
  const stage = useGame((s) => s.stage);
  const returnStage = useGame((s) => s.returnStage);
  const title = useGame((s) => s.settings.title);
  const logo = useGame((s) => s.settings.logo);
  const sound = useGame((s) => s.settings.soundEnabled);
  const paused = useGame((s) => s.paused);
  const hasPlayers = useGame((s) => s.participants.length > 0);
  const r2Phase = useGame((s) => s.r2.phase);
  const { fs, toggle } = useFullscreen();
  const [modal, setModal] = useState<'settings' | 'scores' | null>(null);
  const [hover, setHover] = useState(false);

  // keyboard: F = fullscreen, Esc handled by modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t?.closest?.('input, textarea, select, [contenteditable]')) return;
      if (e.key === 'f' || e.key === 'F') toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (stage === 'welcome' || stage === 'setup') return null;
  // never expose host controls during the private role reveal
  if (stage === 'r2' && r2Phase === 'reveal') return null;

  const current = stage === 'leaderboard' ? returnStage ?? 'hub' : stage;
  const hidden = fs && !hover;

  const openDisplay = () => {
    const url = location.href.split('#')[0] + '#display';
    window.open(url, 'showtime-display', 'popup,width=1280,height=720');
  };

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-[60] h-4" onMouseEnter={() => setHover(true)} />
      <motion.header
        onMouseLeave={() => setHover(false)}
        animate={{ y: hidden ? -90 : 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 36 }}
        className="fixed inset-x-3 top-3 z-[60] flex h-14 items-center gap-3 rounded-2xl glass-strong px-3"
      >
        <button onClick={() => act.goTo('hub')} className="flex min-w-0 cursor-pointer items-center gap-2.5 pr-2">
          {logo ? (
            <img src={logo} alt="" className="h-9 w-9 rounded-xl object-contain" />
          ) : (
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-volt to-violet font-display text-sm font-black">★</div>
          )}
          <span className="hidden max-w-[220px] truncate font-display text-sm font-bold lg:block">{title}</span>
        </button>

        <nav className="mx-auto hidden items-center gap-1 rounded-xl bg-black/30 p-1 md:flex">
          {STEPS.map((s) => {
            const active = current === s.stage;
            const meta = ROUNDS.find((r) => r.key === s.stage);
            return (
              <div
                key={s.stage}
                className={cx(
                  'relative rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors',
                  active ? 'text-white' : 'text-white/40',
                )}
              >
                {active && (
                  <motion.div
                    layoutId="step-pill"
                    className="absolute inset-0 rounded-lg"
                    style={{ background: `linear-gradient(135deg, ${meta?.color ?? '#3b82f6'}66, ${meta?.color ?? '#a855f7'}22)`, border: `1px solid ${meta?.color ?? '#3b82f6'}66` }}
                  />
                )}
                <span className="relative">{s.label}</span>
              </div>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <IconBtn title="Lobby" onClick={() => act.goTo('hub')}>
            <Home size={18} />
          </IconBtn>
          <IconBtn title="Leaderboard" onClick={() => (stage === 'leaderboard' ? act.closeLeaderboard() : act.openLeaderboard())} active={stage === 'leaderboard'} disabled={!hasPlayers}>
            <Trophy size={18} />
          </IconBtn>
          <IconBtn title="Score management (private)" onClick={() => setModal('scores')} disabled={!hasPlayers}>
            <Calculator size={18} />
          </IconBtn>
          <IconBtn title="Settings" onClick={() => setModal('settings')}>
            <SettingsIcon size={18} />
          </IconBtn>
          <div className="mx-1 h-6 w-px bg-white/10" />
          <IconBtn title={paused ? 'Resume' : 'Pause / intermission'} onClick={() => act.togglePause()} active={paused}>
            {paused ? <Play size={18} /> : <Pause size={18} />}
          </IconBtn>
          <IconBtn title="Open public display (projector window)" onClick={openDisplay}>
            <MonitorUp size={18} />
          </IconBtn>
          <IconBtn title={sound ? 'Mute sounds' : 'Enable sounds'} onClick={() => act.updateSettings((s) => void (s.soundEnabled = !s.soundEnabled))}>
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </IconBtn>
          <IconBtn title={fs ? 'Exit fullscreen (F)' : 'Presentation fullscreen (F)'} onClick={toggle}>
            {fs ? <Shrink size={18} /> : <Expand size={18} />}
          </IconBtn>
        </div>
      </motion.header>
      <SettingsModal open={modal === 'settings'} onClose={() => setModal(null)} />
      <ScoresModal open={modal === 'scores'} onClose={() => setModal(null)} />
    </>
  );
}

function IconBtn({ children, title, onClick, active, disabled }: { children: ReactNode; title: string; onClick: () => void; active?: boolean; disabled?: boolean }) {
  return (
    <button
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={() => {
        sfx.click();
        onClick();
      }}
      className={cx(
        'grid h-10 w-10 cursor-pointer place-items-center rounded-xl transition disabled:pointer-events-none disabled:opacity-30',
        active ? 'bg-white/20 text-white' : 'text-white/65 hover:bg-white/10 hover:text-white',
      )}
    >
      {children}
    </button>
  );
}

// ── Public display chrome: discreet round indicator ─────────

function PublicChrome() {
  const stage = useGame((s) => s.stage);
  const returnStage = useGame((s) => s.returnStage);
  const title = useGame((s) => s.settings.title);
  const logo = useGame((s) => s.settings.logo);
  const { fs, toggle } = useFullscreen();
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    let t = window.setTimeout(() => setIdle(true), 2500);
    const move = () => {
      setIdle(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => setIdle(true), 2500);
    };
    window.addEventListener('mousemove', move);
    return () => {
      window.removeEventListener('mousemove', move);
      window.clearTimeout(t);
    };
  }, []);

  const current = stage === 'leaderboard' ? returnStage : stage;
  const meta = ROUNDS.find((r) => r.key === current);
  const showChip = stage !== 'welcome' && stage !== 'setup';

  return (
    <>
      {showChip && (
        <div className="pointer-events-none fixed top-5 left-6 z-[60] flex items-center gap-3">
          {logo && <img src={logo} alt="" className="h-10 w-10 rounded-xl object-contain" />}
          <div>
            <div className="font-display text-sm font-bold text-white/80">{title}</div>
            <div className="text-xs font-semibold tracking-[0.25em] uppercase" style={{ color: meta?.color ?? '#f8c94a' }}>
              {meta ? `Round ${meta.number} · ${meta.title}` : stage === 'podium' ? 'Grand Finale' : stage === 'leaderboard' ? 'Leaderboard' : 'Lobby'}
            </div>
          </div>
        </div>
      )}
      <motion.div animate={{ opacity: idle ? 0 : 1 }} className="fixed top-4 right-4 z-[60]">
        <Button size="sm" variant="secondary" onClick={toggle} icon={fs ? <Shrink size={16} /> : <Expand size={16} />} silent>
          {fs ? 'Exit fullscreen' : 'Fullscreen'}
        </Button>
      </motion.div>
      <style>{idle ? 'body{cursor:none}' : ''}</style>
    </>
  );
}

function PauseOverlay() {
  const title = useGame((s) => s.settings.title);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[75] grid place-items-center bg-[#04061a]/85 backdrop-blur-xl"
    >
      <div className="text-center">
        <motion.div animate={{ rotate: [0, -8, 8, 0] }} transition={{ duration: 3, repeat: Infinity }} className="mx-auto mb-8 grid h-28 w-28 place-items-center rounded-[32px] bg-gradient-to-br from-volt/40 to-violet/40">
          <Coffee size={56} />
        </motion.div>
        <div className="font-display text-xs font-semibold tracking-[0.5em] text-white/50 uppercase">{title}</div>
        <h1 className="mt-4 font-display text-[clamp(3rem,7vw,6rem)] font-black text-shine">Intermission</h1>
        <p className="mt-3 text-2xl text-white/60">We'll be right back.</p>
        {IS_HOST && (
          <Button variant="primary" size="lg" className="mt-10" icon={<Play size={20} />} onClick={() => act.togglePause()}>
            Resume the show
          </Button>
        )}
      </div>
    </motion.div>
  );
}
