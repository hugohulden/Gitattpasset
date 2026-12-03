// Små byggstenar för att visa en låt: ackordschema, grepp och slagmönster.
import { h } from '../ui/dom.js';
import { parsedProgression, patternById, pushedSlots, changeBeatsOf } from '../progressions.js';
import { chordById, chordForName, chordSVG, displayName } from '../chords.js';
import { getState } from '../storage.js';

/** Hela låtens ackordschema, takt för takt, uppdelat i delar ([Vers], [Refräng] …). */
export function songChart(p, { compact = false } = {}) {
  const sheet = parsedProgression(p);
  const bars = new Map();
  for (const e of sheet.events) {
    if (!bars.has(e.bar)) bars.set(e.bar, { section: e.section, chords: [] });
    bars.get(e.bar).chords.push(e.chord || 'N.C.');
  }
  const groups = [];
  for (const [, bar] of [...bars.entries()].sort((a, b) => a[0] - b[0])) {
    const last = groups[groups.length - 1];
    if (!last || last.section !== bar.section) groups.push({ section: bar.section, bars: [bar] });
    else last.bars.push(bar);
  }
  return h('div', { class: `song-chart${compact ? ' compact' : ''}`, 'aria-label': 'Ackordschema' },
    groups.map((g) => h('div', { class: 'chart-section' },
      g.section ? h('div', { class: 'chart-label' }, g.section) : null,
      h('div', { class: 'chart-bars' }, g.bars.map((b) => h('div', { class: 'chart-bar' },
        b.chords.map((c) => h('span', { class: 'chart-chord' }, c))))))));
}

/** Rad med ackorddiagram. ids = ackord-id:n, fresh = id:n som är nya för dig. */
export function chordRow(ids, { fresh = [] } = {}) {
  const hand = getState().settings.hand;
  return h('div', { class: 'chord-row' }, ids.map((id) => {
    const c = chordById(id);
    if (!c) return null;
    return h('a', { class: `chord-card${fresh.includes(id) ? ' fresh' : ''}`, href: `#/ackord/${encodeURIComponent(id)}` },
      h('b', {}, displayName(id)), fresh.includes(id) ? h('span', { class: 'badge' }, 'nytt') : null,
      h('div', { class: 'mini-diagram', html: chordSVG(c, { hand }) }));
  }));
}

/** Ackord-id:n för en låt (i ordning). */
export function chordIdsOf(p) {
  const names = [...new Set(parsedProgression(p).events.map((e) => e.chord).filter(Boolean))];
  return names.map((n) => chordForName(n)?.id).filter(Boolean);
}

/** Det mönster som gäller för en låt: eget sparat mönster om det finns, annars låtens. */
export function songPattern(p) {
  const custom = getState().customStrum?.[`song:${p.id}`];
  if (custom) return { id: 'custom', name: 'Ditt eget mönster', ...custom };
  return p.strum ? patternById(p.strum) : null;
}

function slotLabel(i, sub) {
  if (sub === 1) return String(i + 1);
  if (i % sub === 0) return String(i / sub + 1);
  return sub === 4 ? ['', 'e', 'o', 'a'][i % 4] : 'o';
}

/** Stillastående bild av ett slagmönster (samma utseende som i spelaren). */
export function strumPreview(pat, song = null) {
  if (!pat) return null;
  const sub = pat.sub || 2;
  const pushed = song ? pushedSlots(pat, changeBeatsOf(song), parsedProgression(song).beatsPerBar || 4) : new Set();
  return h('div', { class: `strum-row${sub === 4 ? ' sixteenths' : ''}`, 'aria-label': `Slagmönster ${pat.name}` },
    [...pat.pattern].map((c, i) => h('span', { class: `strum ${c === '-' ? 'rest' : ''}${pushed.has(i) ? ' push' : ''}` },
      h('b', {}, c === 'D' ? '↓' : c === 'U' ? '↑' : c === '-' ? '·' : c), h('small', {}, slotLabel(i, sub)))),
    pat.pick ? h('p', { class: 'hint pick-note' }, 'Plock: B = bassträngen i greppet, siffrorna = strängnummer (1 = tunnaste).') : null);
}
