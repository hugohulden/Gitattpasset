import { test, assert, assertEq, assertClose } from './harness.js';
import { parseChordSheet, chordChanges, buildSongTimeline, indexAtTime, progressionTimeline } from '../js/chordsheet.js';

const EXAMPLE = `bpm: 96
start: 4.2        # sekunder till första slaget
takt: 4/4
[Vers] G . . . | D . . . | Em . . . | C . . .
[Refräng] C . D . | G . Em . | C . D . | G . . .`;

test('Exemplet ur specen tolkas utan fel', () => {
  const s = parseChordSheet(EXAMPLE);
  assertEq(s.errors, []);
  assertEq(s.warnings, []);
  assert(s.bpm === 96 && s.start === 4.2 && s.meter === '4/4');
  assertEq(s.events.map((e) => e.chord), ['G', 'D', 'Em', 'C', 'C', 'D', 'G', 'Em', 'C', 'D', 'G']);
  assertEq(s.events.map((e) => e.beats), [4, 4, 4, 4, 2, 2, 2, 2, 2, 2, 4]);
  assertEq(s.sections.map((x) => [x.name, x.startBeat, x.beats]), [['Vers', 0, 16], ['Refräng', 16, 16]]);
  assert(s.totalBeats === 32);
});

test('Kommentarer tas bort men F# överlever', () => {
  const s = parseChordSheet('F#m . . . | C#7 . . . # kommentar\n# hel rad\nBb . . .');
  assertEq(s.errors, []);
  assertEq(s.events.map((e) => e.chord), ['F#m', 'C#7', 'Bb']);
});

test('Okänt ackord ger fel med radnummer', () => {
  const s = parseChordSheet('G . . . | Q . . .');
  assert(s.errors.length === 1 && s.errors[0].line === 1, JSON.stringify(s.errors));
});

test('Takt med fel antal slag ger varning', () => {
  const s = parseChordSheet('takt: 3/4\nG . . | D . . .');
  assert(s.warnings.length === 1, JSON.stringify(s.warnings));
});

test('Komma som decimaltecken i start', () => {
  assert(parseChordSheet('start: 3,5\nG . . .').start === 3.5);
});

test('Enkel rad utan punkter = en takt per ackord', () => {
  const s = parseChordSheet('G D Em C');
  assertEq(s.events.map((e) => [e.chord, e.beat, e.beats]), [['G', 0, 4], ['D', 4, 4], ['Em', 8, 4], ['C', 12, 4]]);
});

test('Ensam etikett upprepar definierad sektion', () => {
  const s = parseChordSheet('[Vers] G . . . | D . . .\n[Ref] C . . . | G . . .\n[Vers]\n[Ref]');
  assertEq(s.errors, []);
  assert(s.totalBeats === 32, `totalBeats ${s.totalBeats}`);
  assertEq(s.sections.map((x) => x.name), ['Vers', 'Ref', 'Vers', 'Ref']);
  assertEq(s.events.map((e) => e.chord), ['G', 'D', 'C', 'G', 'G', 'D', 'C', 'G']);
});

test('Etikett på egen rad följd av ackordrader', () => {
  const s = parseChordSheet('[Intro]\nG . . . | C . . .\nD . . . | G . . .');
  assertEq(s.sections.map((x) => [x.name, x.beats]), [['Intro', 16]]);
});

test('% och x2', () => {
  const s = parseChordSheet('G . C . | % | D . . . x2');
  assertEq(s.events.map((e) => e.chord), ['G', 'C', 'G', 'C', 'D', 'G', 'C', 'G', 'C', 'D']);
  assert(s.totalBeats === 24);
});

test('N.C. och inledande punkt', () => {
  const s = parseChordSheet('N.C. . . . | G . . .');
  assertEq(s.events.map((e) => e.chord), [null, 'G']);
});

test('Tom text ger fel', () => {
  assert(parseChordSheet('').errors.length === 1);
});

test('Byten slås ihop men inte över sektionsgräns', () => {
  const s = parseChordSheet('[A] G . . . | G . . .\n[B] G . . . | D . . .');
  const ch = chordChanges(s);
  assertEq(ch.map((c) => [c.chord, c.beats, c.sectionIdx]), [['G', 8, 0], ['G', 4, 1], ['D', 4, 1]]);
});

test('Tidslinje från BPM och start', () => {
  const s = parseChordSheet(EXAMPLE);
  const { items, sections } = buildSongTimeline(s);
  assertClose(items[0].t0, 4.2, 1e-9);
  assertClose(items[1].t0, 4.2 + 4 * 60 / 96, 1e-9);
  assertClose(items[4].t0, 4.2 + 16 * 0.625, 1e-9);
  assertEq(sections.map((x) => x.name), ['Vers', 'Refräng']);
  assertClose(sections[1].t0, 14.2, 1e-9);
  assertClose(sections[1].t1, 4.2 + 32 * 0.625, 1e-9);
  assert(indexAtTime(items, 0) === -1);
  assert(indexAtTime(items, 4.2) === 0);
  assert(indexAtTime(items, 7) === 1);
  assert(indexAtTime(items, 999) === items.length - 1);
});

test('Tidslinje med taps och extrapolering efter sista tap', () => {
  const s = parseChordSheet('bpm: 60\nG . . . | D . . . | Em . . . | C . . .');
  const { items } = buildSongTimeline(s, [1.0, 5.5]);
  assertEq(items.map((i) => i.t0), [1.0, 5.5, 9.5, 13.5]);
});

test('Spelarens tidslinje med valfritt antal slag per ackord', () => {
  const s = parseChordSheet('G . . . | D . . . | Em . C .');
  const a = progressionTimeline(s);
  assertEq(a.items.map((i) => [i.chord, i.start, i.len]), [['G', 0, 4], ['D', 4, 4], ['Em', 8, 2], ['C', 10, 2]]);
  const b = progressionTimeline(s, 8);
  assertEq(b.items.map((i) => [i.chord, i.start, i.len]), [['G', 0, 8], ['D', 8, 8], ['Em', 16, 8], ['C', 24, 8]]);
  assert(b.total === 32);
});
