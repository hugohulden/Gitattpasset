// Parser för ackordsyntaxen.
//
//   bpm: 96
//   start: 4.2        # sekunder till första slaget
//   takt: 4/4
//   [Vers] G . . . | D . . . | Em . . . | C . . .
//   [Refräng] C . D . | G . Em . | C . D . | G . . .
//   [Vers]            # en ensam etikett som redan finns = upprepa sektionen
//
// Ett ackord eller en punkt = ett slag. "|" = taktstreck. "%" = upprepa förra takten.
// "N.C." = inget ackord. "x2" sist på en rad upprepar radens takter.
// En rad utan punkter och taktstreck tolkas som en takt per ackord ("G D Em C").
import { isValidChordName } from './chords.js';

const HEADER_RE = /^\s*(bpm|tempo|start|takt|meter|titel|title)\s*:\s*(.*?)\s*$/i;
const NC = new Set(['N.C.', 'NC', 'N.C']);

function stripComment(line) {
  // "#" räknas som kommentar bara i början eller efter mellanslag (så att F# fungerar).
  const m = /(^|\s)#/.exec(line);
  return m ? line.slice(0, m.index) : line;
}

export function parseChordSheet(text, { defaultBpm = 90, defaultMeter = '4/4' } = {}) {
  const out = {
    title: '', bpm: defaultBpm, start: 0, meter: defaultMeter, beatsPerBar: 4,
    events: [], sections: [], totalBeats: 0, errors: [], warnings: [],
  };
  const setMeter = (v, ln) => {
    const m = /^(\d+)\s*\/\s*(\d+)$/.exec(v);
    if (!m || +m[1] < 1 || +m[1] > 12) { out.errors.push({ line: ln, msg: `Okänd taktart "${v}". Skriv t.ex. 4/4, 3/4 eller 6/8.` }); return; }
    out.meter = `${+m[1]}/${+m[2]}`;
    out.beatsPerBar = +m[1];
  };
  setMeter(defaultMeter, 0);

  const defined = new Map(); // namn -> { events (relativa), beats }
  let beat = 0;
  let current = null; // pågående sektion
  let lastEvent = null;
  let barIndex = 0;
  let prevBar = null; // [{chord, beats}] för %

  const openSection = (name) => {
    closeSection();
    current = { name, startBeat: beat, beats: 0, events: [] };
  };
  const closeSection = () => {
    if (!current) return;
    current.beats = beat - current.startBeat;
    if (current.beats > 0) {
      out.sections.push({ name: current.name, startBeat: current.startBeat, beats: current.beats });
      if (current.name && !defined.has(current.name)) {
        defined.set(current.name, {
          beats: current.beats,
          events: current.events.map((e) => ({ chord: e.chord, rel: e.beat - current.startBeat, beats: e.beats })),
        });
      }
    }
    current = null;
  };
  const pushChord = (chord, sectionName) => {
    const ev = { chord, beat, beats: 1, section: sectionName, bar: barIndex };
    out.events.push(ev);
    current?.events.push(ev);
    lastEvent = ev;
    beat += 1;
  };
  const extend = () => {
    if (!lastEvent) { pushChord(null, current?.name ?? ''); return; }
    lastEvent.beats += 1;
    beat += 1;
  };

  const lines = String(text || '').replace(/\r/g, '').split('\n');
  lines.forEach((rawLine, idx) => {
    const ln = idx + 1;
    let line = stripComment(rawLine).trim();
    if (!line) return;
    const hm = HEADER_RE.exec(line);
    if (hm) {
      const key = hm[1].toLowerCase(); const val = hm[2];
      if (key === 'bpm' || key === 'tempo') {
        const v = parseFloat(val.replace(',', '.'));
        if (!(v >= 20 && v <= 300)) out.errors.push({ line: ln, msg: `BPM måste vara ett tal mellan 20 och 300 (fick "${val}").` });
        else out.bpm = v;
      } else if (key === 'start') {
        const v = parseFloat(val.replace(',', '.'));
        if (!(v >= 0)) out.errors.push({ line: ln, msg: `Start måste vara antal sekunder, t.ex. 4.2 (fick "${val}").` });
        else out.start = v;
      } else if (key === 'takt' || key === 'meter') setMeter(val, ln);
      else out.title = val;
      return;
    }

    // Sektionsetikett
    let label = null;
    const lm = /^\[([^\]]+)\]\s*(.*)$/.exec(line);
    if (lm) { label = lm[1].trim(); line = lm[2].trim(); }

    if (label && !line && defined.has(label)) {
      // Upprepa en tidigare definierad sektion.
      closeSection();
      const def = defined.get(label);
      const startBeat = beat;
      for (const e of def.events) {
        const ev = { chord: e.chord, beat: startBeat + e.rel, beats: e.beats, section: label, bar: barIndex + Math.floor(e.rel / out.beatsPerBar) };
        out.events.push(ev);
      }
      beat = startBeat + def.beats;
      barIndex += Math.ceil(def.beats / out.beatsPerBar);
      lastEvent = out.events[out.events.length - 1] || lastEvent;
      out.sections.push({ name: label, startBeat, beats: def.beats });
      return;
    }
    if (label) openSection(label);
    else if (!current) openSection('');
    if (!line) return;

    // Upprepning "x2" sist på raden.
    let repeat = 1;
    const rm = /\s*[x×](\d+)\s*$/i.exec(line);
    if (rm) { repeat = Math.max(1, Math.min(16, +rm[1])); line = line.slice(0, rm.index).trim(); }

    const tokens = line.replace(/\|/g, ' | ').split(/\s+/).filter(Boolean);
    const simple = !tokens.some((t) => t === '.' || t === '|' || t === '%');

    // Dela upp i takter: [[tok, tok…], …]
    const bars = [];
    let curBar = [];
    for (const t of tokens) {
      if (t === '|') { if (curBar.length) bars.push(curBar); curBar = []; continue; }
      if (simple) { bars.push([t]); continue; }
      curBar.push(t);
    }
    if (curBar.length) bars.push(curBar);

    for (let r = 0; r < repeat; r++) {
      for (const bar of bars) {
        let content = bar;
        if (bar.length === 1 && bar[0] === '%') {
          if (!prevBar) { out.errors.push({ line: ln, msg: '"%" (upprepa takt) kräver en takt före.' }); continue; }
          content = prevBar;
        }
        const barStartBeat = beat;
        if (simple) {
          const t = content[0];
          if (!NC.has(t) && !isValidChordName(t)) { out.errors.push({ line: ln, msg: `Okänt ackord "${t}".` }); continue; }
          pushChord(NC.has(t) ? null : t, current.name);
          for (let i = 1; i < out.beatsPerBar; i++) extend();
        } else {
          for (const t of content) {
            if (t === '.') extend();
            else if (NC.has(t)) pushChord(null, current.name);
            else if (isValidChordName(t)) pushChord(t, current.name);
            else { out.errors.push({ line: ln, msg: `Okänt ackord "${t}".` }); pushChord(null, current.name); }
          }
          const n = beat - barStartBeat;
          if (n !== out.beatsPerBar && r === 0) {
            out.warnings.push({ line: ln, msg: `En takt har ${n} slag men taktarten ${out.meter} har ${out.beatsPerBar}.` });
          }
        }
        prevBar = content;
        barIndex++;
      }
    }
  });
  closeSection();
  out.totalBeats = beat;
  if (!out.events.length && !out.errors.length) out.errors.push({ line: 0, msg: 'Inga ackord hittades.' });
  return out;
}

/** Slå ihop följande likadana ackord inom samma sektionsinstans (det är "bytena"). */
export function chordChanges(sheet) {
  const res = [];
  let secIdx = 0;
  const secStarts = sheet.sections.map((s) => s.startBeat);
  for (const e of sheet.events) {
    while (secIdx + 1 < secStarts.length && e.beat >= secStarts[secIdx + 1]) secIdx++;
    const prev = res[res.length - 1];
    if (prev && prev.chord === e.chord && prev.sectionIdx === secIdx) { prev.beats += e.beats; continue; }
    res.push({ chord: e.chord, beat: e.beat, beats: e.beats, section: e.section, sectionIdx: secIdx });
  }
  return res;
}

/**
 * Tidslinje i mediatid (sekunder i videon). Med taps används de inspelade tidpunkterna
 * för bytena, och efter sista tapen extrapoleras med BPM.
 */
export function buildSongTimeline(sheet, taps = null) {
  const changes = chordChanges(sheet);
  const spb = 60 / sheet.bpm;
  const t = taps && taps.length ? taps : null;
  const items = changes.map((c, i) => {
    let t0;
    if (t && i < t.length) t0 = t[i];
    else if (t) { const L = t.length - 1; t0 = t[L] + (c.beat - changes[L].beat) * spb; }
    else t0 = sheet.start + c.beat * spb;
    return { ...c, t0 };
  });
  for (let i = 0; i < items.length; i++) {
    items[i].t1 = i + 1 < items.length ? items[i + 1].t0 : items[i].t0 + items[i].beats * spb;
  }
  const sections = sheet.sections.map((s, idx) => {
    const its = items.filter((it) => it.sectionIdx === idx);
    return its.length ? { name: s.name || `Del ${idx + 1}`, idx, t0: its[0].t0, t1: its[its.length - 1].t1 } : null;
  }).filter(Boolean);
  return { items, sections };
}

/** Index för ackordet som gäller vid mediatid t (−1 före första). */
export function indexAtTime(items, t) {
  let lo = 0, hi = items.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (items[mid].t0 <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}

/** Ackordföljd i slag för spelaren. beatsPerChord ersätter skrivna längder om angivet. */
export function progressionTimeline(sheet, beatsPerChord = null) {
  const changes = chordChanges(sheet);
  if (!beatsPerChord) return { items: changes.map((c) => ({ chord: c.chord, start: c.beat, len: c.beats, section: c.section })), total: sheet.totalBeats };
  let pos = 0;
  const items = changes.map((c) => { const it = { chord: c.chord, start: pos, len: beatsPerChord, section: c.section }; pos += beatsPerChord; return it; });
  return { items, total: pos };
}
