import { Calculator, FileJson, FileSpreadsheet, Minus, Plus, RotateCcw, Settings as SettingsIcon, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Modal, confirmDialog } from '../components/Modal';
import { Button, HostSecret, NumberInput, Toggle, cx } from '../components/ui';
import { exportCSV, exportJSON } from '../engine/export';
import { planAllocation, wordPool } from '../engine/headphone';
import { rankParticipants, totalOf } from '../engine/scoring';
import { act, useGame } from '../engine/store';
import { ordinal } from '../engine/utils';

type Tab = 'general' | 'kahoot' | 'mrwhite' | 'headphone' | 'data';

const TABS: { id: Tab; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'kahoot', label: 'Kahoot' },
  { id: 'mrwhite', label: 'Mr White' },
  { id: 'headphone', label: 'Headphones' },
  { id: 'data', label: 'Data & reset' },
];

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/5 py-3">
      <div>
        <div className="font-medium">{label}</div>
        {hint && <div className="text-sm text-white/45">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('general');
  return (
    <Modal open={open} onClose={onClose} title="Settings" icon={<SettingsIcon size={20} />} width="max-w-3xl">
      <div className="mb-5 flex flex-wrap gap-1 rounded-2xl bg-black/30 p-1">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={cx('flex-1 cursor-pointer rounded-xl px-3 py-2 text-sm font-semibold transition', tab === t.id ? 'bg-white/15 text-white' : 'text-white/50 hover:text-white')}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'general' && <General />}
      {tab === 'kahoot' && <KahootSettings />}
      {tab === 'mrwhite' && <MrWhiteSettings />}
      {tab === 'headphone' && <HeadphoneSettings />}
      {tab === 'data' && <DataSettings onClose={onClose} />}
    </Modal>
  );
}

function General() {
  const s = useGame((x) => x.settings);
  return (
    <div>
      <Row label="Competition title">
        <input value={s.title} maxLength={60} onChange={(e) => act.updateSettings((d) => void (d.title = e.target.value))} className="h-10 w-64 rounded-xl border border-white/10 bg-white/5 px-3 outline-none focus:border-electric/60" />
      </Row>
      <Row label="Tagline">
        <input value={s.subtitle} maxLength={90} onChange={(e) => act.updateSettings((d) => void (d.subtitle = e.target.value))} className="h-10 w-64 rounded-xl border border-white/10 bg-white/5 px-3 outline-none focus:border-electric/60" />
      </Row>
      <Toggle checked={s.soundEnabled} onChange={(v) => act.updateSettings((d) => void (d.soundEnabled = v))} label="Sound effects" />
      <Button variant="ghost" className="mt-3" onClick={() => act.goTo('setup')}>Edit participants & logo…</Button>
    </div>
  );
}

function KahootSettings() {
  const table = useGame((s) => s.settings.kahootPoints);
  const set = (t: number[]) => act.updateSettings((d) => void (d.kahootPoints = t));
  return (
    <div>
      <p className="mb-4 text-sm text-white/55">Points per Kahoot finishing position. The last row applies to that rank and every rank below it. Re-validate Round 1 to apply changes.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {table.map((p, i) => (
          <div key={i} className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-2">
            <span className="font-display text-sm font-bold">{i === table.length - 1 ? `${ordinal(i + 1)} and below` : ordinal(i + 1)}</span>
            <NumberInput value={p} min={0} max={10000} onChange={(n) => set(table.map((x, j) => (j === i ? n : x)))} />
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => set([...table, table[table.length - 1] ?? 0])}>Add rank</Button>
        <Button size="sm" variant="ghost" icon={<Minus size={14} />} disabled={table.length <= 1} onClick={() => set(table.slice(0, -1))}>Remove last</Button>
        <Button size="sm" variant="ghost" icon={<RotateCcw size={14} />} onClick={() => set([100, 80, 60, 50, 40, 30, 20, 10])}>Defaults</Button>
      </div>
    </div>
  );
}

function MrWhiteSettings() {
  const m = useGame((s) => s.settings.mrWhite);
  const pts = m.points;
  const setPt = (k: keyof typeof pts, n: number) => act.updateSettings((d) => void (d.mrWhite.points[k] = n));
  return (
    <div>
      <div className="mb-2 font-display text-sm font-bold text-white/70">Secret scoring</div>
      <Row label="Undercover survives a round"><NumberInput value={pts.undercoverSurvives} min={0} onChange={(n) => setPt('undercoverSurvives', n)} /></Row>
      <Row label="Mr White survives a round"><NumberInput value={pts.mrWhiteSurvives} min={0} onChange={(n) => setPt('mrWhiteSurvives', n)} /></Row>
      <Row label="Civilian identifies the Undercover" hint="Civilians who voted for them when eliminated (all civilians in play if no votes recorded)"><NumberInput value={pts.civilianFindsUndercover} min={0} onChange={(n) => setPt('civilianFindsUndercover', n)} /></Row>
      <Row label="Civilian identifies Mr White"><NumberInput value={pts.civilianFindsMrWhite} min={0} onChange={(n) => setPt('civilianFindsMrWhite', n)} /></Row>
      <Row label="Mr White guesses the word after elimination"><NumberInput value={pts.mrWhiteGuess} min={0} onChange={(n) => setPt('mrWhiteGuess', n)} /></Row>
      <div className="mt-5 mb-2 font-display text-sm font-bold text-white/70">Rules</div>
      <Toggle checked={m.revealRoleOnElimination} onChange={(v) => act.updateSettings((d) => void (d.mrWhite.revealRoleOnElimination = v))} label="Reveal the role of eliminated players" hint="Survivors' roles are never shown publicly" />
      <Toggle checked={m.showRoleNamesToPlayers} onChange={(v) => act.updateSettings((d) => void (d.mrWhite.showRoleNamesToPlayers = v))} label="Tell Civilians / Undercover their role" hint="Off = classic rules: they only see their word" />
      <Row label="Discussion timer (seconds)"><NumberInput value={m.discussionSeconds} min={10} max={900} onChange={(n) => act.updateSettings((d) => void (d.mrWhite.discussionSeconds = n))} /></Row>
      <Row label="Max voting turns per round" hint="0 = until the impostors are found or 2 players remain"><NumberInput value={m.maxVotingTurns} min={0} max={20} onChange={(n) => act.updateSettings((d) => void (d.mrWhite.maxVotingTurns = n))} /></Row>
    </div>
  );
}

function HeadphoneSettings() {
  const h = useGame((s) => s.settings.headphone);
  const participants = useGame((s) => s.participants.length);
  const teams = useGame((s) => s.r3.teams.length);
  const allocated = useGame((s) => s.r3.allocated);
  const [extra, setExtra] = useState('');
  const [msg, setMsg] = useState('');
  const plan = planAllocation(participants, h.wordsPerTeam, h.categories, teams || undefined);
  const total = wordPool(h.categories).length;

  return (
    <div>
      <Row label="Session duration (seconds)"><NumberInput value={h.durationSec} min={10} max={600} onChange={(n) => act.updateSettings((d) => void (d.headphone.durationSec = n))} /></Row>
      <Row label="Points per correct answer (each player)"><NumberInput value={h.pointsPerCorrect} min={0} onChange={(n) => act.updateSettings((d) => void (d.headphone.pointsPerCorrect = n))} /></Row>
      <Row label="Points per pass (each player)"><NumberInput value={h.pointsPerPass} min={-100} onChange={(n) => act.updateSettings((d) => void (d.headphone.pointsPerPass = n))} /></Row>
      <Row label="Words locked per team" hint={allocated ? 'Locked — allocation already done' : undefined}>
        <NumberInput value={h.wordsPerTeam} min={1} max={50} onChange={(n) => !allocated && act.updateSettings((d) => void (d.headphone.wordsPerTeam = n))} />
      </Row>
      <Toggle checked={h.showWordOnPublic} onChange={(v) => act.updateSettings((d) => void (d.headphone.showWordOnPublic = v))} label="Show the word on the public display" hint="Fun for the audience — make sure the headphone wearer can't see the projector" />

      <div className={cx('my-4 rounded-2xl border p-3 text-sm', plan.ok ? 'border-lime-300/30 bg-lime-400/10 text-lime-100' : 'border-rose-400/40 bg-rose-500/15 text-rose-100')}>
        {participants} participants → {plan.teams} teams × {plan.wordsPerTeam} = <b>{plan.required}</b> words required · database: <b>{total}</b> unique words ·{' '}
        {plan.ok ? <>reserve after allocation: <b>{plan.reserve}</b></> : <>missing <b>{plan.shortfall}</b> word(s)</>}
      </div>

      {allocated && (
        <div className="mb-5 rounded-2xl border border-orange-300/30 bg-orange-400/10 p-3">
          <div className="mb-1 font-semibold">Add words to the Stock d'imprévus</div>
          <div className="mb-2 text-xs text-white/55">Words are already locked to teams. New words (one per line) go straight to the reserve; duplicates are ignored.</div>
          <textarea value={extra} onChange={(e) => setExtra(e.target.value)} rows={3} className="w-full rounded-xl border border-white/10 bg-black/30 p-2 text-sm outline-none" />
          <div className="mt-2 flex items-center gap-3">
            <Button size="sm" variant="party" onClick={() => { const n = act.r3AddToReserve(extra.split('\n')); setMsg(`${n} word(s) added to the reserve.`); setExtra(''); }}>Add to reserve</Button>
            <span className="text-xs text-white/60">{msg}</span>
          </div>
        </div>
      )}

      <div className="mb-2 font-display text-sm font-bold text-white/70">Word database ({total} words)</div>
      <HostSecret label="Word database">
        <div className="space-y-3">
          {h.categories.map((c, i) => (
            <div key={c.id} className="rounded-2xl bg-white/5 p-3">
              <div className="flex items-center justify-between">
                <div className="font-semibold">{c.emoji} {c.name} <span className="text-sm text-white/40">({c.words.length})</span></div>
                <Toggle checked={c.enabled} onChange={(v) => !allocated && act.updateSettings((d) => void (d.headphone.categories[i].enabled = v))} label="" />
              </div>
              <textarea
                disabled={allocated}
                defaultValue={c.words.join('\n')}
                onBlur={(e) => act.updateSettings((d) => void (d.headphone.categories[i].words = e.target.value.split('\n').map((w) => w.trim()).filter(Boolean)))}
                rows={4}
                className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 p-2 text-sm outline-none disabled:opacity-50"
              />
            </div>
          ))}
        </div>
      </HostSecret>
    </div>
  );
}

function DataSettings({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white/5 p-4">
        <div className="mb-1 font-semibold">Export results</div>
        <p className="mb-3 text-sm text-white/50">Rankings and per-round scores (contains the private Mr White breakdown).</p>
        <div className="flex gap-2">
          <Button variant="secondary" icon={<FileSpreadsheet size={16} />} onClick={() => exportCSV(useGame.getState())}>CSV</Button>
          <Button variant="secondary" icon={<FileJson size={16} />} onClick={() => exportJSON(useGame.getState())}>JSON (full backup)</Button>
        </div>
      </div>
      <div className="rounded-2xl border border-amber-300/20 bg-amber-300/5 p-4">
        <div className="mb-1 font-semibold">Restart the competition</div>
        <p className="mb-3 text-sm text-white/50">Keeps participants and settings, erases every score and round.</p>
        <Button
          variant="secondary"
          icon={<RotateCcw size={16} />}
          onClick={async () => {
            if (await confirmDialog({ title: 'Restart the competition?', tone: 'danger', confirmLabel: 'Erase scores & restart', message: 'All scores, rounds, team allocations and the reserve are erased. This cannot be undone.' })) {
              act.restartCompetition();
              onClose();
            }
          }}
        >
          Restart
        </Button>
      </div>
      <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-4">
        <div className="mb-1 font-semibold text-red-200">Reset everything</div>
        <p className="mb-3 text-sm text-white/50">Deletes all competition data from this browser and returns to the welcome screen.</p>
        <Button
          variant="danger"
          icon={<Trash2 size={16} />}
          onClick={async () => {
            if (await confirmDialog({ title: 'Delete all competition data?', tone: 'danger', confirmLabel: 'Yes, delete everything', message: 'Participants, scores, settings and word allocations will be permanently deleted. This cannot be undone.' })) {
              act.resetAll();
              onClose();
            }
          }}
        >
          Reset everything
        </Button>
      </div>
    </div>
  );
}

// ── Private score management ────────────────────────────────

export function ScoresModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const participants = useGame((s) => s.participants);
  const ranked = rankParticipants(participants);
  return (
    <Modal open={open} onClose={onClose} title="Score management · private" icon={<Calculator size={20} />} width="max-w-4xl">
      <p className="mb-4 text-sm text-white/55">Manual corrections. The Mr White column is sensitive: never open this on the projector. Use "Adjust" for bonuses/penalties.</p>
      <HostSecret label="Detailed scores">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-white/50">
              <th className="py-2">#</th>
              <th>Name</th>
              <th className="text-center">R1 Kahoot</th>
              <th className="text-center">R2 Mr White</th>
              <th className="text-center">R3 Headphones</th>
              <th className="text-center">Adjust</th>
              <th className="text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map(({ participant: p, rank }) => (
              <tr key={p.id} className="border-t border-white/5">
                <td className="py-1.5 font-display text-white/60">{rank}</td>
                <td>
                  <input defaultValue={p.name} onBlur={(e) => e.target.value.trim() && act.renameParticipant(p.id, e.target.value.trim())} className="h-9 w-36 rounded-lg bg-transparent px-2 font-semibold outline-none focus:bg-white/5" />
                </td>
                <td className="text-center"><NumberInput value={p.scores.r1} onChange={(n) => act.setRoundScore(p.id, 'r1', n)} className="h-9 w-20" /></td>
                <td className="text-center"><NumberInput value={p.scores.r2} onChange={(n) => act.setRoundScore(p.id, 'r2', n)} className="h-9 w-20" /></td>
                <td className="text-center"><NumberInput value={p.scores.r3} onChange={(n) => act.setRoundScore(p.id, 'r3', n)} className="h-9 w-20" /></td>
                <td className="text-center"><NumberInput value={p.adjustment} onChange={(n) => act.setAdjustment(p.id, n)} className="h-9 w-20" /></td>
                <td className="text-right font-display text-base font-bold text-gold">{totalOf(p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </HostSecret>
      <p className="mt-3 text-xs text-white/40">Note: re-validating a round recomputes that round's column from the game data and overwrites manual edits to it. Adjustments are never overwritten.</p>
    </Modal>
  );
}
