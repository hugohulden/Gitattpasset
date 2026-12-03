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

  // ---- Kända låtar: bara ackord, takt och tempo (inga texter). ----
  // Så nära originalinspelningen som möjligt: rätt antal slag per ackord, originaltempo (ungefärligt),
  // originaltonart via capo där låten spelas så, och låtens eget spelsätt (slagmönster eller plock).
  // "Originalgrepp"-versioner använder samma grepp som på skivan; de vanliga är förenklade.
  { id: 'l-three-little-birds', song: true, strum: 'reggae', title: 'Three Little Birds', artist: 'Bob Marley', group: 'Kända låtar', bpm: 74, style: 'reggae',
    sheet: 'takt: 4/4\n[Refräng] A . . . | A . . . | D . . . | A . . .\nA . . . | A . . . | D . . . | A . . .\n[Vers] A . . . | E . . . | A . . . | D . . .\nA . . . | E . . . | D . . . | A . . .' },
  { id: 'l-wild-thing', song: true, strum: 'atton', title: 'Wild Thing', artist: 'The Troggs', group: 'Kända låtar', bpm: 105, style: 'rock',
    sheet: 'takt: 4/4\nA . D . | E . D . | A . D . | E . D .' },
  { id: 'l-horse', song: true, strum: 'old-faithful', title: 'A Horse with No Name (enkel version)', artist: 'America', group: 'Kända låtar', bpm: 122, style: 'folk',
    sheet: 'takt: 4/4\nEm . . . | D . . . | Em . . . | D . . .' },
  { id: 'l-horse-orig', song: true, strum: 'old-faithful', title: 'A Horse with No Name (originalgrepp)', artist: 'America', group: 'Kända låtar', bpm: 122, style: 'folk',
    sheet: 'takt: 4/4\nEm . . . | D6add9/F# . . . | Em . . . | D6add9/F# . . .' },
  { id: 'l-heavens-door', song: true, strum: 'old-faithful', title: "Knockin' on Heaven's Door", artist: 'Bob Dylan', group: 'Kända låtar', bpm: 68, style: 'ballad',
    sheet: 'takt: 4/4\n[Vers] G . . . | D . . . | Am . . . | Am . . .\nG . . . | D . . . | C . . . | C . . .' },
  { id: 'l-stand-by-me', song: true, capo: 2, strum: 'pop', title: 'Stand by Me', artist: 'Ben E. King', group: 'Kända låtar', bpm: 118, style: 'rock',
    sheet: 'takt: 4/4\nG . . . | G . . . | Em . . . | Em . . .\nC . . . | D . . . | G . . . | G . . .' },
  { id: 'l-bad-moon', song: true, strum: 'fyra-ned', title: 'Bad Moon Rising', artist: 'Creedence Clearwater Revival', group: 'Kända låtar', bpm: 179, style: 'rock',
    sheet: 'takt: 4/4\n[Vers] D . . . | A . G . | D . . . | D . . .\n[Refräng] G . . . | G . . . | D . . . | D . . .\nA . . . | G . . . | D . . . | D . . .' },
  { id: 'l-brown-eyed', song: true, strum: 'old-faithful', title: 'Brown Eyed Girl', artist: 'Van Morrison', group: 'Kända låtar', bpm: 150, style: 'rock',
    sheet: 'takt: 4/4\n[Vers] G . . . | C . . . | G . . . | D . . .\n[Refräng] C . . . | D . . . | G . . . | Em . . .\nC . . . | D . . . | G . . . | D . . .' },
  { id: 'l-sweet-home', song: true, strum: 'atton', title: 'Sweet Home Alabama', artist: 'Lynyrd Skynyrd', group: 'Kända låtar', bpm: 98, style: 'rock',
    sheet: 'takt: 4/4\nD . . . | C . G . | D . . . | C . G .' },
  { id: 'l-twist-shout', song: true, strum: 'atton', title: 'Twist and Shout', artist: 'The Beatles', group: 'Kända låtar', bpm: 126, style: 'rock',
    sheet: 'takt: 4/4\nD . G . | A . . . | D . G . | A . . .' },
  { id: 'l-zombie', song: true, strum: 'old-faithful', title: 'Zombie (enkel version)', artist: 'The Cranberries', group: 'Kända låtar', bpm: 84, style: 'rock',
    sheet: 'takt: 4/4\nEm . . . | C . . . | G . . . | D . . .' },
  { id: 'l-zombie-orig', song: true, strum: 'old-faithful', title: 'Zombie (originalgrepp)', artist: 'The Cranberries', group: 'Kända låtar', bpm: 84, style: 'rock',
    sheet: 'takt: 4/4\nEm . . . | Cmaj7 . . . | G6 . . . | D/F# . . .' },
  { id: 'l-riptide', song: true, capo: 1, strum: 'old-faithful', title: 'Riptide', artist: 'Vance Joy', group: 'Kända låtar', bpm: 102, style: 'folk',
    sheet: 'takt: 4/4\nAm . . . | G . . . | C . . . | C . . .' },
  { id: 'l-wish-you', song: true, strum: 'folk', title: 'Wish You Were Here (vers, enkel)', artist: 'Pink Floyd', group: 'Kända låtar', bpm: 120, style: 'ballad',
    sheet: 'takt: 4/4\nC . . . | D . . . | Am . . . | G . . .\nD . . . | C . . . | Am . . . | G . . .' },
  { id: 'l-wish-you-orig', song: true, strum: 'folk', title: 'Wish You Were Here (vers, originalgrepp)', artist: 'Pink Floyd', group: 'Kända låtar', bpm: 120, style: 'ballad',
    sheet: 'takt: 4/4\nC . . . | D/F# . . . | Am/E . . . | G . . .\nD/F# . . . | C . . . | Am/E . . . | G . . .' },
  { id: 'l-jet-plane', song: true, strum: 'folk', title: 'Leaving on a Jet Plane', artist: 'John Denver', group: 'Kända låtar', bpm: 96, style: 'folk',
    sheet: 'takt: 4/4\n[Vers] G . . . | C . . . | G . . . | C . . .\nG . . . | C . . . | D . . . | D . . .\n[Refräng] G . . . | C . . . | G . . . | C . . .\nG . . . | Em . . . | D . . . | D . . .' },
  { id: 'l-hey-joe', song: true, strum: 'pop', title: 'Hey Joe', artist: 'Jimi Hendrix', group: 'Kända låtar', bpm: 82, style: 'rock',
    sheet: 'takt: 4/4\nC . G . | D . A . | E . . . | E . . .' },
  { id: 'l-hound-dog', song: true, capo: 3, strum: 'fyra-ned', title: 'Hound Dog (12-takters blues)', artist: 'Elvis Presley', group: 'Kända låtar', bpm: 176, style: 'shuffle',
    sheet: 'takt: 4/4\nA7 . . . | A7 . . . | A7 . . . | A7 . . .\nD7 . . . | D7 . . . | A7 . . . | A7 . . .\nE7 . . . | D7 . . . | A7 . . . | A7 . . .' },
  { id: 'l-let-it-be', song: true, strum: 'pop', title: 'Let It Be', artist: 'The Beatles', group: 'Kända låtar', bpm: 72, style: 'ballad',
    sheet: 'takt: 4/4\n[Vers] C . G . | Am . F . | C . G . | F . C .\n[Refräng] Am . G . | F . C . | C . G . | F . C .' },
  { id: 'l-la-bamba', song: true, strum: 'old-faithful', title: 'La Bamba', artist: 'Ritchie Valens', group: 'Kända låtar', bpm: 144, style: 'rock',
    sheet: 'takt: 4/4\nC . F . | G . . . | C . F . | G . . .' },
  { id: 'l-wonderwall-easy', song: true, capo: 2, strum: 'wonderwall', title: 'Wonderwall (enkel version)', artist: 'Oasis', group: 'Kända låtar', bpm: 87, style: 'akustisk',
    sheet: 'takt: 4/4\n[Vers] Em . G . | D . A . | Em . G . | D . A .' },
  { id: 'l-wonderwall', song: true, capo: 2, strum: 'wonderwall', title: 'Wonderwall (vers, originalgrepp)', artist: 'Oasis', group: 'Kända låtar', bpm: 87, style: 'akustisk',
    sheet: 'takt: 4/4\n[Vers] Em7 . G . | Dsus4 . A7sus4 . | Em7 . G . | Dsus4 . A7sus4 .' },
  { id: 'l-rising-sun', song: true, strum: 'plock-68', title: 'House of the Rising Sun', artist: 'Trad. (känd med The Animals)', group: 'Kända låtar', bpm: 118, style: 'sexatton',
    sheet: 'takt: 6/8\n[Vers] Am C D F Am C E E\nAm C D F Am E Am E' },
  { id: 'l-free-fallin', song: true, capo: 3, strum: 'atton', title: "Free Fallin'", artist: 'Tom Petty', group: 'Kända låtar', bpm: 84, style: 'rock',
    sheet: 'takt: 4/4\nD . Dsus4 . | Dsus4 D Asus4 . | D . Dsus4 . | Dsus4 D Asus4 .' },
  { id: 'l-wonderful-tonight', song: true, strum: 'folk', title: 'Wonderful Tonight', artist: 'Eric Clapton', group: 'Kända låtar', bpm: 96, style: 'ballad',
    sheet: 'takt: 4/4\n[Vers] G . . . | D . . . | C . . . | D . . .\nG . . . | D . . . | C . . . | D . . .\n[Mitten] C . . . | D . . . | G . . . | Em . . .\nC . . . | D . . . | G . . . | G . . .' },
  { id: 'l-country-roads', song: true, capo: 2, strum: 'folk', title: 'Take Me Home, Country Roads', artist: 'John Denver', group: 'Kända låtar', bpm: 82, style: 'folk',
    sheet: 'takt: 4/4\n[Vers] G . . . | Em . . . | D . . . | C . . . | G . . . | G . . .\n[Refräng] G . . . | D . . . | Em . . . | C . . .\nG . . . | D . . . | C . . . | G . . .' },
  { id: 'l-have-you-ever', song: true, strum: 'atton', title: 'Have You Ever Seen the Rain', artist: 'Creedence Clearwater Revival', group: 'Kända låtar', bpm: 116, style: 'rock',
    sheet: 'takt: 4/4\n[Vers] C . . . | C . . . | G . . . | C . . .\n[Refräng] F . G . | C . Am . | F . G . | C . . .' },
  { id: 'l-someone-loved', song: true, capo: 1, strum: 'ett-tre', title: 'Someone You Loved', artist: 'Lewis Capaldi', group: 'Kända låtar', bpm: 110, style: 'ballad',
    sheet: 'takt: 4/4\nC . . . | G . . . | Am . . . | F . . .' },
  { id: 'l-save-tonight', song: true, strum: 'atton', title: 'Save Tonight', artist: 'Eagle-Eye Cherry', group: 'Kända låtar', bpm: 120, style: 'rock',
    sheet: 'takt: 4/4\nAm . F . | C . G . | Am . F . | C . G .' },
  { id: 'l-with-or-without', song: true, strum: 'atton', title: 'With or Without You', artist: 'U2', group: 'Kända låtar', bpm: 110, style: 'rock',
    sheet: 'takt: 4/4\nD . . . | A . . . | Bm . . . | G . . .' },
];

export const SONGS = PROGRESSIONS.filter((p) => p.song);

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
  // 6/8 (sub: 1): ett tecken per åttondel, räknas 1–6 med tyngd på 1 och 4.
  { id: 'sexatton-ned', name: 'Två nedslag (6/8)', meter: '6/8', sub: 1, pattern: 'D--D--', level: 1, start: 90 },
  { id: 'sexatton', name: '6/8-mönster', meter: '6/8', sub: 1, pattern: 'DDUDDU', level: 2, start: 90,
    tip: 'Räkna 1-2-3-4-5-6 och slå lite hårdare på 1 och 4. Spelar du fingerspel i stället: bas på 1, sedan strängarna uppåt och nedåt.' },
  // Sextondelar (sub: 4): fyra tecken per taktslag – 1 e o a.
  { id: 'wonderwall', name: 'Wonderwall (sextondelar)', meter: '4/4', sub: 4, pattern: 'D-D-DUDUD-D---DU', pushLen: 2, swing16: 0.12, level: 3, start: 70,
    tip: 'Ackordet byts varannat slag. De två sista slagen före varje byte (o a) tar du redan på nästa ackord – bytet kommer lite tidigt. Det är det som ger låten sitt driv.' },
  // Reggae: korta, dämpade slag på 2 och 4 ("skank"), som Bob Marley.
  { id: 'reggae', name: 'Reggae (slag på 2 och 4)', meter: '4/4', pattern: '--D---D-', staccato: true, level: 2, start: 70,
    tip: 'Slå bara på 2 och 4 och dämpa direkt med handflatan så att det blir ett kort "tjack". Bas och trummor tar ettan.' },
  // Plock (arpeggio): B = basen (ackordets grundton), 1–6 = sträng (1 = ljusa e-strängen). Ett tecken per åttondel.
  { id: 'plock-68', name: 'Plock 6/8 (som The Animals)', meter: '6/8', sub: 1, pick: true, pattern: 'B32123', level: 3, start: 90,
    tip: 'Plocka en sträng i taget: basen först, sedan G-, B- och e-strängen upp och ner igen. Ett plock per slag (1–6).' },
  { id: 'shuffle', name: 'Shuffle (svängt)', meter: '4/4', pattern: 'DUDUDUDU', swing: true, level: 3, start: 70 },
];
/**
 * Föregripna byten: vilka platser i mönstret som redan spelar nästa ackord.
 * changeBeats = taktslag (0 … beatsPerBar-1) där ackordet byts i takten. pushLen = antal platser före bytet.
 */
export function pushedSlots(pat, changeBeats, beatsPerBar) {
  const out = new Set();
  if (!pat?.pushLen || !changeBeats?.length) return out;
  const sub = pat.sub || 2;
  for (let i = 0; i < pat.pattern.length; i++) {
    const pos = i / sub;
    for (const c of changeBeats) {
      let d = c - pos; if (d <= 0) d += beatsPerBar;
      if (d <= pat.pushLen / sub + 1e-9) out.add(i);
    }
  }
  return out;
}

/** Taktslag i första takten där ackordet byts (för att visa föregripna byten). */
export function changeBeatsOf(p) {
  const sheet = parsedProgression(p);
  const bpb = sheet.beatsPerBar || 4;
  return [...new Set(sheet.events.filter((e) => e.chord && e.bar === 0).map((e) => e.beat % bpb))];
}

export function patternById(id) { return STRUM_PATTERNS.find((p) => p.id === id) || STRUM_PATTERNS[0]; }

/** Föreslaget mönster för en följd, anpassat till vad man klarar: för svåra mönster ersätts med fyra nedslag. */
export function suggestedPattern(p, maxLevel = 3) {
  const meter = parsedProgression(p).meter;
  const want = p.strum ? patternById(p.strum) : null;
  if (want && want.meter === meter && want.level <= maxLevel) return want.id;
  return STRUM_PATTERNS.find((x) => x.meter === meter && x.level === 1)?.id || (meter === '3/4' ? 'vals' : 'fyra-ned');
}
