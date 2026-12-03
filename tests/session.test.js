import { test, assert, assertEq } from './harness.js';
import { defaultState } from '../js/storage.js';
import * as S from '../js/session.js';
import { progressionById } from '../js/progressions.js';

function seeded(seed = 7) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
function stateWith(known) { const s = defaultState(); S.placeAfterOnboarding(s, known); return s; }

test('Nybörjare utan ackord får nivå 1', () => {
  const s = stateWith([]);
  assertEq(S.activeChords(s), ['A', 'D', 'E']);
  assertEq(S.activePairs(s), ['A|D', 'D|E', 'A|E']);
});

test('Kan några ackord: nästa okända låses upp', () => {
  const s = stateWith(['A', 'D', 'E', 'G']);
  assertEq(S.activeChords(s), ['A', 'D', 'E', 'Am', 'G']);
  assert(S.newestChord(s) === 'Am');
});

test('Standardpass är 20 minuter och snabbpass 10', () => {
  const s = stateWith(['A', 'D', 'E']);
  assert(S.planSeconds(S.buildPlan(s)) === 1200, S.planSeconds(S.buildPlan(s)));
  const q = S.buildPlan(s, { quick: true });
  assert(S.planSeconds(q) === 600, S.planSeconds(q));
  assert(!q.blocks.some((b) => b.type === 'grips'));
});

test('Passet bygger på en låt: byten ur låten och låten sist', () => {
  const s = stateWith(['A', 'D', 'E', 'Am', 'Em', 'G', 'C']);
  const plan = S.buildPlan(s);
  const song = plan.songId;
  const ch = plan.blocks.find((b) => b.type === 'changes');
  const songPairs = S.songPairs(progressionById(song));
  assert(ch.pairs.every((k) => songPairs.includes(k) || songPairs.includes(k.split('|').reverse().join('|'))), JSON.stringify(ch.pairs));
  assertEq(plan.blocks.map((b) => b.type).slice(-3), ['strum', 'slow', 'song']);
  assert(plan.blocks.at(-1).dur >= 480);
});

test('Grepp du redan kan övas inte i greppsteget', () => {
  const s = stateWith(['A', 'D', 'E']);
  const plan = S.buildPlan(s);
  const grips = plan.blocks.find((b) => b.type === 'grips');
  assert(!grips || grips.chords.every((id) => !['A', 'D', 'E'].includes(id)), JSON.stringify(grips));
  const knownAll = ['A', 'D', 'E', 'G', 'C', 'Em', 'Am', 'Dm', 'F', 'Dsus4', 'Em7', 'A7sus4', 'Bm', 'A7', 'D7', 'E7'];
  const all = stateWith(knownAll);
  const g2 = S.buildPlan(all).blocks.find((b) => b.type === 'grips');
  assert(!g2 || g2.chords.every((id) => !knownAll.includes(id)), JSON.stringify(g2));
});

test('Veckans låt: helst ett nytt grepp, inte under din nivå', () => {
  const s = stateWith(['A', 'D', 'E']);
  assert(S.newChordsIn(s, S.pickFocusSong(s)).length === 1, S.pickFocusSong(s).id);
  const adv = stateWith(['A', 'D', 'E', 'G', 'C', 'Em', 'Am', 'Dm', 'F']);
  assert(S.pickFocusSong(adv).id !== 'l-three-little-birds');
});

test('Låttempo höjs vid rent varv och låten blir klar efter två dagar i originaltempo', () => {
  const s = stateWith(['A', 'D', 'E', 'Em']);
  const p = progressionById('l-horse');
  const start = S.songTempo(s, p);
  assert(start < p.bpm);
  assert(S.recordSongRound(s, p, start, 'clean') === start + 5);
  assert(S.recordSongRound(s, p, start + 5, 'no') === start);
  S.recordSongRound(s, p, p.bpm, 'clean');
  assert(!S.songCompleted(s, p.id));
  s.songProgress[p.id].reachedDays.push('2000-01-01'); s.songProgress[p.id].reached = 2;
  assert(S.songCompleted(s, p.id));
  S.setFocusSong(s, p.id);
  assert(S.pickFocusSong(s).id !== p.id);
});

test('Låtstegen går från lätt till svårt', () => {
  const l = S.songLadder();
  for (let i = 1; i < l.length; i++) assert(S.songDifficulty(l[i - 1]) <= S.songDifficulty(l[i]));
});

test('Svaga par väljs oftare än starka', () => {
  const s = stateWith(['A', 'D', 'E']);
  for (let i = 0; i < 3; i++) { S.recordOmc(s, 'A|D', 55); S.recordOmc(s, 'D|E', 10); S.recordOmc(s, 'A|E', 45); }
  const rng = seeded(3);
  const counts = { 'A|D': 0, 'D|E': 0, 'A|E': 0 };
  for (let i = 0; i < 2000; i++) counts[S.pickPairs(s, 1, rng)[0]]++;
  assert(counts['D|E'] > counts['A|E'] && counts['A|E'] > counts['A|D'], JSON.stringify(counts));
});

test('Par i underhåll (3 pass ≥ 60) visas sällan', () => {
  const s = stateWith(['A', 'D', 'E']);
  for (let i = 0; i < 3; i++) { S.recordOmc(s, 'A|D', 62); S.recordOmc(s, 'D|E', 30); S.recordOmc(s, 'A|E', 30); }
  assert(S.isMaintenance(s, 'A|D'));
  assert(!S.isMaintenance(s, 'D|E'));
  const rng = seeded(5);
  let n = 0;
  for (let i = 0; i < 1000; i++) if (S.pickPairs(s, 1, rng)[0] === 'A|D') n++;
  assert(n < 100, `A|D valdes ${n} gånger`);
});

test('Nytt ackord låses upp när alla par på nivån når 30', () => {
  const s = stateWith([]);
  assert(S.checkUnlock(s) === null);
  S.recordOmc(s, 'A|D', 31); S.recordOmc(s, 'D|E', 30);
  assert(S.checkUnlock(s) === null, 'A|E saknas');
  S.recordOmc(s, 'A|E', 29);
  assert(S.checkUnlock(s) === null);
  S.recordOmc(s, 'A|E', 33);
  assert(S.checkUnlock(s) === 'Am');
  S.unlockChord(s, 'Am');
  assert(S.newestChord(s) === 'Am');
  assert(S.activePairs(s).includes('E|Am'));
});

test('Rytmtempo anpassas efter resultat och känsla', () => {
  const s = stateWith(['A', 'D', 'E']);
  S.recordRhythm(s, 'fyra-ned', 60, 'clean');
  assert(S.rhythmTempo(s, 'fyra-ned') === 65);
  S.recordRhythm(s, 'fyra-ned', 65, 'no');
  assert(S.rhythmTempo(s, 'fyra-ned') === 60);
  S.applyFeeling(s, 'svårt');
  assert(S.rhythmTempo(s, 'fyra-ned') === 56);
  assert(s.rhythm['fyra-ned'].best === 60);
});

test('Musikval använder bara ackord man har', () => {
  const s = stateWith(['A', 'D', 'E']);
  const m = S.pickMusic(s, seeded());
  assert(m.kind === 'progression' && ['a-d-e', 'blues-a'].includes(m.id), JSON.stringify(m));
  const s2 = defaultState(); s2.chords.unlocked = ['Em', 'Am'];
  assert(S.pickMusic(s2, seeded()).kind === 'changes');
});

test('Blockmotorn: paus, +30 s och hoppa över', () => {
  let t = 0;
  const clock = new S.SessionClock(() => t);
  clock.start();
  const r = new S.BlockRunner([{ type: 'tune', dur: 90 }, { type: 'perfect', dur: 150 }], clock);
  t = 30000; assert(Math.round(r.remaining()) === 60);
  clock.pause(); t = 100000; assert(Math.round(r.remaining()) === 60, 'pausen räknades');
  clock.resume(); r.addTime(30); t = 110000;
  assert(Math.round(r.remaining()) === 80);
  r.next();
  assert(r.block.type === 'perfect' && Math.round(r.blocks[0].elapsed) === 40);
  r.skip();
  assert(r.done && r.blocks[1].skipped);
});

test('Kända låtar låses upp i takt med ackorden', async () => {
  const { SONGS } = await import('../js/progressions.js');
  const s = stateWith([]);
  const ready = () => SONGS.filter((p) => !S.missingChords(s, p).length).map((p) => p.id);
  assert(ready().includes('l-three-little-birds') && ready().includes('l-wild-thing'), JSON.stringify(ready()));
  assert(!ready().includes('l-heavens-door'));
  for (const id of ['Am', 'Em', 'Dm', 'G']) S.unlockChord(s, id);
  assertEq(S.missingChords(s, SONGS.find((p) => p.id === 'l-heavens-door')), ['C']);
  S.unlockChord(s, 'C');
  assert(S.songsUnlockedBy(s, 'C').some((p) => p.id === 'l-heavens-door'));
});
