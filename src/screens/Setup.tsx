import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ImagePlus, Minus, Plus, Rocket, Shuffle, Trash2, Users, Wand2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Avatar, Button, Eyebrow, Panel, TextInput, Toggle } from '../components/ui';
import { act, useGame } from '../engine/store';
import { sfx } from '../engine/sound';
import { shuffle } from '../engine/utils';
import { planAllocation } from '../engine/headphone';

const DEMO_NAMES = ['Aymen', 'Sara', 'Yassine', 'Lina', 'Omar', 'Nour', 'Adam', 'Ines', 'Mehdi', 'Salma', 'Karim', 'Yasmine', 'Rayan', 'Hiba', 'Ilyes', 'Maya'];

/** Downscale an uploaded logo so it fits comfortably in local storage. */
function readLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const max = 512;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function Setup() {
  const state = useGame.getState();
  const started = state.r1.validated || state.r2.rounds.length > 0 || state.r3.teams.some((t) => t.played);
  const [title, setTitle] = useState(state.settings.title);
  const [subtitle, setSubtitle] = useState(state.settings.subtitle);
  const [logo, setLogo] = useState<string | null>(state.settings.logo);
  const [sound, setSound] = useState(state.settings.soundEnabled);
  const [present, setPresent] = useState(false);
  const [rows, setRows] = useState<{ id?: string; name: string }[]>(
    state.participants.length ? state.participants.map((p) => ({ id: p.id, name: p.name })) : Array.from({ length: 8 }, () => ({ name: '' })),
  );
  const [touched, setTouched] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const setCount = (n: number) => {
    const c = Math.max(3, Math.min(40, n));
    setRows((r) => (c > r.length ? [...r, ...Array.from({ length: c - r.length }, () => ({ name: '' }))] : r.slice(0, c)));
  };

  const errors = useMemo(() => {
    const e: string[] = [];
    const names = rows.map((r) => r.name.trim());
    if (names.some((n) => !n)) e.push('Every participant needs a name.');
    const lower = names.filter(Boolean).map((n) => n.toLowerCase());
    if (new Set(lower).size !== lower.length) e.push('Participant names must be unique.');
    if (rows.length < 3) e.push('At least 3 participants are needed (Mr White requires 3+).');
    return e;
  }, [rows]);

  const plan = planAllocation(rows.length, state.settings.headphone.wordsPerTeam, state.settings.headphone.categories);

  const start = () => {
    setTouched(true);
    if (errors.length) {
      sfx.buzzer();
      return;
    }
    sfx.whoosh();
    if (present) void document.documentElement.requestFullscreen().catch(() => undefined);
    act.startCompetition({ title, subtitle, logo, soundEnabled: sound, names: rows });
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <Eyebrow>Host setup</Eyebrow>
            <h1 className="mt-2 font-display text-4xl font-black">Build your show</h1>
          </div>
          <Button variant="ghost" icon={<ArrowLeft size={18} />} onClick={() => act.goTo(state.participants.length ? 'hub' : 'welcome')}>
            Back
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
          <div className="space-y-6">
            <Panel>
              <div className="mb-4 font-display text-sm font-bold text-white/80">Competition</div>
              <div className="space-y-4">
                <TextInput label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
                <TextInput label="Tagline" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} maxLength={90} />
                <div>
                  <span className="mb-1.5 block text-sm font-medium text-white/60">Logo (optional)</span>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => fileRef.current?.click()}
                      className="grid h-20 w-20 cursor-pointer place-items-center overflow-hidden rounded-2xl border border-dashed border-white/25 bg-white/5 text-white/50 transition hover:border-electric hover:text-electric"
                    >
                      {logo ? <img src={logo} alt="logo" className="h-full w-full object-contain" /> : <ImagePlus size={26} />}
                    </button>
                    {logo && (
                      <Button size="sm" variant="ghost" icon={<Trash2 size={15} />} onClick={() => setLogo(null)}>
                        Remove
                      </Button>
                    )}
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) setLogo(await readLogo(f));
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              </div>
            </Panel>
            <Panel>
              <div className="mb-2 font-display text-sm font-bold text-white/80">Show options</div>
              <Toggle checked={sound} onChange={setSound} label="Sound effects" hint="Synthesized game-show sounds" />
              <Toggle checked={present} onChange={setPresent} label="Presentation mode" hint="Go fullscreen when the show starts (F key)" />
            </Panel>
          </div>

          <Panel className="flex flex-col">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <Users size={20} className="text-electric" />
              <div className="font-display text-sm font-bold text-white/80">Participants</div>
              <div className="ml-auto flex items-center gap-2">
                <Button size="sm" variant="ghost" icon={<Wand2 size={15} />} disabled={started} onClick={() => setRows((rs) => rs.map((x, i) => ({ ...x, name: DEMO_NAMES[i] ?? `Player ${i + 1}` })))}>
                  Demo names
                </Button>
                <Button size="sm" variant="ghost" icon={<Shuffle size={15} />} onClick={() => setRows((r) => shuffle(r))}>
                  Shuffle
                </Button>
                <div className="flex items-center gap-1 rounded-2xl bg-black/30 p-1">
                  <button disabled={started} onClick={() => setCount(rows.length - 1)} className="grid h-9 w-9 cursor-pointer place-items-center rounded-xl hover:bg-white/10 disabled:opacity-30">
                    <Minus size={16} />
                  </button>
                  <span className="w-10 text-center font-display text-lg font-bold">{rows.length}</span>
                  <button disabled={started} onClick={() => setCount(rows.length + 1)} className="grid h-9 w-9 cursor-pointer place-items-center rounded-xl hover:bg-white/10 disabled:opacity-30">
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            </div>
            {started && (
              <div className="mb-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-100">
                The competition has started: you can rename participants, but not add or remove them.
              </div>
            )}
            <div className="grid flex-1 content-start gap-2.5 sm:grid-cols-2">
              <AnimatePresence initial={false}>
                {rows.map((r, i) => (
                  <motion.div
                    key={i}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="flex items-center gap-3 rounded-2xl border border-white/8 bg-white/[0.04] p-2 pr-3"
                  >
                    <Avatar id={r.id ?? `new-${i}`} name={r.name || String(i + 1)} size={36} />
                    <input
                      value={r.name}
                      maxLength={28}
                      placeholder={`Participant ${i + 1}`}
                      onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                      className={`h-10 flex-1 rounded-xl bg-transparent px-2 text-lg font-semibold outline-none placeholder-white/25 focus:bg-white/5 ${touched && !r.name.trim() ? 'ring-2 ring-red-400/60' : ''}`}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            <div
              className={`mt-5 rounded-2xl border px-4 py-2.5 text-sm ${plan.ok ? 'border-lime-300/25 bg-lime-400/10 text-lime-100' : 'border-rose-400/40 bg-rose-500/15 text-rose-100'}`}
            >
              Headphone Challenge: {plan.teams} teams × {plan.wordsPerTeam} words = <b>{plan.required}</b> needed · database: <b>{plan.available}</b> ·{' '}
              {plan.ok ? (
                <>Stock d'imprévus: <b>{plan.reserve}</b> reserve words</>
              ) : (
                <>
                  <b>{plan.shortfall} word(s) missing</b> — add words in Settings → Headphones before Round 3 (no duplicates are ever generated).
                </>
              )}
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
              <div className="min-h-6 text-sm text-red-300">{touched && errors[0]}</div>
              <Button variant="primary" size="lg" icon={<Rocket size={20} />} onClick={start}>
                {state.participants.length ? 'Save & return to lobby' : 'Launch the competition'}
              </Button>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
