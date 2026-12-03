// Dagens pass: val av övningar, progression och blockmotor.
import { CHORD_ORDER, PAIRS, pairKey, chordById, chordForName } from './chords.js';
import { PROGRESSIONS, SONGS, progressionChords, parsedProgression, STRUM_PATTERNS, patternById, progressionById } from './progressions.js';
import { dateKey } from './storage.js';

export const BLOCK_INFO = {
  grips: { title: 'Nya grepp', icon: '✋', desc: 'Sätt varje nytt grepp långsamt och rätt, slå an, lyssna, släpp helt. Upprepa.' },
  changes: { title: 'Byten', icon: '⏱️', desc: 'Byt fram och tillbaka mellan två ackord ur låten så många gånger du hinner på 60 sekunder.' },
  strum: { title: 'Rytm på ett ackord', icon: '🥁', desc: 'Lär handen låtens slagmönster på ett enda ackord, så att du kan tänka på rytmen.' },
  slow: { title: 'Rytm + byten, långsamt', icon: '🐢', desc: 'Hela ackordföljden med slagmönstret, i lugnt tempo.' },
  song: { title: 'Låten', icon: '🎶', desc: 'Spela hela låten. Tempot höjs när det sitter.' },
  tune: { title: 'Stäm', icon: '🎚️', desc: 'Stäm gitarren med mikrofonen eller referenstoner.' },
  perfect: { title: 'Chord Perfect', icon: '✋', desc: 'Sätt ackordet långsamt och rätt, slå an, lyssna, släpp helt. Upprepa.' },
  omc: { title: 'One Minute Changes', icon: '⏱️', desc: 'Byt mellan två ackord så många gånger du kan på 60 sekunder.' },
  rhythm: { title: 'Rytm', icon: '🥁', desc: 'Dagens slagmönster mot metronom eller trummor. Rent före snabbt.' },
  music: { title: 'Spela musik', icon: '🎶', desc: 'Spela en ackordföljd med komp – det här är det roliga!' },
};

// ---------------- Ackord och par ----------------
export function activeChords(state) {
  const set = new Set([...state.chords.known, ...state.chords.unlocked]);
  return CHORD_ORDER.filter((id) => set.has(id));
}

export function nextLockedChord(state) {
  const act = new Set(activeChords(state));
  return CHORD_ORDER.find((id) => !act.has(id)) || null;
}

/** Nyaste ackordet: senast upplåst, annars det med högst nivå bland de kända. */
export function newestChord(state) {
  const ua = state.chords.unlockedAt || {};
  const unl = Object.keys(ua).filter((id) => activeChords(state).includes(id));
  if (unl.length) return unl.sort((a, b) => ua[b] - ua[a])[0];
  const act = activeChords(state);
  return act[act.length - 1] || null;
}

export function currentLevel(state) {
  const n = newestChord(state);
  return n ? chordById(n).level : 1;
}

/** Kuraterade par där båda ackorden är aktiva, kompletterat med egna kombinationer vid behov. */
export function activePairs(state, { min = 3 } = {}) {
  const act = activeChords(state);
  const set = new Set(act);
  const pairs = PAIRS.filter(([a, b]) => set.has(a) && set.has(b)).map(([a, b]) => pairKey(a, b));
  if (pairs.length < min) {
    const has = (a, b) => pairs.includes(pairKey(a, b)) || pairs.includes(pairKey(b, a));
    for (let i = 0; i < act.length; i++) {
      for (let j = i + 1; j < act.length; j++) if (!has(act[i], act[j])) pairs.push(pairKey(act[i], act[j]));
    }
  }
  return pairs;
}

export function pairResults(state, key) { return state.omc[key] || []; }

export function pairScore(state, key) {
  const r = pairResults(state, key);
  if (!r.length) return null;
  const last3 = r.slice(-3);
  return {
    avg: last3.reduce((s, x) => s + x.n, 0) / last3.length,
    best: Math.max(...r.map((x) => x.n)),
    recentBest: Math.max(...last3.map((x) => x.n)),
    last: r[r.length - 1].n,
    count: r.length,
  };
}

export function isMaintenance(state, key) {
  const r = pairResults(state, key).slice(-3);
  return r.length === 3 && r.every((x) => x.n >= state.settings.omcTarget);
}

/** Paren som måste nå upplåsningsgränsen innan nästa ackord låses upp. */
export function gatePairs(state) {
  const pairs = activePairs(state, { min: 1 });
  const newest = newestChord(state);
  if (!newest) return pairs;
  const lvl = chordById(newest).level;
  const gate = pairs.filter((k) => k.split('|').some((id) => chordById(id)?.level === lvl));
  return gate.length ? gate : pairs;
}

/** Returnerar nästa ackord om alla par på nuvarande nivå når gränsen, annars null. */
export function checkUnlock(state) {
  const next = nextLockedChord(state);
  if (!next) return null;
  const gate = gatePairs(state);
  if (!gate.length) return null;
  const ok = gate.every((k) => { const s = pairScore(state, k); return s && s.recentBest >= state.settings.omcUnlock; });
  return ok ? next : null;
}

export function unlockChord(state, id) {
  if (!state.chords.unlocked.includes(id) && !state.chords.known.includes(id)) state.chords.unlocked.push(id);
  const ua = state.chords.unlockedAt || {};
  // Strikt växande tidsstämplar så att "nyaste ackordet" alltid är entydigt.
  const t = Math.max(Date.now(), ...Object.values(ua).map((x) => x + 1));
  state.chords.unlockedAt = { ...ua, [id]: t };
}

/** Placera användaren efter onboarding: lås upp kända ackord + nästa okända ackord. */
export function placeAfterOnboarding(state, knownIds) {
  state.chords.known = CHORD_ORDER.filter((id) => knownIds.includes(id));
  state.chords.unlocked = [];
  state.chords.unlockedAt = {};
  // Minst nivå 1 att öva på, plus nästa ackord man inte kan (det är "dagens nya").
  const base = state.chords.known.length >= 2 ? [] : ['A', 'D', 'E'].filter((id) => !state.chords.known.includes(id));
  base.forEach((id) => unlockChord(state, id));
  const next = nextLockedChord(state);
  if (next && state.chords.known.length >= 2) unlockChord(state, next);
}

// ---------------- Slumpval ----------------
export function weightedPick(items, weights, n, rng = Math.random) {
  const pool = items.map((it, i) => ({ it, w: Math.max(0, weights[i]) }));
  const out = [];
  while (out.length < n && pool.some((p) => p.w > 0)) {
    const total = pool.reduce((s, p) => s + p.w, 0);
    let r = rng() * total;
    const idx = pool.findIndex((p) => (r -= p.w) < 0);
    const k = idx === -1 ? pool.length - 1 : idx;
    out.push(pool[k].it);
    pool.splice(k, 1);
  }
  return out;
}

function lastSession(state) { return state.sessions[state.sessions.length - 1] || null; }

/** Vikt för ett par: svaga par oftast, nya par ofta, underhållspar sällan. */
export function pairWeight(state, key) {
  const target = state.settings.omcTarget;
  const s = pairScore(state, key);
  const newest = newestChord(state);
  const feeling = state.adapt?.feeling || 'lagom';
  let w;
  if (isMaintenance(state, key)) w = 0.15;
  else if (!s) w = feeling === 'svårt' ? 1.5 : 3;
  else w = 1 + Math.max(0, target - s.avg) / 12;
  if (newest && key.split('|').includes(newest)) w *= feeling === 'svårt' ? 1 : feeling === 'lätt' ? 1.8 : 1.4;
  const last = lastSession(state);
  if (last?.omc?.some((o) => o.pair === key)) w *= 0.6; // variera mellan dagarna
  return w;
}

export function pickPairs(state, n = 3, rng = Math.random) {
  const pairs = activePairs(state);
  return weightedPick(pairs, pairs.map((k) => pairWeight(state, k)), n, rng);
}

/** Chord Perfect: nyaste ackordet + det svagaste ackordet (lägst snitt i sina par). */
export function pickPerfectChords(state) {
  const act = activeChords(state);
  if (!act.length) return ['A'];
  const newest = newestChord(state);
  const scoreOf = (id) => {
    const ps = activePairs(state).filter((k) => k.split('|').includes(id)).map((k) => pairScore(state, k));
    const vals = ps.map((s) => (s ? s.avg : 0));
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  };
  const weakest = act.filter((id) => id !== newest).sort((a, b) => scoreOf(a) - scoreOf(b))[0];
  return [newest, weakest].filter(Boolean).slice(0, 2);
}

export function availablePatterns(state) {
  const lvl = currentLevel(state);
  const maxPatternLevel = lvl <= 1 ? 1 : lvl <= 3 ? 2 : 3;
  return STRUM_PATTERNS.filter((p) => p.level <= maxPatternLevel);
}

export function pickPattern(state, rng = Math.random) {
  const pats = availablePatterns(state);
  const last = lastSession(state)?.rhythm?.pattern;
  const weights = pats.map((p) => {
    const r = state.rhythm[p.id];
    let w = r ? 1 + Math.max(0, 100 - (r.best || 0)) / 40 : 2; // långsammare mönster behöver mer tid
    if (p.id === last) w *= 0.3;
    return w;
  });
  return weightedPick(pats, weights, 1, rng)[0] || STRUM_PATTERNS[0];
}

export function tempoBias(state) {
  const f = state.adapt?.feeling;
  return f === 'lätt' ? 4 : f === 'svårt' ? -4 : 0;
}

export function rhythmTempo(state, patternId) {
  const p = patternById(patternId);
  const r = state.rhythm[patternId];
  const base = r?.bpm ?? p.start;
  return Math.max(40, Math.min(180, base + tempoBias(state)));
}

/** Uppdatera tempot för ett mönster: rent → +5, nästan → oförändrat, inte än → −5. */
export function recordRhythm(state, patternId, bpm, result) {
  const r = state.rhythm[patternId] || (state.rhythm[patternId] = { bpm, best: 0, history: [] });
  r.history.push({ d: dateKey(), t: Date.now(), bpm, result });
  if (result === 'clean') { r.best = Math.max(r.best || 0, bpm); r.bpm = Math.min(180, bpm + 5); }
  else if (result === 'almost') r.bpm = bpm;
  else r.bpm = Math.max(40, bpm - 5);
}

export function recordOmc(state, pair, n) {
  (state.omc[pair] || (state.omc[pair] = [])).push({ d: dateKey(), t: Date.now(), n: Math.max(0, Math.round(n)) });
}

/** Ackordnamn som saknas för att kunna spela en följd. */
export function missingChords(state, p) {
  const act = new Set(activeChords(state).map((id) => chordById(id).name));
  return progressionChords(p).filter((c) => !act.has(c));
}

/** Låtar som just blev spelbara när ett visst ackord låstes upp. */
export function songsUnlockedBy(state, chordId) {
  const name = chordById(chordId)?.name;
  return PROGRESSIONS.filter((p) => p.song && progressionChords(p).includes(name) && !missingChords(state, p).length);
}

export function playableProgressions(state) {
  const act = new Set(activeChords(state).map((id) => chordById(id).name));
  return PROGRESSIONS.filter((p) => progressionChords(p).every((c) => act.has(c)));
}

/** Musik: en följd med bara kända ackord, helst något som inte spelats nyligen. Annars byten-spår. */
export function pickMusic(state, rng = Math.random) {
  const list = playableProgressions(state);
  const feeling = state.adapt?.feeling || 'lagom';
  const factor = feeling === 'svårt' ? 0.88 : feeling === 'lätt' ? 1.05 : 1;
  if (!list.length) {
    const pair = pickPairs(state, 1, rng)[0] || 'A|D';
    return { kind: 'changes', pair, bpm: Math.round(70 * factor), style: 'rock' };
  }
  const played = state.progressionsPlayed || {};
  const newest = newestChord(state);
  const weights = list.map((p) => {
    const ago = played[p.id] ? (Date.now() - played[p.id]) / 86400000 : 30;
    let w = 1 + Math.min(ago, 14);
    if (newest && progressionChords(p).includes(chordById(newest).name)) w *= feeling === 'svårt' ? 0.7 : 1.6;
    if (p.song) w *= 1.5; // kända låtar håller motivationen uppe
    return w;
  });
  const p = weightedPick(list, weights, 1, rng)[0];
  return { kind: 'progression', id: p.id, bpm: Math.round(p.bpm * factor), style: p.style || state.settings.bandStyle || 'rock' };
}

/** Bygg dagens pass (äldre, block-baserat – används inte längre av passvyn). */
export function buildBlockPlan(state, { quick = false, rng = Math.random } = {}) {
  const set = state.settings;
  const d = quick ? set.quickBlocks : set.blocks;
  const blocks = [];
  if (d.tune > 0) blocks.push({ type: 'tune', dur: d.tune });
  if (d.perfect > 0) blocks.push({ type: 'perfect', dur: d.perfect, chords: pickPerfectChords(state) });
  if (d.omc > 0) {
    const n = quick ? set.omcPairsQuick : set.omcPairsFull;
    blocks.push({ type: 'omc', dur: d.omc, pairs: pickPairs(state, n, rng), auto: false });
  }
  if (d.rhythm > 0) {
    const p = pickPattern(state, rng);
    blocks.push({ type: 'rhythm', dur: d.rhythm, pattern: p.id, bpm: rhythmTempo(state, p.id) });
  }
  if (d.music > 0) blocks.push({ type: 'music', dur: d.music, music: pickMusic(state, rng) });
  return { quick, created: Date.now(), blocks };
}

// ---------------- Låtbaserade pass ----------------
const chordId = (name) => chordForName(name)?.id || null;

/** Ackord-id:n som en låt använder (i ordning). */
export function songChordIds(p) {
  return progressionChords(p).map(chordId).filter(Boolean);
}

/** Ett grepp räknas som säkert om du kunde det från början eller har bytt till/från det med minst omcUnlock byten/min. */
export function chordSecure(state, id) {
  if (state.chords.known.includes(id)) return true;
  return Object.keys(state.omc).some((k) => k.split('|').includes(id) && (pairScore(state, k)?.recentBest || 0) >= state.settings.omcUnlock);
}

/** Byten i låten (följd ordning, inklusive tillbaka till början), som par-nycklar utan dubbletter. */
export function songPairs(p) {
  const ev = parsedProgression(p).events.filter((e) => e.chord);
  const out = [];
  const seen = new Set();
  for (let i = 0; i < ev.length; i++) {
    const a = chordId(ev[i].chord); const b = chordId(ev[(i + 1) % ev.length].chord);
    if (!a || !b || a === b) continue;
    const sorted = [a, b].sort((x, y) => CHORD_ORDER.indexOf(x) - CHORD_ORDER.indexOf(y));
    const key = pairKey(sorted[0], sorted[1]);
    const alt = pairKey(sorted[1], sorted[0]);
    if (seen.has(key) || seen.has(alt)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

/** Hitta befintlig nyckel för ett par (A|D eller D|A) så att historiken följer med. */
function canonicalPair(state, key) {
  const [a, b] = key.split('|');
  const alt = pairKey(b, a);
  if (state.omc[key]) return key;
  if (state.omc[alt]) return alt;
  const cur = PAIRS.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
  return cur ? pairKey(cur[0], cur[1]) : key;
}

/** Hur många slag varje ackord hålls i låten, i text. */
export function beatsDescription(p) {
  const ev = parsedProgression(p).events.filter((e) => e.chord);
  const counts = {};
  ev.forEach((e) => { counts[e.beats] = (counts[e.beats] || 0) + 1; });
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k]) => +k);
  const slag = (n) => `${n} slag`;
  if (sorted.length === 1) return `${slag(sorted[0])} per ackord`;
  return `oftast ${slag(sorted[0])} per ackord, ibland ${sorted.slice(1).map(slag).join(' eller ')}`;
}

/** Svårighet för en låt: svåraste greppet, antal ackord, mönster, tempo och hur tätt bytena kommer. */
export function songDifficulty(p) {
  const ids = songChordIds(p);
  const maxLvl = Math.max(1, ...ids.map((id) => chordById(id)?.level || 1));
  const pat = p.strum ? patternById(p.strum) : null;
  const ev = parsedProgression(p).events.filter((e) => e.chord);
  const minBeats = Math.min(...ev.map((e) => e.beats));
  const beatsPerBar = parsedProgression(p).beatsPerBar || 4;
  const fast = minBeats < beatsPerBar ? 3 : 0;
  return maxLvl * 10 + ids.length * 2 + (pat?.level || 1) * 3 + (p.bpm > 110 ? 2 : 0) + fast;
}

/** Låtstegen: alla kända låtar från lätt till svår. */
export function songLadder() {
  return [...SONGS].sort((a, b) => songDifficulty(a) - songDifficulty(b) || a.title.localeCompare(b.title, 'sv'));
}

export function songProgress(state, id) { return state.songProgress?.[id] || null; }
export function songCompleted(state, id) { return (songProgress(state, id)?.reached || 0) >= 2; }

/** Ackord i låten som du inte kan säkert än. */
export function newChordsIn(state, p) { return songChordIds(p).filter((id) => !chordSecure(state, id)); }

/** Välj veckans låt: helst en med ett nytt grepp, annars noll eller två, och så låg svårighet som möjligt. */
export function pickFocusSong(state) {
  const cur = state.focus?.songId && progressionById(state.focus.songId);
  if (cur && !songCompleted(state, cur.id)) return cur;
  const ladder = songLadder().filter((p) => !songCompleted(state, p.id));
  if (!ladder.length) return songLadder()[songLadder().length - 1];
  // Din nivå: svåraste greppet du redan kan. Låtar som bara använder lättare grepp är under din nivå.
  const secureLvl = Math.max(0, ...activeChords(state).filter((id) => chordSecure(state, id)).map((id) => chordById(id).level));
  const score = (p) => {
    const n = newChordsIn(state, p).length;
    const penalty = n === 1 ? 0 : n === 0 ? 15 : n === 2 ? 8 : 40 + n * 10;
    const maxLvl = Math.max(1, ...songChordIds(p).map((id) => chordById(id)?.level || 1));
    const below = n === 0 ? Math.max(0, secureLvl - maxLvl) * 15 : 0;
    return songDifficulty(p) + penalty + below;
  };
  return ladder.reduce((best, p) => (score(p) < score(best) ? p : best), ladder[0]);
}

/** Tempot man övar låten i just nu: sparat tempo, annars ca 75 % av originalet (avrundat till 5). */
export function songTempo(state, p) {
  const pr = songProgress(state, p.id);
  if (pr?.bpm) return pr.bpm;
  const meterBase = (parsedProgression(p).meter === '6/8') ? 70 : 50;
  const factor = newChordsIn(state, p).length ? 0.65 : 0.75; // nya grepp → lugnare start
  return Math.max(meterBase, Math.min(p.bpm, Math.round((p.bpm * factor) / 5) * 5));
}

/** Efter ett varv: rent → +5 (upp till originaltempot), nästan → samma, inte än → −5. Returnerar nytt tempo. */
export function recordSongRound(state, p, bpm, result) {
  state.songProgress = state.songProgress || {};
  const pr = state.songProgress[p.id] || (state.songProgress[p.id] = { bpm, best: 0, reached: 0, reachedDays: [], history: [] });
  pr.history.push({ d: dateKey(), t: Date.now(), bpm, result });
  if (result === 'clean') {
    pr.best = Math.max(pr.best || 0, bpm);
    if (bpm >= p.bpm && !pr.reachedDays.includes(dateKey())) { pr.reachedDays.push(dateKey()); pr.reached = pr.reachedDays.length; }
    pr.bpm = Math.min(p.bpm, bpm + 5);
  } else if (result === 'almost') pr.bpm = bpm;
  else pr.bpm = Math.max(40, bpm - 5);
  return pr.bpm;
}

/** Sätt veckans låt (och lås upp dess ackord så att de finns bland dina ackord). */
export function setFocusSong(state, id, { manual = false } = {}) {
  state.focus = { songId: id, since: dateKey(), manual };
  const p = progressionById(id);
  if (p) songChordIds(p).forEach((cid) => { if (!activeChords(state).includes(cid)) unlockChord(state, cid); });
}

/** Rytmtempo för ett ackord: låtens övningstempo. Långsamt varv: 15 BPM lägre. */
export function slowTempo(state, p) { return Math.max(40, songTempo(state, p) - 15); }

/**
 * Bygg dagens pass runt veckans låt. 20 min (snabbpass 10 min).
 * Stegen: nya grepp (bara de du inte kan) → byten ur låten → rytm på ett ackord → långsamt hela följden → låten.
 */
export function buildPlan(state, { quick = false, songId = null } = {}) {
  const total = quick ? 600 : 1200;
  const song = (songId && progressionById(songId)) || pickFocusSong(state);
  const blocks = [];
  const fresh = newChordsIn(state, song);
  if (fresh.length && !quick) blocks.push({ type: 'grips', dur: Math.min(180, 60 * fresh.length), chords: fresh.slice(0, 3) });
  // Byten: svagaste först, par i underhåll bara om inget annat finns.
  const pairs = songPairs(song).map((k) => canonicalPair(state, k));
  const avg = (k) => pairScore(state, k)?.avg ?? -1;
  const needed = pairs.filter((k) => !isMaintenance(state, k)).sort((a, b) => avg(a) - avg(b));
  const nPairs = quick ? 2 : 3;
  const chosen = (needed.length ? needed : pairs).slice(0, nPairs);
  if (chosen.length) blocks.push({ type: 'changes', dur: quick ? 180 : Math.max(160, chosen.length * 80), pairs: chosen, auto: false });
  const pattern = song.strum || null;
  const first = parsedProgression(song).events.find((e) => e.chord)?.chord;
  if (!quick) {
    blocks.push({ type: 'strum', dur: 90, chord: first, pattern, bpm: songTempo(state, song) });
    blocks.push({ type: 'slow', dur: 150, pattern, bpm: slowTempo(state, song) });
  }
  const used = blocks.reduce((s, b) => s + b.dur, 0);
  blocks.push({ type: 'song', dur: Math.max(300, total - used), pattern, bpm: songTempo(state, song) });
  return { quick, created: Date.now(), songId: song.id, blocks };
}

export function planSeconds(plan) { return plan.blocks.reduce((s, b) => s + b.dur, 0); }

/** Lätt/lagom/svårt påverkar morgondagens tempo och val. */
export function applyFeeling(state, feeling) {
  state.adapt = { ...(state.adapt || {}), feeling };
}

/** Senaste resultat för ett par före ett visst tillfälle (för jämförelse i sammanfattningen). */
export function previousOmc(state, key, beforeT) {
  const r = pairResults(state, key).filter((x) => x.t < beforeT);
  return r.length ? r[r.length - 1].n : null;
}

// ---------------- Blockmotor ----------------
/** Klocka som kan pausas. Alla tider i passet mäts med den. */
export class SessionClock {
  constructor(now = () => performance.now()) { this._now = now; this._acc = 0; this._since = null; }
  start() { if (this._since == null) this._since = this._now(); }
  pause() { if (this._since != null) { this._acc += this._now() - this._since; this._since = null; } }
  resume() { this.start(); }
  get paused() { return this._since == null; }
  now() { return this._acc + (this._since != null ? this._now() - this._since : 0); }
}

export class BlockRunner {
  constructor(blocks, clock) {
    this.blocks = blocks.map((b) => ({ ...b, elapsed: 0, skipped: false, extra: 0 }));
    this.clock = clock;
    this.index = 0;
    this.blockStart = clock.now();
  }
  get block() { return this.blocks[this.index] || null; }
  get done() { return this.index >= this.blocks.length; }
  elapsed() { return (this.clock.now() - this.blockStart) / 1000; }
  remaining() { const b = this.block; return b ? b.dur + b.extra - this.elapsed() : 0; }
  addTime(sec) { if (this.block) this.block.extra += sec; }
  next({ skipped = false } = {}) {
    const b = this.block;
    if (!b) return null;
    b.elapsed = this.elapsed();
    b.skipped = skipped;
    this.index++;
    this.blockStart = this.clock.now();
    return this.block;
  }
  skip() { return this.next({ skipped: true }); }
  totalPlanned() { return this.blocks.reduce((s, b) => s + b.dur + b.extra, 0); }
  totalElapsed() { return this.blocks.reduce((s, b, i) => s + (i < this.index ? b.elapsed : i === this.index ? this.elapsed() : 0), 0); }
}
