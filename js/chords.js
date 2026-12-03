// Ackorddata, ackordteori och SVG-diagram.
// frets: sex värden från låg E till hög e. -1 = dämpad, 0 = öppen.
// fingers: 0 = inget finger, 1 = pekfinger … 4 = lillfinger.

export const TUNING = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4 (MIDI)
export const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];

export const LEVELS = [
  { n: 1, title: 'Nivå 1', desc: 'A, D och E' },
  { n: 2, title: 'Nivå 2', desc: 'Am, Em och Dm' },
  { n: 3, title: 'Nivå 3', desc: 'G och C' },
  { n: 4, title: 'Nivå 4', desc: 'Septimackord' },
  { n: 5, title: 'Nivå 5', desc: 'Fmaj7 och F' },
  { n: 6, title: 'Nivå 6', desc: 'Sus-ackord, power chords, Bm, Em7 och A7sus4' },
];

export const CHORDS = [
  { id: 'A', name: 'A', level: 1, frets: [-1, 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0],
    tips: 'Tre fingrar trängs på band 2. Luta fingrarna lite bakåt så att de får plats, och se till att höga e-strängen (öppen) klingar fritt. Slå inte an låga E-strängen.' },
  { id: 'D', name: 'D', level: 1, frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2],
    tips: 'Slå bara an de fyra ljusaste strängarna. Vanligt fel: ringfingret på B-strängen dämpar hög e – stå på fingertopparna. Tummen kan vila på låga E för att dämpa den.' },
  { id: 'E', name: 'E', level: 1, frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0],
    tips: 'Alla sex strängar ska klinga. Pekfingret på G-strängen lutar lätt mot B-strängen – kröka det mer. Ett bra "ankarackord" som är lätt att hitta.' },
  { id: 'Am', name: 'Am', level: 2, frets: [-1, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0],
    tips: 'Samma form som E, flyttad en sträng uppåt. Slå inte an låga E. Kontrollera att höga e (öppen) inte dämpas av pekfingret.' },
  { id: 'Em', name: 'Em', level: 2, frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0],
    tips: 'Det lättaste ackordet – alla sex strängar. Tryck med fingertopparna så att G-strängen inte dämpas.' },
  { id: 'Dm', name: 'Dm', level: 2, frets: [-1, -1, 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1],
    tips: 'Fyra strängar. Pekfingret på hög e ska trycka ner strängen helt – det surrar lätt. Håll handleden fri från halsen.' },
  { id: 'G', name: 'G', level: 3, frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3],
    tips: 'Långfingret på låga E, pekfingret på A, ringfingret på hög e. Vanligt fel: A-strängsfingret dämpar D-strängen. Alternativ: 320033 med ringfinger och lillfinger, som gör bytet till C och D lättare.' },
  { id: 'C', name: 'C', level: 3, frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0],
    tips: 'Ett trappsteg av fingrar. Slå inte an låga E. Vanligaste felet är att pekfingret dämpar hög e eller att långfingret dämpar G-strängen – kröka fingrarna ordentligt.' },
  { id: 'G7', name: 'G7', level: 4, frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1],
    tips: 'Som ett spegelvänt G: pekfingret på hög e band 1. Leder naturligt vidare till C.' },
  { id: 'C7', name: 'C7', level: 4, frets: [-1, 3, 2, 3, 1, 0], fingers: [0, 3, 2, 4, 1, 0],
    tips: 'Ta ett C och lägg till lillfingret på G-strängen band 3. Håll hög e öppen.' },
  { id: 'B7', name: 'B7', level: 4, frets: [-1, 2, 1, 2, 0, 2], fingers: [0, 2, 1, 3, 0, 4],
    tips: 'Fyra fingrar. B-strängen ska vara öppen – vanligt att ringfingret råkar dämpa den. Viktigt ackord i E-moll och E-dur.' },
  { id: 'A7', name: 'A7', level: 4, frets: [-1, 0, 2, 0, 2, 0], fingers: [0, 0, 2, 0, 3, 0],
    tips: 'Som A men med öppen G-sträng. Låt G-strängen klinga fritt mellan fingrarna.' },
  { id: 'D7', name: 'D7', level: 4, frets: [-1, -1, 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3],
    tips: 'En "omvänd" D-triangel. Fyra strängar. Leder gärna till G.' },
  { id: 'E7', name: 'E7', level: 4, frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0],
    tips: 'Som E men utan ringfingret. Låt D-strängen klinga öppen.' },
  { id: 'Fmaj7', name: 'Fmaj7', level: 5, frets: [-1, -1, 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0],
    tips: 'Ett mjukt förstadium till F. Fyra strängar, hög e öppen. Ser ut som ett C flyttat en sträng uppåt.' },
  { id: 'F', name: 'F', level: 5, frets: [-1, -1, 3, 2, 1, 1], fingers: [0, 0, 3, 2, 1, 1], barre: { fret: 1, from: 4, to: 5, finger: 1 },
    tips: '"Liten F": pekfingret lägger en minibarré över B- och e-strängen. Rulla pekfingret lätt mot sidan och dra armbågen inåt. Steget innan full barré.' },
  { id: 'Fbarre', name: 'F', variant: 'barré', level: 5, frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 1, from: 0, to: 5, finger: 1 },
    tips: 'Full barré. Pekfingret raktvärs över alla strängar – använd benig sida av fingret, inte den mjuka mitten. Tummen bakom halsen, och låt armens tyngd göra jobbet i stället för att klämma.' },
  { id: 'Asus2', name: 'Asus2', level: 6, frets: [-1, 0, 2, 2, 0, 0], fingers: [0, 0, 1, 2, 0, 0],
    tips: 'A utan B-strängsfingret. Öppet och luftigt – fint att växla med A.' },
  { id: 'Asus4', name: 'Asus4', level: 6, frets: [-1, 0, 2, 2, 3, 0], fingers: [0, 0, 1, 2, 4, 0],
    tips: 'Lägg lillfingret på B-strängen band 3. Växla mellan A och Asus4 för en klassisk rockfigur.' },
  { id: 'Dsus2', name: 'Dsus2', level: 6, frets: [-1, -1, 0, 2, 3, 0], fingers: [0, 0, 0, 1, 3, 0],
    tips: 'D utan långfingret: hög e klingar öppen.' },
  { id: 'Dsus4', name: 'Dsus4', level: 6, frets: [-1, -1, 0, 2, 3, 3], fingers: [0, 0, 0, 1, 2, 4],
    tips: 'Lillfingret på hög e band 3. D → Dsus4 → D låter som tusen låtar.' },
  { id: 'E5', name: 'E5', level: 6, frets: [0, 2, 2, -1, -1, -1], fingers: [0, 1, 2, 0, 0, 0],
    tips: 'Power chord: bara tre strängar. Dämpa resten med handflatan eller med pekfingrets undersida.' },
  { id: 'A5', name: 'A5', level: 6, frets: [-1, 0, 2, 2, -1, -1], fingers: [0, 0, 1, 2, 0, 0],
    tips: 'Power chord på A-strängen. Slå bara an tre strängar.' },
  { id: 'G5', name: 'G5', level: 6, frets: [3, 5, 5, -1, -1, -1], fingers: [1, 3, 4, 0, 0, 0],
    tips: 'Flyttbar power chord. Samma form fungerar på alla band – band 5 ger A5, band 7 ger B5.' },
  { id: 'Bm', name: 'Bm', level: 6, frets: [-1, 2, 4, 4, 3, 2], fingers: [0, 1, 3, 4, 2, 1], barre: { fret: 2, from: 1, to: 5, finger: 1 },
    tips: 'Barré på band 2 från A-strängen. Börja med en förenklad variant (xx4432) om den känns för svår.' },
  { id: 'Em7', name: 'Em7', level: 6, frets: [0, 2, 2, 0, 3, 3], fingers: [0, 1, 2, 0, 3, 4],
    tips: 'Wonderwall-varianten: ring- och lillfinger ligger kvar på band 3 (B och hög e) genom hela låten – de är ditt "ankare". Låt G-strängen klinga öppen.' },
  { id: 'A7sus4', name: 'A7sus4', level: 6, frets: [-1, 0, 2, 0, 3, 3], fingers: [0, 0, 2, 0, 3, 4],
    tips: 'Som Em7-greppet men långfingret flyttat till D-strängen och låga E dämpad. Ring- och lillfinger står still på band 3.' },
  // Originalgrepp till kända låtar (Zombie, Wish You Were Here, A Horse with No Name).
  { id: 'Cmaj7', name: 'Cmaj7', level: 6, frets: [-1, 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0],
    tips: 'Som C men utan pekfingret – B-strängen klingar öppen. Mjukt och drömskt (Zombie).' },
  { id: 'G6', name: 'G6', level: 6, frets: [3, 2, 0, 0, 0, 0], fingers: [2, 1, 0, 0, 0, 0],
    tips: 'Bara två fingrar på de två basssträngarna, resten öppet. Används i Zombie.' },
  { id: 'D/F#', name: 'D/F#', level: 6, frets: [2, -1, 0, 2, 3, 2], fingers: [1, 0, 0, 2, 4, 3],
    tips: 'D-greppet med F# i basen (band 2 på låga E, med tummen eller pekfingret). A-strängen dämpas. Ger en gående baslinje, t.ex. C → D/F# → G.' },
  { id: 'Am/E', name: 'Am/E', level: 6, frets: [0, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0],
    tips: 'Vanligt Am men låt även låga E klinga – basen blir E. Används i Wish You Were Here.' },
  { id: 'D6add9/F#', name: 'D6add9/F#', level: 6, frets: [2, -1, 0, 2, 0, 0], fingers: [1, 0, 0, 2, 0, 0],
    tips: 'Originalgreppet i A Horse with No Name: band 2 på låga E och på G-strängen, A-strängen dämpad, resten öppet. Byt fram och tillbaka mot Em med två fingrar.' },
];

export const CHORD_ORDER = CHORDS.map((c) => c.id);
const byId = new Map(CHORDS.map((c) => [c.id, c]));
export function chordById(id) { return byId.get(id); }

/** Hitta diagram för ett ackordnamn (t.ex. "F" → liten F, inte barré). */
export function chordForName(name) {
  return CHORDS.find((c) => c.name === name && !c.variant) || CHORDS.find((c) => c.name === name) || null;
}

/** Ackordpar att öva One Minute Changes på, ungefär i JustinGuitars ordning. */
export const PAIRS = [
  ['A', 'D'], ['D', 'E'], ['A', 'E'],
  ['Am', 'Em'], ['E', 'Am'], ['Am', 'Dm'], ['Em', 'D'], ['A', 'Dm'], ['Em', 'Am'],
  ['G', 'C'], ['G', 'D'], ['C', 'Am'], ['G', 'Em'], ['C', 'D'], ['Em', 'C'],
  ['E7', 'A'], ['A7', 'D'], ['D7', 'G'], ['G7', 'C'], ['B7', 'Em'], ['C7', 'G'], ['B7', 'E'],
  ['Fmaj7', 'C'], ['Fmaj7', 'Am'], ['F', 'C'], ['F', 'G'], ['F', 'Dm'], ['Fbarre', 'C'],
  ['Asus2', 'A'], ['Asus4', 'A'], ['Dsus2', 'D'], ['Dsus4', 'D'], ['E5', 'A5'], ['G5', 'A5'],
  ['Bm', 'G'], ['Bm', 'D'], ['Bm', 'A'], ['Bm', 'Em'],
  ['Em7', 'G'], ['Dsus4', 'A7sus4'], ['A7sus4', 'Em7'],
];
export function pairKey(a, b) { return `${a}|${b}`; }
export function pairLabel(key) {
  return key.split('|').map((id) => displayName(id)).join(' ↔ ');
}
export function displayName(id) {
  const c = byId.get(id);
  if (!c) return id;
  return c.variant ? `${c.name} (${c.variant})` : c.name;
}

// ---------- Ackordteori ----------
const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };
const QUALITIES = {
  '': [0, 4, 7], m: [0, 3, 7], min: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], maj: [0, 4, 7],
  m7: [0, 3, 7, 10], m6: [0, 3, 7, 9], 6: [0, 4, 7, 9], sus2: [0, 2, 7], sus4: [0, 5, 7], sus: [0, 5, 7],
  5: [0, 7], dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8], '+': [0, 4, 8],
  9: [0, 4, 7, 10, 14], add9: [0, 4, 7, 14], '6add9': [0, 4, 7, 9, 14], m9: [0, 3, 7, 10, 14], '7sus4': [0, 5, 7, 10],
};
export const CHORD_RE = /^([A-H])([#b♯♭]?)(maj7|maj|m7b5|m7|m6|m9|min|m|dim7|dim|aug|\+|sus2|sus4|7sus4|sus|add9|6add9|7|9|6|5)?(?:\/([A-H])([#b♯♭]?))?$/;

function pcOf(letter, acc) {
  let pc = NOTE_PC[letter];
  if (acc === '#' || acc === '♯') pc += 1;
  if (acc === 'b' || acc === '♭') pc -= 1;
  return (pc + 12) % 12;
}

/** Tolka ackordnamn. Returnerar null om namnet inte känns igen. */
export function parseChordName(name) {
  if (!name) return null;
  const n = name === 'Fbarre' ? 'F' : name;
  const m = CHORD_RE.exec(n);
  if (!m) return null;
  const root = pcOf(m[1], m[2]);
  const quality = m[3] || '';
  const intervals = QUALITIES[quality];
  const bass = m[4] ? pcOf(m[4], m[5]) : root;
  return { root, quality, intervals, bass, minor: intervals.includes(3) && !intervals.includes(4) };
}

export function isValidChordName(name) { return !!parseChordName(name); }

/** Basnot (MIDI) i oktav runt E1–D#2 … låg men hörbar. */
export function bassMidi(pc, low = 36) { return low + ((pc - (low % 12) + 12) % 12); }

/** Mjuk ackordvoicing för pad/piano runt mitten av klaviaturen. */
export function padVoicing(name) {
  const c = parseChordName(name);
  if (!c) return [];
  const notes = c.intervals.map((iv) => {
    let m = 52 + ((c.root + iv - 52) % 12 + 12) % 12; // 52..63
    if (iv >= 12) m += 12;
    return m;
  });
  return [...new Set(notes)].sort((a, b) => a - b);
}

/** MIDI-toner för ett gitarrackord enligt greppet (låg → hög). */
export function chordMidiNotes(chord) {
  const out = [];
  chord.frets.forEach((f, i) => { if (f >= 0) out.push(TUNING[i] + f); });
  return out;
}

// ---------- SVG-diagram ----------
function esc(s) { return String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }

/**
 * Rita ett ackorddiagram som SVG-sträng.
 * @param {object} chord  ackord ur CHORDS
 * @param {{hand?: 'right'|'left', title?: boolean}} opts
 */
export function chordSVG(chord, { hand = 'right', title = false } = {}) {
  if (!chord) return '';
  const played = chord.frets.filter((f) => f > 0);
  const maxF = played.length ? Math.max(...played) : 0;
  const minF = played.length ? Math.min(...played) : 0;
  const base = maxF > 4 ? minF : 1;
  const nFrets = 4;
  const left = 22, top = title ? 46 : 30, sx = 16, fy = 24;
  const W = left * 2 + sx * 5, H = top + fy * nFrets + 14;
  const xOf = (i) => left + sx * (hand === 'left' ? 5 - i : i);
  const parts = [];
  parts.push(`<svg class="chord-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ackorddiagram ${esc(displayName(chord.id))}" xmlns="http://www.w3.org/2000/svg">`);
  if (title) parts.push(`<text x="${W / 2}" y="22" text-anchor="middle" class="cd-title">${esc(chord.name)}</text>`);
  // Band
  for (let f = 0; f <= nFrets; f++) {
    const y = top + f * fy;
    const nut = f === 0 && base === 1;
    parts.push(`<line x1="${left}" y1="${y}" x2="${left + sx * 5}" y2="${y}" class="${nut ? 'cd-nut' : 'cd-fret'}"/>`);
  }
  if (base > 1) parts.push(`<text x="${hand === 'left' ? left + sx * 5 + 6 : left - 6}" y="${top + fy * 0.5 + 4}" text-anchor="${hand === 'left' ? 'start' : 'end'}" class="cd-base">${base}</text>`);
  // Strängar
  for (let i = 0; i < 6; i++) {
    parts.push(`<line x1="${xOf(i)}" y1="${top}" x2="${xOf(i)}" y2="${top + fy * nFrets}" class="cd-string"/>`);
  }
  // Öppna och dämpade
  chord.frets.forEach((f, i) => {
    const x = xOf(i), y = top - 10;
    if (f === 0) parts.push(`<circle cx="${x}" cy="${y}" r="4.5" class="cd-open"/>`);
    if (f < 0) parts.push(`<path d="M${x - 4} ${y - 4} L${x + 4} ${y + 4} M${x + 4} ${y - 4} L${x - 4} ${y + 4}" class="cd-mute"/>`);
  });
  // Barré
  if (chord.barre) {
    const b = chord.barre;
    const y = top + (b.fret - base + 0.5) * fy;
    const x1 = Math.min(xOf(b.from), xOf(b.to)), x2 = Math.max(xOf(b.from), xOf(b.to));
    parts.push(`<rect x="${x1 - 7}" y="${y - 7}" width="${x2 - x1 + 14}" height="14" rx="7" class="cd-dot"/>`);
    parts.push(`<text x="${(x1 + x2) / 2}" y="${y + 4}" text-anchor="middle" class="cd-finger">${b.finger}</text>`);
  }
  // Fingrar
  chord.frets.forEach((f, i) => {
    if (f <= 0) return;
    if (chord.barre && f === chord.barre.fret && i >= chord.barre.from && i <= chord.barre.to) return;
    const x = xOf(i), y = top + (f - base + 0.5) * fy;
    parts.push(`<circle cx="${x}" cy="${y}" r="7.5" class="cd-dot"/>`);
    if (chord.fingers[i]) parts.push(`<text x="${x}" y="${y + 4}" text-anchor="middle" class="cd-finger">${chord.fingers[i]}</text>`);
  });
  // Strängnamn
  STRING_NAMES.forEach((s, i) => {
    parts.push(`<text x="${xOf(i)}" y="${top + fy * nFrets + 12}" text-anchor="middle" class="cd-sname">${s}</text>`);
  });
  parts.push('</svg>');
  return parts.join('');
}
