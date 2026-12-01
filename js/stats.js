// Statistik: streak, minuter, kalender och enkla SVG-grafer (utan bibliotek).
import { dateKey } from './storage.js';

export const MIN_DAY_SECONDS = 300; // en dag räknas om man övat minst 5 minuter

export function practicedDays(state) {
  const days = new Set();
  for (const [d, sec] of Object.entries(state.log || {})) if (sec >= MIN_DAY_SECONDS) days.add(d);
  for (const s of state.sessions || []) days.add(s.d);
  return days;
}

export function doneToday(state, today = new Date()) {
  const k = dateKey(today);
  return (state.sessions || []).some((s) => s.d === k);
}

function shift(d, days) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + days); return x; }

/** Dagar i rad. Är dagens pass inte gjort än räknas streaken fram till i går. */
export function streak(state, today = new Date()) {
  const days = practicedDays(state);
  let d = days.has(dateKey(today)) ? today : shift(today, -1);
  let n = 0;
  while (days.has(dateKey(d))) { n++; d = shift(d, -1); }
  return n;
}

export function longestStreak(state) {
  const days = [...practicedDays(state)].sort();
  let best = 0, cur = 0, prev = null;
  for (const k of days) {
    const [y, m, dd] = k.split('-').map(Number);
    const d = new Date(y, m - 1, dd);
    cur = prev && dateKey(shift(prev, 1)) === k ? cur + 1 : 1;
    best = Math.max(best, cur);
    prev = d;
  }
  return best;
}

export function totalMinutes(state) {
  return Math.round(Object.values(state.log || {}).reduce((s, x) => s + x, 0) / 60);
}

/** Veckor (mån–sön) för en månad: [[{key, day, sec}|null ×7], …] */
export function monthGrid(state, year, month) {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const cells = Array(offset).fill(null);
  for (let i = 1; i <= days; i++) {
    const k = dateKey(new Date(year, month, i));
    cells.push({ key: k, day: i, sec: state.log?.[k] || 0, session: (state.sessions || []).some((s) => s.d === k) });
  }
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/**
 * Enkel linjegraf som SVG-sträng.
 * @param {{x:number,y:number,label?:string}[]} pts
 */
export function lineChartSVG(pts, { width = 320, height = 160, yMax = null, target = null, yLabel = '', color = 'var(--accent)' } = {}) {
  const pad = { l: 34, r: 10, t: 12, b: 22 };
  const w = width - pad.l - pad.r, h = height - pad.t - pad.b;
  const maxY = Math.max(yMax ?? 0, target ?? 0, ...pts.map((p) => p.y), 10);
  const niceMax = Math.ceil(maxY / 10) * 10;
  const n = pts.length;
  const X = (i) => pad.l + (n <= 1 ? w / 2 : (i / (n - 1)) * w);
  const Y = (v) => pad.t + h - (v / niceMax) * h;
  const out = [`<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${yLabel}" xmlns="http://www.w3.org/2000/svg">`];
  for (let g = 0; g <= 4; g++) {
    const v = (niceMax / 4) * g; const y = Y(v);
    out.push(`<line x1="${pad.l}" y1="${y}" x2="${width - pad.r}" y2="${y}" class="chart-grid"/>`);
    out.push(`<text x="${pad.l - 6}" y="${y + 4}" text-anchor="end" class="chart-axis">${Math.round(v)}</text>`);
  }
  if (target != null) out.push(`<line x1="${pad.l}" y1="${Y(target)}" x2="${width - pad.r}" y2="${Y(target)}" class="chart-target"/><text x="${width - pad.r}" y="${Y(target) - 4}" text-anchor="end" class="chart-axis">mål ${target}</text>`);
  if (n) {
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ');
    out.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`);
    pts.forEach((p, i) => out.push(`<circle cx="${X(i).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3.5" fill="${color}"><title>${p.label ?? ''} ${p.y}</title></circle>`));
    const first = pts[0].label || '', last = pts[n - 1].label || '';
    out.push(`<text x="${pad.l}" y="${height - 6}" class="chart-axis">${first}</text>`);
    if (n > 1) out.push(`<text x="${width - pad.r}" y="${height - 6}" text-anchor="end" class="chart-axis">${last}</text>`);
  }
  out.push('</svg>');
  return out.join('');
}

export function shortDate(k) { const [, m, d] = k.split('-'); return `${+d}/${+m}`; }

export function omcSeries(state, key) {
  return (state.omc[key] || []).map((r) => ({ x: r.t, y: r.n, label: shortDate(r.d) }));
}

/** Högsta rena tempo per dag för ett slagmönster. */
export function rhythmSeries(state, patternId) {
  const h = state.rhythm[patternId]?.history || [];
  const byDay = new Map();
  for (const r of h) if (r.result === 'clean') byDay.set(r.d, Math.max(byDay.get(r.d) || 0, r.bpm));
  return [...byDay.entries()].sort().map(([d, bpm]) => ({ x: d, y: bpm, label: shortDate(d) }));
}
