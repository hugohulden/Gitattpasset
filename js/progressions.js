// Förinlagda ackordföljder och slagmönster.
// Följderna skrivs i samma syntax som låtbiblioteket (se chordsheet.js).
// Visorna är traditionella/upphovsrättsfria; här finns bara enkla ackordförslag, inga texter.
import { parseChordSheet } from './chordsheet.js';

export const PROGRESSIONS = [
  { id: 'pop-g', title: 'I–V–vi–IV i G', group: 'Pop', bpm: 80, sheet: 'takt: 4/4\nG . . . | D . . . | Em . . . | C . . .' },
  { id: 'pop-c', title: 'I–V–vi–IV i C', group: 'Pop', bpm: 80, sheet: 'takt: 4/4\nC . . . | G . . . | Am . . . | F . . .' },
  { id: 'pop-d', title: 'I–V–vi–IV i D', group: 'Pop', bpm: 80, sheet: 'takt: 4/4\nD . . . | A . . . | Bm . . . | G . . .' },
  { id: 'em-c-g-d', title: 'Em – C – G – D', group: 'Pop', bpm: 84, sheet: 'takt: 4/4\nEm . . . | C . . . | G . . . | D . . .' },
  { id: 'a-d-e', title: 'A – D – E', group: 'Nybörjare', bpm: 76, sheet: 'takt: 4/4\nA . . . | D . . . | E . . . | A . . .' },
  { id: 'd-a-bm-g', title: 'D – A – Bm – G', group: 'Pop', bpm: 80, sheet: 'takt: 4/4\nD . . . | A . . . | Bm . . . | G . . .' },
  { id: 'blues-a', title: '12-takters blues i A', group: 'Blues', bpm: 90, style: 'shuffle',
    sheet: 'takt: 4/4\nA . . . | A . . . | A . . . | A . . .\nD . . . | D . . . | A . . . | A . . .\nE . . . | D . . . | A . . . | E . . .' },
  { id: 'blues-a7', title: '12-takters blues i A (7-ackord)', group: 'Blues', bpm: 90, style: 'shuffle',
    sheet: 'takt: 4/4\nA7 . . . | D7 . . . | A7 . . . | A7 . . .\nD7 . . . | D7 . . . | A7 . . . | A7 . . .\nE7 . . . | D7 . . . | A7 . . . | E7 . . .' },
  { id: 'blues-e', title: '12-takters blues i E', group: 'Blues', bpm: 90, style: 'shuffle',
    sheet: 'takt: 4/4\nE . . . | E . . . | E . . . | E . . .\nA . . . | A . . . | E . . . | E . . .\nB7 . . . | A . . . | E . . . | B7 . . .' },
  { id: 'segla', title: 'Vem kan segla förutan vind? (trad.)', group: 'Visor', bpm: 72, style: 'ballad',
    sheet: 'takt: 4/4\n[A] Am . . . | Dm . . . | E . . . | Am . . .\n[B] Am . . . | Dm . . . | E . . . | Am . . .' },
  { id: 'noak', title: 'Gubben Noak (Bellman)', group: 'Visor', bpm: 96, style: 'folk',
    sheet: 'takt: 4/4\nD . . . | A . . . | D . . . | A . D .\nD . . . | G . . . | D . A . | D . . .' },
  { id: 'hage', title: 'Uti vår hage (trad.)', group: 'Visor', bpm: 88, style: 'folk',
    sheet: 'takt: 4/4\nG . . . | D . . . | G . . . | D . G .\nC . . . | G . . . | D . . . | G . . .' },
  { id: 'grodorna', title: 'Små grodorna (trad.)', group: 'Visor', bpm: 100, style: 'folk',
    sheet: 'takt: 4/4\nD . . . | D . . . | A . . . | D . . .\nD . . . | D . . . | A . . . | D . . .' },
  { id: 'vals-g', title: 'Vals i G (G – C – D)', group: 'Vals', bpm: 108, style: 'vals',
    sheet: 'takt: 3/4\nG . . | G . . | C . . | G . . | D . . | D . . | G . . | G . .' },
  { id: 'vals-am', title: 'Vals i Am (Am – Dm – E)', group: 'Vals', bpm: 108, style: 'vals',
    sheet: 'takt: 3/4\nAm . . | Am . . | Dm . . | Am . . | E . . | E . . | Am . . | Am . .' },
];

const cache = new Map();
export function parsedProgression(p) {
  if (!cache.has(p.id)) cache.set(p.id, parseChordSheet(p.sheet, { defaultBpm: p.bpm }));
  return cache.get(p.id);
}
export function progressionById(id) { return PROGRESSIONS.find((p) => p.id === id); }

/** Ackordnamn som en följd kräver. */
export function progressionChords(p) {
  return [...new Set(parsedProgression(p).events.map((e) => e.chord).filter(Boolean))];
}

/** Byten-spår: kompet växlar mellan två ackord, varannan takt (eller varje takt). */
export function changesTrackSheet(a, b, barsEach = 2, meter = '4/4') {
  const beats = +meter.split('/')[0];
  const bar = (c) => [c, ...Array(beats - 1).fill('.')].join(' ');
  const seq = [];
  for (let i = 0; i < barsEach; i++) seq.push(bar(a));
  for (let i = 0; i < barsEach; i++) seq.push(bar(b));
  return `takt: ${meter}\n${seq.join(' | ')}`;
}

// ---- Slagmönster ----
// Ett tecken per åttondel: D = nedslag, U = uppslag, - = paus (handen fortsätter röra sig).
export const STRUM_PATTERNS = [
  { id: 'fyra-ned', name: 'Fyra nedslag', meter: '4/4', pattern: 'D-D-D-D-', level: 1, start: 60 },
  { id: 'ett-tre', name: 'Nedslag på 1 och 3', meter: '4/4', pattern: 'D---D---', level: 1, start: 60 },
  { id: 'atton', name: 'Ned–upp åttondelar', meter: '4/4', pattern: 'DUDUDUDU', level: 2, start: 60 },
  { id: 'old-faithful', name: 'Old Faithful', meter: '4/4', pattern: 'D-DU-UDU', level: 3, start: 60 },
  { id: 'pop', name: 'Popmönster', meter: '4/4', pattern: 'D-D-DUDU', level: 2, start: 64 },
  { id: 'folk', name: 'Visa / folk', meter: '4/4', pattern: 'D-DUD-DU', level: 3, start: 64 },
  { id: 'vals', name: 'Vals', meter: '3/4', pattern: 'D-DUDU', level: 2, start: 80 },
  { id: 'shuffle', name: 'Shuffle (svängt)', meter: '4/4', pattern: 'DUDUDUDU', swing: true, level: 3, start: 70 },
];
export function patternById(id) { return STRUM_PATTERNS.find((p) => p.id === id) || STRUM_PATTERNS[0]; }
