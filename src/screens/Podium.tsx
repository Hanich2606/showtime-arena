import { AnimatePresence, motion } from 'framer-motion';
import { Crown, FileJson, FileSpreadsheet, ListOrdered, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { confirmDialog } from '../components/Modal';
import { CountdownSplash, useNow } from '../components/Timing';
import { AnimatedNumber, Avatar, Button, HostBar, IS_HOST, cx } from '../components/ui';
import { burst, fireworks, sideCannons } from '../components/confetti';
import { exportCSV, exportJSON } from '../engine/export';
import { rankParticipants } from '../engine/scoring';
import { act, useGame } from '../engine/store';
import { sfx } from '../engine/sound';
import { ordinal } from '../engine/utils';

const PLACE = [
  { color: '#f8c94a', glow: 'rgba(248,201,74,0.9)', grad: 'from-[#fff1b8] via-[#f8c94a] to-[#a8740f]', h: 'h-[34vh]', label: 'Champion' },
  { color: '#d7deea', glow: 'rgba(215,222,234,0.8)', grad: 'from-white via-[#d7deea] to-[#7c8698]', h: 'h-[25vh]', label: 'Second place' },
  { color: '#d08a4e', glow: 'rgba(208,138,78,0.8)', grad: 'from-[#ffd2a8] via-[#d08a4e] to-[#7a4219]', h: 'h-[18vh]', label: 'Third place' },
];

/** Delay inside a reveal step before the name appears (drumroll). */
const SUSPENSE = [0, 0, 1600, 1600, 2600, 0];

export function Podium() {
  const participants = useGame((s) => s.participants);
  const { step, at } = useGame((s) => s.podium);
  const ranked = rankParticipants(participants);
  const top = ranked.slice(0, 3);
  const now = useNow(step >= 2 && step <= 4);
  const elapsed = now - at;
  const suspense = step >= 2 && step <= 4 && elapsed < SUSPENSE[step];
  const fired = useRef('');

  // place index (0 = 1st) revealed so far
  const revealed = (place: number) => {
    const needed = place === 2 ? 2 : place === 1 ? 3 : 4;
    if (step > needed) return true;
    return step === needed && !suspense;
  };

  // host-side sound & celebration cues
  useEffect(() => {
    if (!IS_HOST) return;
    const key = `${at}-${step}-${suspense}`;
    if (fired.current === key) return;
    fired.current = key;
    if (step >= 2 && step <= 4 && suspense) sfx.drumroll(SUSPENSE[step] / 1000);
    if (step === 2 && !suspense) { sfx.reveal(); burst(['#d08a4e', '#ffd2a8', '#fff'], 80); }
    if (step === 3 && !suspense) { sfx.reveal(); burst(['#d7deea', '#ffffff'], 100); }
    if (step === 4 && !suspense) { sfx.fanfare(); fireworks(4500); sideCannons(undefined, 3000); }
    if (step === 5) { sfx.fanfare(); sideCannons(undefined, 2500); }
  }, [step, suspense, at]);

  // the public window gets its own confetti
  useEffect(() => {
    if (IS_HOST) return;
    if (step === 4 && !suspense) { fireworks(4500); sideCannons(undefined, 3000); }
    if (step === 5) sideCannons(undefined, 2500);
  }, [step, suspense]);

  const headline =
    step === 0 ? 'The moment of truth' : step === 1 ? '' : suspense ? (step === 4 ? 'And the champion is…' : step === 3 ? 'In second place…' : 'In third place…') : step === 2 ? 'Third place' : step === 3 ? 'Second place' : step === 4 ? 'Your champion!' : 'Congratulations!';

  const restart = async () => {
    const ok = await confirmDialog({
      title: 'Restart the competition?',
      tone: 'danger',
      confirmLabel: 'Restart (keep participants)',
      message: 'All scores and rounds are erased. Participants and settings are kept. Export the results first if you need them.',
    });
    if (ok) act.restartCompetition();
  };

  const order = [1, 0, 2]; // visual: 2nd · 1st · 3rd

  return (
    <div className={cx('relative flex h-full flex-col items-center overflow-hidden px-6 pt-20 pb-28 transition-colors duration-1000', step === 0 && 'bg-black/60')}>
      <>
        <motion.h1
          key={headline}
          initial={{ opacity: 0, y: 20, letterSpacing: '0.4em' }}
          animate={{ opacity: 1, y: 0, letterSpacing: '0.05em' }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.7 }}
          className="mt-6 text-center font-display text-[clamp(2.2rem,5vw,4.5rem)] font-black text-gold"
        >
          {headline}
        </motion.h1>
      </>

      {step === 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-16 flex flex-col items-center text-center">
          <motion.div animate={{ scale: [1, 1.06, 1], rotate: [0, 3, -3, 0] }} transition={{ duration: 3, repeat: Infinity }} className="grid h-40 w-40 place-items-center rounded-full bg-gradient-to-b from-[#fff1b8] via-gold to-gold-deep text-[#2a1a00] shadow-[0_0_140px_-10px_rgba(248,201,74,0.9)]">
            <Trophy size={80} />
          </motion.div>
          <p className="mt-10 max-w-2xl text-2xl text-white/60">Three games. {participants.length} contestants. Only three will stand on the podium.</p>
        </motion.div>
      )}

      {step === 1 && <CountdownSplash startedAt={at} steps={['3', '2', '1']} stepMs={1000} color="#f8c94a" onDone={() => act.podiumStep(2)} />}

      {step >= 2 && (
        <div className="mt-auto flex w-full max-w-6xl items-end justify-center gap-4 md:gap-8">
          {order.map((place) => {
            const entry = top[place];
            const meta = PLACE[place];
            const shown = !!entry && revealed(place);
            return (
              <div key={place} className="flex w-1/3 max-w-[340px] flex-col items-center">
                <div className="relative mb-4 flex min-h-[260px] w-full flex-col items-center justify-end">
                  <AnimatePresence>
                    {shown && entry ? (
                      <motion.div
                        key="p"
                        initial={{ y: -200, opacity: 0, scale: 0.5 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        transition={{ type: 'spring', stiffness: 120, damping: 12 }}
                        className="flex flex-col items-center text-center"
                      >
                        {place === 0 && (
                          <motion.div initial={{ y: -40, rotate: -30, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ delay: 0.5, type: 'spring' }}>
                            <Crown size={56} className="mb-1 text-gold drop-shadow-[0_0_20px_rgba(248,201,74,0.9)]" fill="#f8c94a" />
                          </motion.div>
                        )}
                        <div className="rounded-full p-1.5" style={{ background: meta.color, boxShadow: `0 0 70px ${meta.glow}` }}>
                          <Avatar id={entry.participant.id} name={entry.participant.name} size={place === 0 ? 130 : 104} />
                        </div>
                        <div className={cx('mt-4 font-display font-black', place === 0 ? 'text-4xl' : 'text-2xl')}>{entry.participant.name}</div>
                        <div className="mt-1 font-display text-2xl font-bold" style={{ color: meta.color }}>
                          <AnimatedNumber value={entry.total} from={0} duration={2} /> pts
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div key="q" exit={{ opacity: 0, scale: 0.5 }} className="grid h-28 w-28 place-items-center rounded-full border-2 border-dashed border-white/20 font-display text-5xl font-black text-white/25">
                        ?
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: 'auto' }}
                  className={cx('relative w-full overflow-hidden rounded-t-3xl bg-gradient-to-b', meta.grad, meta.h)}
                  style={{ boxShadow: shown ? `0 0 90px -10px ${meta.glow}` : undefined, opacity: shown ? 1 : 0.35 }}
                >
                  <div className="absolute inset-0 bg-[linear-gradient(115deg,transparent_30%,rgba(255,255,255,0.45)_45%,transparent_60%)] bg-[length:250%_100%] animate-shine" />
                  <div className="relative pt-4 text-center font-display text-6xl font-black text-black/70">{entry ? entry.rank : place + 1}</div>
                  <div className="relative text-center text-xs font-bold tracking-[0.3em] text-black/50 uppercase">{entry ? ordinal(entry.rank) : ''}</div>
                </motion.div>
              </div>
            );
          })}
        </div>
      )}

      {step === 5 && ranked.length > 3 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="mt-6 flex max-w-5xl flex-wrap justify-center gap-2">
          {ranked.slice(3).map((r) => (
            <span key={r.participant.id} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-white/70">
              {ordinal(r.rank)} · {r.participant.name} · {r.total}
            </span>
          ))}
        </motion.div>
      )}

      <HostBar>
        {step === 0 && (
          <Button variant="gold" icon={<Play size={18} fill="currentColor" />} onClick={() => act.podiumStep(1)}>
            Begin the ceremony
          </Button>
        )}
        {step === 2 && <Button variant="gold" icon={<Sparkles size={18} />} disabled={suspense} onClick={() => act.podiumStep(3)}>Reveal 2nd place</Button>}
        {step === 3 && <Button variant="gold" icon={<Crown size={18} />} disabled={suspense} onClick={() => act.podiumStep(4)}>Reveal the champion</Button>}
        {step === 4 && <Button variant="gold" icon={<Trophy size={18} />} disabled={suspense} onClick={() => act.podiumStep(5)}>Final podium</Button>}
        {step === 5 && (
          <>
            <Button variant="ghost" icon={<RotateCcw size={16} />} onClick={() => act.podiumStep(0)}>Replay</Button>
            <Button variant="ghost" icon={<ListOrdered size={16} />} onClick={() => act.openLeaderboard()}>Leaderboard</Button>
            <Button variant="ghost" icon={<FileSpreadsheet size={16} />} onClick={() => exportCSV(useGame.getState())}>CSV</Button>
            <Button variant="ghost" icon={<FileJson size={16} />} onClick={() => exportJSON(useGame.getState())}>JSON</Button>
            <Button variant="danger" icon={<RotateCcw size={16} />} onClick={restart}>Restart</Button>
          </>
        )}
      </HostBar>
    </div>
  );
}
