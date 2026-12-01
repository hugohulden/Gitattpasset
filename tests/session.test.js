import { test, assert, assertEq } from './harness.js';
import { defaultState } from '../js/storage.js';
import * as S from '../js/session.js';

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
  assert(S.planSeconds(S.buildPlan(s, { rng: seeded() })) === 1200);
  const q = S.buildPlan(s, { quick: true, rng: seeded() });
  assert(S.planSeconds(q) === 600, S.planSeconds(q));
  assert(!q.blocks.some((b) => b.type === 'perfect'));
});

test('Passet väljer tre olika par och halva tiden är musik/rytm', () => {
  const s = stateWith(['A', 'D', 'E', 'Am', 'Em', 'G', 'C']);
  const plan = S.buildPlan(s, { rng: seeded() });
  const omc = plan.blocks.find((b) => b.type === 'omc');
  assert(omc.pairs.length === 3 && new Set(omc.pairs).size === 3);
  const music = plan.blocks.find((b) => b.type === 'music');
  assert(music.dur >= 480);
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
