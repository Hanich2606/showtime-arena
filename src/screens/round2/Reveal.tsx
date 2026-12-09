import { motion } from 'framer-motion';
import { Check, EyeOff, Fingerprint, Lock, ShieldAlert, VenetianMask } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Avatar, Button, HoldButton, cx } from '../../components/ui';
import { act, useGame } from '../../engine/store';
import { sfx } from '../../engine/sound';
import { MysteryTitle, useCurrentRound } from './shared';

type Step = { kind: 'pick' } | { kind: 'confirm'; id: string } | { kind: 'shown'; id: string } | { kind: 'next' };

/**
 * Private role-reveal flow on the shared host PC.
 * One player at a time · never shows more than one secret · locked after confirmation.
 */
export function PrivateReveal() {
  const participants = useGame((s) => s.participants);
  const showRoleNames = useGame((s) => s.settings.mrWhite.showRoleNamesToPlayers);
  const current = useGame((s) => s.r2.current);
  const round = useCurrentRound();
  const [step, setStep] = useState<Step>({ kind: 'pick' });

  useEffect(() => {
    if (step.kind !== 'next') return;
    const t = setTimeout(() => setStep({ kind: 'pick' }), 1600);
    return () => clearTimeout(t);
  }, [step]);

  if (!round) return null;
  const revealed = new Set(round.revealed);
  const allDone = participants.every((p) => revealed.has(p.id));
  const nameOf = (id: string) => participants.find((p) => p.id === id)?.name ?? '';

  return (
    <div className="fixed inset-0 z-[65] overflow-y-auto bg-[#07030d]">
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 30%, rgb(91 33 182 / 0.35), transparent 60%)' }} />
      <div className="relative flex min-h-full flex-col items-center justify-center px-6 py-16">
        <>
          {step.kind === 'pick' && (
            <motion.div key="pick" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="w-full max-w-5xl text-center">
              <div className="font-mystery text-sm tracking-[0.5em] text-violet-200/70 uppercase">Round {current + 1} · Private reveal</div>
              <MysteryTitle className="mt-3 text-[clamp(2.2rem,5vw,4.2rem)]">{allDone ? 'Everyone has their secret' : 'Select your name'}</MysteryTitle>
              <p className="mt-3 text-lg text-white/55">
                {allDone ? 'Call the host back to the screen.' : 'Come to the screen alone. Make sure nobody is looking.'}
              </p>
              <div className="mx-auto mt-10 grid max-w-4xl gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {participants.map((p) => {
                  const done = revealed.has(p.id);
                  return (
                    <button
                      key={p.id}
                      disabled={done}
                      onClick={() => {
                        sfx.click();
                        setStep({ kind: 'confirm', id: p.id });
                      }}
                      className={cx(
                        'flex items-center gap-3 rounded-2xl border p-3 text-left transition',
                        done ? 'cursor-not-allowed border-white/5 bg-white/[0.02] opacity-40' : 'cursor-pointer border-violet-300/25 bg-violet-500/10 hover:border-violet-300/70 hover:bg-violet-500/25',
                      )}
                    >
                      <Avatar id={p.id} name={p.name} size={40} />
                      <span className="flex-1 truncate text-lg font-semibold">{p.name}</span>
                      {done ? <Lock size={16} className="text-white/50" /> : null}
                    </button>
                  );
                })}
              </div>
              <div className="mt-8 text-sm text-white/40">
                {round.revealed.length} / {participants.length} players ready
              </div>
            </motion.div>
          )}

          {step.kind === 'confirm' && (
            <motion.div key="confirm" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="max-w-xl text-center">
              <ShieldAlert size={56} className="mx-auto mb-6 text-amber-300" />
              <MysteryTitle className="text-[clamp(2rem,4.5vw,3.5rem)]">Are you {nameOf(step.id)}?</MysteryTitle>
              <p className="mt-4 text-lg text-white/60">Check that no one else can see the screen. Your secret will be shown only once.</p>
              <div className="mt-10 flex justify-center gap-3">
                <Button variant="ghost" size="lg" onClick={() => setStep({ kind: 'pick' })}>
                  Not me
                </Button>
                <Button
                  variant="mystery"
                  size="lg"
                  icon={<Fingerprint size={20} />}
                  onClick={() => {
                    sfx.reveal();
                    setStep({ kind: 'shown', id: step.id });
                  }}
                >
                  Reveal my secret
                </Button>
              </div>
            </motion.div>
          )}

          {step.kind === 'shown' && (
            <motion.div key="shown" className="flex flex-col items-center text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
              <SecretCard role={round.roles[step.id]} word={round.roles[step.id] === 'undercover' ? round.words.undercover : round.words.civilian} showRoleNames={showRoleNames} name={nameOf(step.id)} />
              <Button
                variant="secondary"
                size="lg"
                className="mt-10"
                icon={<Check size={20} />}
                onClick={() => {
                  act.r2ConfirmReveal(step.id);
                  setStep({ kind: 'next' });
                }}
              >
                I've memorized it — hide
              </Button>
            </motion.div>
          )}

          {step.kind === 'next' && (
            <motion.div key="next" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-center">
              <EyeOff size={56} className="mx-auto mb-6 text-violet-300" />
              <MysteryTitle className="text-[clamp(2rem,4.5vw,3.5rem)]">Secret hidden</MysteryTitle>
              <p className="mt-3 text-lg text-white/55">Send in the next player.</p>
            </motion.div>
          )}
        </>
      </div>

      {(step.kind === 'pick' || step.kind === 'next') && (
        <div className="fixed right-4 bottom-4 flex items-center gap-2">
          {allDone ? (
            <HoldButton onDone={() => act.r2StartClues()} className="border-violet-300/40 bg-violet-600/40 px-5 py-3 text-sm text-white">
              Host: hold to start the clues
            </HoldButton>
          ) : (
            <HoldButton onDone={() => act.r2Phase('assign')}>Host: hold to exit</HoldButton>
          )}
        </div>
      )}
    </div>
  );
}

function SecretCard({ role, word, showRoleNames, name }: { role: 'civilian' | 'undercover' | 'mrwhite'; word: string; showRoleNames: boolean; name: string }) {
  const isMW = role === 'mrwhite';
  return (
    <div style={{ perspective: 1200 }}>
      <motion.div
        initial={{ rotateY: 180, scale: 0.8 }}
        animate={{ rotateY: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 70, damping: 13 }}
        className={cx(
          'relative flex h-[440px] w-[min(340px,85vw)] flex-col items-center justify-center rounded-[32px] border p-8',
          isMW ? 'border-white/50 bg-gradient-to-b from-white/20 to-white/5' : 'border-violet-300/40 bg-gradient-to-b from-[#2f1257] to-[#140724]',
        )}
        style={{ boxShadow: isMW ? '0 0 100px -10px rgba(255,255,255,0.6)' : '0 0 100px -10px rgba(168,85,247,0.8)', backfaceVisibility: 'hidden' }}
      >
        <div className="absolute top-6 text-sm font-semibold text-white/50">{name}</div>
        {isMW ? (
          <>
            <VenetianMask size={88} strokeWidth={1.2} />
            <div className="mt-6 font-mystery text-sm tracking-[0.4em] text-white/70 uppercase">You are</div>
            <div className="mt-1 font-mystery text-5xl font-black">Mr White</div>
            <p className="mt-6 text-lg text-white/70">You have no word. Listen carefully, blend in, and bluff.</p>
          </>
        ) : (
          <>
            {showRoleNames && (
              <div className={cx('mb-6 rounded-full px-4 py-1 text-sm font-bold tracking-widest uppercase', role === 'undercover' ? 'bg-rose-500/25 text-rose-200' : 'bg-sky-400/20 text-sky-200')}>
                {role === 'undercover' ? 'You are the Undercover' : 'You are a Civilian'}
              </div>
            )}
            <div className="font-mystery text-sm tracking-[0.4em] text-violet-200/70 uppercase">Your secret word</div>
            <div className="mt-4 font-display text-[clamp(2.2rem,6vw,3.5rem)] leading-tight font-black break-words">{word}</div>
            <p className="mt-8 text-white/55">Remember it. Never say it out loud.</p>
          </>
        )}
      </motion.div>
    </div>
  );
}

/** What the audience sees during the private reveal: progress only. */
export function RevealProgress() {
  const participants = useGame((s) => s.participants);
  const round = useCurrentRound();
  const revealed = new Set(round?.revealed ?? []);
  return (
    <div className="flex h-full flex-col items-center justify-center px-6">
      <motion.div animate={{ scale: [1, 1.06, 1] }} transition={{ duration: 2.2, repeat: Infinity }} className="mb-8 grid h-28 w-28 place-items-center rounded-full bg-violet-500/15 shadow-[0_0_120px_-10px_rgba(168,85,247,0.8)]">
        <EyeOff size={52} className="text-violet-200" />
      </motion.div>
      <MysteryTitle className="text-center text-[clamp(2.5rem,6vw,5rem)]">Secrets are being revealed</MysteryTitle>
      <p className="mt-4 font-mystery text-2xl text-white/55 italic">One by one, each player discovers their fate.</p>
      <div className="mt-12 flex max-w-5xl flex-wrap justify-center gap-3">
        {participants.map((p) => {
          const done = revealed.has(p.id);
          return (
            <motion.div
              key={p.id}
              animate={done ? { scale: [1, 1.15, 1] } : {}}
              className={cx('flex items-center gap-2 rounded-full border py-1.5 pr-4 pl-1.5 transition-all duration-500', done ? 'border-violet-300/50 bg-violet-500/20' : 'border-white/10 bg-white/5 opacity-50')}
            >
              <Avatar id={p.id} name={p.name} size={32} />
              <span className="font-semibold">{p.name}</span>
              {done && <Check size={16} className="text-violet-200" />}
            </motion.div>
          );
        })}
      </div>
      <div className="mt-8 font-display text-lg text-white/50">
        {revealed.size} / {participants.length}
      </div>
    </div>
  );
}
