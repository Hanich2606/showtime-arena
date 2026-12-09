import { rankParticipants } from './scoring';
import type { GameState } from './types';

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'competition';
}

const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

export function exportCSV(state: GameState) {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [['Rank', 'Name', 'Round 1 (Kahoot)', 'Round 2 (Mr White)', 'Round 3 (Headphones)', 'Adjustment', 'Total']];
  for (const r of rankParticipants(state.participants)) {
    const p = r.participant;
    rows.push([String(r.rank), p.name, String(p.scores.r1), String(p.scores.r2), String(p.scores.r3), String(p.adjustment), String(r.total)]);
  }
  const csv = '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
  download(`${slug(state.settings.title)}-results-${stamp()}.csv`, csv, 'text/csv;charset=utf-8');
}

export function exportJSON(state: GameState) {
  const ranked = rankParticipants(state.participants);
  const payload = {
    competition: state.settings.title,
    exportedAt: new Date().toISOString(),
    results: ranked.map((r) => ({
      rank: r.rank,
      id: r.participant.id,
      name: r.participant.name,
      round1: r.participant.scores.r1,
      round2: r.participant.scores.r2,
      round3: r.participant.scores.r3,
      adjustment: r.participant.adjustment,
      total: r.total,
    })),
    fullState: { ...state, settings: { ...state.settings, logo: state.settings.logo ? '[image omitted]' : null } },
  };
  download(`${slug(state.settings.title)}-results-${stamp()}.json`, JSON.stringify(payload, null, 2), 'application/json');
}
