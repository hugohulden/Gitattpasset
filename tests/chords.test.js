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

test('Alla kända låtar har ett giltigt slagmönster i rätt taktart', async () => {
  const { SONGS, suggestedPattern, patternById } = await import('../js/progressions.js');
  for (const p of SONGS) {
    assert(p.strum, `${p.id} saknar mönster`);
    const pat = patternById(p.strum);
    assert(pat.id === p.strum && pat.meter === parsedProgression(p).meter, p.id);
    assert(patternById(suggestedPattern(p, 1)).level === 1, `${p.id}: nybörjare ska få ett nivå 1-mönster`);
  }
});

test('Slagmönstren har rätt längd för taktart och upplösning', async () => {
  const { STRUM_PATTERNS } = await import('../js/progressions.js');
  for (const p of STRUM_PATTERNS) {
    const beats = +p.meter.split('/')[0];
    assert(p.pattern.length === beats * (p.sub || 2), `${p.id}: ${p.pattern.length}`);
    assert(p.pick ? /^[B1-6-]+$/.test(p.pattern) : /^[DU-]+$/.test(p.pattern), p.id);
  }
});

test('Låtarnas stil och mönster finns och passar taktarten', async () => {
  const { SONGS, patternById, parsedProgression } = await import('../js/progressions.js');
  const { STYLES } = await import('../js/audio/backing.js');
  for (const p of SONGS) {
    const sheet = parsedProgression(p);
    assert(!sheet.errors.length, `${p.id}: ${sheet.errors.map((e) => e.msg)}`);
    if (p.style) assert(STYLES[p.style] && STYLES[p.style].meter === sheet.meter, `${p.id}: stil ${p.style}`);
    if (p.strum) assert(patternById(p.strum)?.meter === sheet.meter, `${p.id}: mönster ${p.strum}`);
    assert(p.bpm >= 50 && p.bpm <= 200, `${p.id}: bpm`);
  }
});

test('Originalgreppen finns och har rätt toner', async () => {
  const { chordForName, chordMidiNotes } = await import('../js/chords.js');
  const pcs = (n) => new Set(chordMidiNotes(chordForName(n)).map((m) => m % 12));
  for (const n of ['Cmaj7', 'G6', 'D/F#', 'Am/E', 'D6add9/F#']) assert(chordForName(n), n);
  assert(chordMidiNotes(chordForName('D/F#'))[0] % 12 === 6, 'D/F# ska ha F# i basen');
  assert(chordMidiNotes(chordForName('Am/E'))[0] % 12 === 4, 'Am/E ska ha E i basen');
  assert(pcs('Cmaj7').has(11) && pcs('G6').has(4), 'maj7/6-toner');
});

test('Wonderwall: byte varannat slag och föregripna slag före varje byte', async () => {
  const { progressionById, patternById, pushedSlots, changeBeatsOf, parsedProgression } = await import('../js/progressions.js');
  const p = progressionById('l-wonderwall');
  const ev = parsedProgression(p).events.filter((e) => e.chord);
  assert(ev.every((e) => e.beats === 2), JSON.stringify(ev.map((e) => e.beats)));
  const pushed = [...pushedSlots(patternById('wonderwall'), changeBeatsOf(p), 4)].sort((a, b) => a - b);
  assert(JSON.stringify(pushed) === '[6,7,14,15]', JSON.stringify(pushed));
});
