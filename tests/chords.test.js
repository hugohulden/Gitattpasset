import { test, assert, assertEq } from './harness.js';
import { CHORDS, PAIRS, parseChordName, padVoicing, chordMidiNotes, chordSVG, chordById, chordForName } from '../js/chords.js';
import { PROGRESSIONS, parsedProgression } from '../js/progressions.js';

test('Alla ackord har sex band och fingrar', () => {
  for (const c of CHORDS) {
    assert(c.frets.length === 6 && c.fingers.length === 6, c.id);
    assert(c.tips && c.tips.length > 20, `tips saknas för ${c.id}`);
  }
});

test('Greppen ger rätt tonklasser för ackordnamnet', () => {
  for (const c of CHORDS) {
    const parsed = parseChordName(c.name);
    assert(parsed, `okänt namn ${c.name}`);
    const want = new Set(parsed.intervals.map((i) => (parsed.root + i) % 12));
    const got = new Set(chordMidiNotes(c).map((m) => m % 12));
    for (const pc of got) assert(want.has(pc), `${c.id}: ton ${pc} hör inte till ackordet`);
    assert(got.has(parsed.root), `${c.id}: grundton saknas`);
  }
});

test('Alla par refererar till existerande ackord', () => {
  for (const [a, b] of PAIRS) assert(chordById(a) && chordById(b), `${a}|${b}`);
});

test('Ackordnamn tolkas', () => {
  assertEq(parseChordName('F#m').root, 6);
  assert(parseChordName('Bb7').intervals.includes(10));
  assertEq(parseChordName('D/F#').bass, 6);
  assert(parseChordName('Hej') === null);
  assert(parseChordName('Cmaj7').intervals.includes(11));
});

test('Pad-voicing ligger i mellanregistret', () => {
  const v = padVoicing('G');
  assert(v.length === 3 && v.every((m) => m >= 52 && m <= 64), JSON.stringify(v));
});

test('SVG-diagram ritas och speglas för vänsterhänta', () => {
  const r = chordSVG(chordById('C'));
  const l = chordSVG(chordById('C'), { hand: 'left' });
  assert(r.startsWith('<svg') && r.includes('cd-dot'));
  assert(r !== l);
  assert(chordSVG(chordById('Bm')).includes('<rect'), 'barré saknas');
});

test('"F" i en ackordföljd visar liten F', () => {
  assert(chordForName('F').id === 'F');
});

test('Alla förinlagda följder tolkas utan fel', () => {
  for (const p of PROGRESSIONS) {
    const s = parsedProgression(p);
    assertEq(s.errors, [], p.id);
    assertEq(s.warnings, [], p.id);
  }
});
