import { motion } from 'framer-motion';
import { ArrowLeft, Dices, Eye, Fingerprint, KeyRound, MessageCircle, Shuffle, Users, VenetianMask, Vote } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { confirmDialog } from '../../components/Modal';
import { ROUNDS, RoundTitle, RuleCards } from '../../components/RoundIntro';
import { Button, HostBar, HostSecret, IS_HOST, Panel } from '../../components/ui';
import { MIN_MW_PLAYERS, randomPairs } from '../../engine/mrwhite';
import { WORD_PAIR_POOL } from '../../engine/words';
import { act, useGame } from '../../engine/store';
import { sfx } from '../../engine/sound';
import type { WordPair } from '../../engine/types';
import { MWHeader, MysteryTitle, SecretsButton, useCurrentRound } from './shared';
import { PrivateReveal, RevealProgress } from './Reveal';
import { Clues, Discussion, Elimination, Guess, Voting } from './Play';
import { Done, Final, RoundEnd } from './Results';

const META = ROUNDS[1];

export function Round2() {
  const phase = useGame((s) => s.r2.phase);
  const count = useGame((s) => s.participants.length);

  useEffect(() => {
    if (IS_HOST && phase === 'setup') sfx.mystery();
  }, [phase]);

  if (count < MIN_MW_PLAYERS) {
    return (
      <div className="grid h-full place-items-center text-center">
        <div>
          <MysteryTitle>Not enough players</MysteryTitle>
          <p className="mt-4 text-white/60">Mr White needs at least {MIN_MW_PLAYERS} participants.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <motion.div
        key={phase}
        className="h-full"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
      >
        {phase === 'setup' && <Setup />}
        {phase === 'intro' && <Intro />}
        {phase === 'assign' && <Assign />}
        {phase === 'reveal' && (IS_HOST ? <PrivateReveal /> : <RevealProgress />)}
        {phase === 'clues' && <Clues />}
        {phase === 'discussion' && <Discussion />}
        {phase === 'voting' && <Voting />}
        {phase === 'elimination' && <Elimination />}
        {phase === 'guess' && <Guess />}
        {phase === 'roundEnd' && <RoundEnd />}
        {phase === 'final' && <Final />}
        {phase === 'done' && <Done />}
      </motion.div>
    </>
  );
}

// ── Setup: rules + secret word pairs ────────────────────────

function Setup() {
  const stored = useGame((s) => s.r2.wordPairs);
  const [pairs, setPairs] = useState<WordPair[]>(stored);
  const started = useGame((s) => s.r2.rounds.length > 0);

  const begin = () => {
    const clean = pairs.map((p) => ({ civilian: p.civilian.trim(), undercover: p.undercover.trim() }));
    if (clean.some((p) => !p.civilian || !p.undercover)) {
      sfx.buzzer();
      return;
    }
    act.r2SetWordPairs(clean);
    sfx.whoosh();
    act.r2Phase('intro');
  };

  return (
    <div className="flex h-full items-center-safe justify-center-safe overflow-y-auto px-6 pt-20 pb-28">
      <div className="w-full max-w-6xl">
        <RoundTitle meta={META} mystery>
          <RuleCards
            accent="#c084fc"
            rules={[
              { icon: <KeyRound size={22} />, title: 'Civilians', text: 'Share the same secret word. Find the impostors hiding among you.' },
              { icon: <Fingerprint size={22} />, title: 'The Undercover', text: 'Has a similar — but different — word. Blend in and survive.' },
              { icon: <VenetianMask size={22} />, title: 'Mr White', text: 'Has no word at all. Bluff. If caught, one last chance to guess the word.' },
            ]}
          />
        </RoundTitle>

        {IS_HOST && (
          <Panel className="mx-auto mt-10 max-w-4xl">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="font-display text-base font-bold">Secret word pairs</div>
              <span className="text-sm text-white/45">Similar but different words work best.</span>
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto"
                icon={<Dices size={15} />}
                disabled={started}
                onClick={() => setPairs(randomPairs(WORD_PAIR_POOL, 3, pairs))}
              >
                Randomize all
              </Button>
            </div>
            <HostSecret label="Secret words">
              <div className="grid gap-3 md:grid-cols-3">
                {pairs.map((p, i) => (
                  <div key={i} className="rounded-2xl border border-violet-300/20 bg-violet-500/10 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-mystery text-sm font-bold tracking-widest text-violet-200 uppercase">Round {i + 1}</span>
                      <button
                        disabled={started}
                        onClick={() => setPairs((ps) => ps.map((x, j) => (j === i ? randomPairs(WORD_PAIR_POOL, 1, ps)[0] : x)))}
                        className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-30"
                        title="Random pair"
                      >
                        <Shuffle size={14} />
                      </button>
                    </div>
                    <label className="mb-2 block">
                      <span className="text-xs font-semibold text-sky-200/70">Civilians</span>
                      <input
                        disabled={started}
                        value={p.civilian}
                        onChange={(e) => setPairs((ps) => ps.map((x, j) => (j === i ? { ...x, civilian: e.target.value } : x)))}
                        className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-black/30 px-3 font-semibold outline-none focus:border-sky-300/60"
                      />
                    </label>
                    <label className="mb-2 block">
                      <span className="text-xs font-semibold text-rose-200/70">Undercover</span>
                      <input
                        disabled={started}
                        value={p.undercover}
                        onChange={(e) => setPairs((ps) => ps.map((x, j) => (j === i ? { ...x, undercover: e.target.value } : x)))}
                        className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-black/30 px-3 font-semibold outline-none focus:border-rose-300/60"
                      />
                    </label>
                    <div className="text-xs text-white/40">Mr White: no word</div>
                  </div>
                ))}
              </div>
            </HostSecret>
            {started && <p className="mt-3 text-sm text-amber-200/80">The game has started — word pairs are locked.</p>}
          </Panel>
        )}
      </div>

      <HostBar>
        <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => act.goTo('hub')}>
          Lobby
        </Button>
        <Button variant="mystery" icon={<VenetianMask size={18} />} onClick={started ? () => act.r2Phase('intro') : begin}>
          {started ? 'Resume Mr White' : 'Begin Mr White'}
        </Button>
      </HostBar>
    </div>
  );
}

// ── Round intro ─────────────────────────────────────────────

function Intro() {
  const current = useGame((s) => s.r2.current);
  useEffect(() => {
    if (IS_HOST) sfx.mystery();
  }, []);
  return (
    <div className="grid h-full place-items-center px-6">
      <div className="text-center">
        <motion.div
          initial={{ scale: 0.4, opacity: 0, rotate: -20 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 120, damping: 12 }}
          className="mx-auto mb-8 grid h-36 w-36 place-items-center rounded-full border border-violet-300/30 bg-violet-500/10 shadow-[0_0_120px_-10px_rgba(168,85,247,0.8)]"
        >
          <VenetianMask size={72} strokeWidth={1.3} />
        </motion.div>
        <div className="font-mystery text-lg tracking-[0.6em] text-violet-200/70 uppercase">Mr White</div>
        <MysteryTitle className="mt-2 text-[clamp(4rem,10vw,9rem)] leading-none">Round {current + 1}</MysteryTitle>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="mt-6 font-mystery text-2xl text-white/60 italic">
          {current === 0 ? 'Roles are being sealed in envelopes…' : 'New words. New roles. New lies.'}
        </motion.p>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-3 text-left md:grid-cols-4">
          {[
            { i: <Eye size={18} />, t: 'Secret reveal' },
            { i: <MessageCircle size={18} />, t: 'One clue each' },
            { i: <Users size={18} />, t: 'Debate' },
            { i: <Vote size={18} />, t: 'Vote someone out' },
          ].map((s, k) => (
            <div key={k} className="glass flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-white/80">
              <span className="text-violet-300">{s.i}</span>
              {s.t}
            </div>
          ))}
        </motion.div>
      </div>
      <HostBar>
        {current === 0 && (
          <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => act.r2Phase('setup')}>
            Words
          </Button>
        )}
        <Button
          variant="mystery"
          icon={<Shuffle size={18} />}
          onClick={() => {
            sfx.whoosh();
            act.r2AssignRoles();
          }}
        >
          Assign secret roles
        </Button>
      </HostBar>
    </div>
  );
}

// ── Role assignment animation ───────────────────────────────

function Assign() {
  const participants = useGame((s) => s.participants);
  const cueAt = useGame((s) => s.r2.cueAt);
  const round = useCurrentRound();
  const anyRevealed = (round?.revealed.length ?? 0) > 0;
  const [settled, setSettled] = useState(false);
  const cards = useMemo(() => participants.map((p, i) => ({ id: p.id, i })), [participants]);

  useEffect(() => {
    setSettled(false);
    if (IS_HOST) sfx.drumroll(1.8);
    const t = setTimeout(() => setSettled(true), 2000);
    return () => clearTimeout(t);
  }, [cueAt]);

  const startReveal = async () => {
    const ok = await confirmDialog({
      title: 'Start the private reveal?',
      tone: 'mystery',
      confirmLabel: 'Start private reveal',
      message: (
        <>
          <p>Players will come to this screen one at a time to discover their secret.</p>
          <p className="mt-3 rounded-xl border border-amber-300/30 bg-amber-300/10 p-3 text-amber-100">
            Make sure the projector shows the <b>public display window</b> (or is blanked) — this screen will show secret words.
          </p>
        </>
      ),
    });
    if (ok) act.r2Phase('reveal');
  };

  const cols = Math.min(8, Math.max(4, Math.ceil(Math.sqrt(cards.length * 2))));

  return (
    <div className="flex h-full flex-col items-center-safe justify-center-safe overflow-y-auto px-6 pt-20 pb-28">
      <MWHeader>
        <MysteryTitle className="mt-4 text-[clamp(2rem,4.5vw,4rem)]">{settled ? 'The roles are sealed' : 'Shuffling roles…'}</MysteryTitle>
      </MWHeader>
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {cards.map((c) => (
          <motion.div
            key={c.id + (cueAt ?? 0)}
            initial={{ x: (Math.random() - 0.5) * 900, y: (Math.random() - 0.5) * 500, rotate: (Math.random() - 0.5) * 120, opacity: 0 }}
            animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 60, damping: 12, delay: 0.1 + c.i * 0.06 }}
            className="relative grid h-36 w-24 place-items-center rounded-2xl border border-violet-300/30 bg-gradient-to-br from-[#2b1150] to-[#120620] shadow-[0_20px_50px_-20px_rgba(124,58,237,0.9)] md:h-44 md:w-32"
          >
            <div className="absolute inset-2 rounded-xl border border-violet-300/15" />
            <span className="font-mystery text-4xl font-black text-violet-200/80">?</span>
          </motion.div>
        ))}
      </div>
      <p className="mt-10 font-mystery text-xl text-white/55 italic">Exactly one Mr White. Exactly one Undercover. Everyone else: Civilians.</p>

      <HostBar>
        <SecretsButton />
        <Button variant="ghost" icon={<Shuffle size={16} />} disabled={anyRevealed} onClick={() => act.r2AssignRoles()}>
          Reshuffle
        </Button>
        <Button variant="mystery" icon={<Eye size={18} />} onClick={startReveal} disabled={!settled}>
          {anyRevealed ? 'Resume private reveal' : 'Start private reveal'}
        </Button>
        {anyRevealed && round && round.revealed.length >= participants.length && (
          <Button variant="secondary" onClick={() => act.r2StartClues()}>
            Skip to clues
          </Button>
        )}
      </HostBar>
    </div>
  );
}
