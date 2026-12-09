import { motion } from 'framer-motion';
import { EyeOff, KeyRound, Skull, VenetianMask } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Modal } from '../../components/Modal';
import { Avatar, Button, HostSecret, cx } from '../../components/ui';
import { ROLE_LABEL } from '../../engine/mrwhite';
import { computeMWRoundPoints, eliminatedIds } from '../../engine/scoring';
import { useGame } from '../../engine/store';
import type { MWPhase, MWRound, Role } from '../../engine/types';

export const PHASE_LABEL: Partial<Record<MWPhase, string>> = {
  intro: 'Get ready',
  assign: 'Role assignment',
  reveal: 'Secret reveal',
  clues: 'Clue round',
  discussion: 'Discussion',
  voting: 'Vote',
  elimination: 'Elimination',
  guess: 'Last chance',
  roundEnd: 'Round over',
};

export const ROLE_STYLE: Record<Role, { color: string; bg: string }> = {
  civilian: { color: '#7dd3fc', bg: 'bg-sky-400/15 text-sky-200 border-sky-300/30' },
  undercover: { color: '#fb7185', bg: 'bg-rose-500/15 text-rose-200 border-rose-400/30' },
  mrwhite: { color: '#f5f5f5', bg: 'bg-white/15 text-white border-white/40' },
};

export function useCurrentRound(): MWRound | undefined {
  return useGame((s) => s.r2.rounds[s.r2.current]);
}

/** Top banner: "Round 2 of 3 · Discussion" */
export function MWHeader({ children }: { children?: ReactNode }) {
  const current = useGame((s) => s.r2.current);
  const phase = useGame((s) => s.r2.phase);
  return (
    <div className="mb-8 flex flex-col items-center text-center">
      <div className="flex items-center gap-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className={cx('h-1.5 rounded-full transition-all duration-500', i === current ? 'w-14 bg-gradient-to-r from-violet-400 to-rose-500' : i < current ? 'w-8 bg-violet-400/60' : 'w-8 bg-white/15')}
          />
        ))}
      </div>
      <div className="mt-4 font-mystery text-sm font-semibold tracking-[0.5em] text-violet-200/80 uppercase">
        Mr White · Round {current + 1} of 3 {PHASE_LABEL[phase] ? `· ${PHASE_LABEL[phase]}` : ''}
      </div>
      {children}
    </div>
  );
}

export function MysteryTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.h1
      initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className={cx('font-mystery font-black tracking-wide text-white', className ?? 'text-[clamp(2.5rem,5.5vw,5rem)]')}
      style={{ textShadow: '0 0 40px rgb(168 85 247 / 0.55)' }}
    >
      {children}
    </motion.h1>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold tracking-wide uppercase', ROLE_STYLE[role].bg)}>
      {role === 'mrwhite' ? <VenetianMask size={12} /> : role === 'undercover' ? <EyeOff size={12} /> : <KeyRound size={12} />}
      {ROLE_LABEL[role]}
    </span>
  );
}

/** Host-only drawer listing the secret roles & words of the current round. */
export function SecretsButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" icon={<EyeOff size={16} />} onClick={() => setOpen(true)}>
        Secrets
      </Button>
      <SecretsModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function SecretsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const round = useCurrentRound();
  const participants = useGame((s) => s.participants);
  const settings = useGame((s) => s.settings);
  const current = useGame((s) => s.r2.current);
  if (!round) return null;
  const out = new Set(eliminatedIds(round));
  const pts = computeMWRoundPoints(round, settings);
  return (
    <Modal open={open} onClose={onClose} title={`Host secrets · Mr White round ${current + 1}`} icon={<EyeOff size={20} />} width="max-w-xl">
      <p className="mb-4 text-sm text-white/55">Only open this on the host screen. Never on the projector.</p>
      <HostSecret label="Roles & words">
        <div className="mb-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-sky-300/25 bg-sky-400/10 p-3">
            <div className="text-xs font-bold tracking-wider text-sky-200/70 uppercase">Civilian word</div>
            <div className="font-display text-xl font-black">{round.words.civilian}</div>
          </div>
          <div className="rounded-2xl border border-rose-300/25 bg-rose-500/10 p-3">
            <div className="text-xs font-bold tracking-wider text-rose-200/70 uppercase">Undercover word</div>
            <div className="font-display text-xl font-black">{round.words.undercover}</div>
          </div>
        </div>
        <div className="space-y-1.5">
          {participants.map((p) => {
            const role = round.roles[p.id];
            if (!role) return null;
            return (
              <div key={p.id} className={cx('flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2', out.has(p.id) && 'opacity-50')}>
                <Avatar id={p.id} name={p.name} size={28} />
                <span className="flex-1 font-semibold">
                  {p.name} {out.has(p.id) && <Skull size={13} className="ml-1 inline text-rose-300" />}
                </span>
                <RoleBadge role={role} />
                <span className="w-12 text-right font-display text-sm text-violet-200">{pts[p.id] ? `+${pts[p.id]}` : ''}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-white/40">Points shown are what this round would award if it ended now (kept secret until the end of Mr White).</p>
      </HostSecret>
    </Modal>
  );
}

export function PlayerChip({ id, name, dim, highlight, children, size = 44 }: { id: string; name: string; dim?: boolean; highlight?: boolean; children?: ReactNode; size?: number }) {
  return (
    <div
      className={cx(
        'relative flex items-center gap-3 rounded-2xl border px-3 py-2 transition-all',
        highlight ? 'border-violet-300/70 bg-violet-500/25 shadow-[0_0_40px_-10px_rgba(168,85,247,0.9)]' : 'border-white/10 bg-white/[0.05]',
        dim && 'opacity-35 grayscale',
      )}
    >
      <Avatar id={id} name={name} size={size} />
      <span className="truncate text-lg font-semibold">{name}</span>
      {children}
    </div>
  );
}
