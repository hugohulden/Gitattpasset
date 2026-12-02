// Syntetiserat komp: trummor, bas och pad/piano. Allt genereras med Web Audio – inga ljudfiler.
import { getContext, output, getNoiseBuffer, midiToFreq, playPluck } from './engine.js';
import { parseChordName, bassMidi, padVoicing, chordForName, chordMidiNotes } from '../chords.js';

// Stegen är sextondelar (4 per slag). Basnoter: R grundton, 3 ters, 5 kvint, 6 sext, b7 liten septima, 8 oktav.
export const STYLES = {
  rock: {
    name: 'Rock/pop', meter: '4/4',
    kick: [0, 8, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], open: [],
    bass: [{ s: 0, n: 'R', d: 3 }, { s: 6, n: 'R', d: 2 }, { s: 8, n: 'R', d: 3 }, { s: 12, n: '5', d: 2 }, { s: 14, n: 'R', d: 2 }],
    comp: [{ s: 0, d: 6, v: 0.9 }, { s: 6, d: 2, v: 0.6 }, { s: 8, d: 6, v: 0.8 }, { s: 14, d: 2, v: 0.6 }], tone: 'piano',
  },
  akustisk: {
    name: 'Akustisk pop (sextondelar)', meter: '4/4', sixteenths: true,
    kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], hat16: [1, 3, 5, 7, 9, 11, 13, 15], hatGain: 0.5, open: [],
    bass: [{ s: 0, n: 'R', d: 6 }, { s: 7, n: 'R', d: 3 }, { s: 10, n: 'R', d: 4 }, { s: 14, n: 'R', d: 2 }],
    comp: [], tone: 'piano',
  },
  ballad: {
    name: 'Ballad', meter: '4/4',
    kick: [0, 10], snare: [8], rim: true, hat: [0, 2, 4, 6, 8, 10, 12, 14], hatGain: 0.45, open: [],
    bass: [{ s: 0, n: 'R', d: 7 }, { s: 8, n: '5', d: 7 }],
    comp: [{ s: 0, d: 16, v: 0.8 }], tone: 'pad',
  },
  shuffle: {
    name: 'Shuffle/blues', meter: '4/4', swing: true,
    kick: [0, 8], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], open: [],
    bass: [{ s: 0, n: 'R', d: 2 }, { s: 2, n: '3', d: 2 }, { s: 4, n: '5', d: 2 }, { s: 6, n: '6', d: 2 },
      { s: 8, n: 'b7', d: 2 }, { s: 10, n: '6', d: 2 }, { s: 12, n: '5', d: 2 }, { s: 14, n: '3', d: 2 }],
    comp: [{ s: 4, d: 2, v: 0.6 }, { s: 12, d: 2, v: 0.6 }], tone: 'piano',
  },
  vals: {
    name: 'Vals 3/4', meter: '3/4',
    kick: [0], snare: [], hat: [4, 8], hatGain: 0.7, open: [], rim: false,
    bass: [{ s: 0, n: 'R', d: 4 }],
    comp: [{ s: 4, d: 3, v: 0.7 }, { s: 8, d: 3, v: 0.7 }], tone: 'piano',
  },
  sexatton: {
    name: '6/8 ballad', meter: '6/8',
    kick: [0, 16], snare: [12], hat: [0, 4, 8, 12, 16, 20], hatGain: 0.55, open: [],
    bass: [{ s: 0, n: 'R', d: 10 }, { s: 12, n: '5', d: 10 }],
    comp: [{ s: 0, d: 12, v: 0.7 }, { s: 12, d: 12, v: 0.6 }], tone: 'pad',
  },
  folk: {
    name: 'Folk/visa', meter: '4/4',
    kick: [0, 8], snare: [], hat: [], open: [4, 12], tamb: [2, 6, 10, 14],
    bass: [{ s: 0, n: 'R', d: 4 }, { s: 8, n: '5', d: 4 }],
    comp: [{ s: 4, d: 3, v: 0.7 }, { s: 12, d: 3, v: 0.7 }, { s: 0, d: 3, v: 0.4 }, { s: 8, d: 3, v: 0.4 }], tone: 'piano',
  },
};

export function stylesForMeter(meter) {
  return Object.entries(STYLES).filter(([, s]) => s.meter === meter).map(([id, s]) => ({ id, name: s.name }));
}

function intervalFor(code, chord) {
  switch (code) {
    case 'R': return 0;
    case '3': return chord.minor ? 3 : 4;
    case '5': return chord.intervals.includes(6) ? 6 : 7;
    case '6': return 9;
    case 'b7': return 10;
    case '8': return 12;
    default: return 0;
  }
}

export class Band {
  constructor() {
    this.styleId = 'rock';
    this.mute = { drums: false, bass: false, chords: false };
    this.levels = { drums: 0.9, bass: 0.8, chords: 0.45 };
    this._bus = null;
  }
  get style() { return STYLES[this.styleId] || STYLES.rock; }
  setStyle(id) { if (STYLES[id]) this.styleId = id; }

  bus() {
    const ctx = getContext();
    if (!this._bus || this._bus.context !== ctx) {
      this._bus = ctx.createGain(); this._bus.gain.value = 0.9; this._bus.connect(output());
    }
    return this._bus;
  }

  /** Swingförskjutning för andra åttondelen i varje slag. */
  stepTime(info, time) {
    if (this.style.swing && info.stepInBeat === 2) return time + info.stepDur * 4 * (2 / 3 - 1 / 2);
    return time;
  }

  /** Anropas av spelaren för varje sextondel. chordName = ackordet som gäller vid steget. */
  schedule(info, time, chordName, { noComp = false } = {}) {
    const st = this.style;
    const s = info.stepInBar;
    const t = this.stepTime(info, time);
    if (info.stepInBeat % 2 === 1) { // udda sextondelar: bara stilar med sextondels-hihat
      if (st.hat16?.includes(s) && !this.mute.drums) this.hat(t + info.stepDur * 0.08, (st.hatGain ?? 1) * 0.35);
      if (!st.sixteenths) return;
    }
    if (!this.mute.drums) {
      if (st.kick.includes(s)) this.kick(t);
      if (st.snare.includes(s)) st.rim ? this.rim(t) : this.snare(t);
      if (st.hat.includes(s)) this.hat(t, (st.hatGain ?? 1) * (s % 4 === 0 ? 0.9 : 0.6));
      if (st.open.includes(s)) this.hat(t, 0.8, true);
      if (st.tamb?.includes(s)) this.hat(t, 0.4);
    }
    const chord = parseChordName(chordName);
    if (!chord) return;
    if (!this.mute.bass) {
      for (const b of st.bass) {
        if (b.s !== s) continue;
        const pc = b.n === 'R' ? chord.bass : (chord.root + intervalFor(b.n, chord)) % 12;
        this.bassNote(t, bassMidi(pc), b.d * info.stepDur);
      }
    }
    if (!this.mute.chords && !noComp) {
      for (const c of st.comp) if (c.s === s) this.chordHit(t, chordName, c.d * info.stepDur, c.v, st.tone);
    }
  }

  // ---------- Instrument ----------
  kick(t) {
    const ctx = getContext();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(this.levels.drums, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(this.bus()); o.start(t); o.stop(t + 0.4);
  }
  snare(t) {
    const ctx = getContext();
    const n = ctx.createBufferSource(); n.buffer = getNoiseBuffer();
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(this.levels.drums * 0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    n.connect(f).connect(g).connect(this.bus()); n.start(t, Math.random() * 0.5); n.stop(t + 0.2);
    const o = ctx.createOscillator(); const og = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    og.gain.setValueAtTime(this.levels.drums * 0.45, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(og).connect(this.bus()); o.start(t); o.stop(t + 0.12);
  }
  rim(t) {
    const ctx = getContext();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'square'; o.frequency.value = 1700;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 4;
    g.gain.setValueAtTime(this.levels.drums * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(f).connect(g).connect(this.bus()); o.start(t); o.stop(t + 0.06);
  }
  hat(t, amp = 0.6, open = false) {
    const ctx = getContext();
    const n = ctx.createBufferSource(); n.buffer = getNoiseBuffer();
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const g = ctx.createGain(); const dur = open ? 0.25 : 0.05;
    g.gain.setValueAtTime(this.levels.drums * 0.35 * amp, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(f).connect(g).connect(this.bus()); n.start(t, Math.random() * 0.5); n.stop(t + dur + 0.02);
  }
  bassNote(t, midi, dur) {
    const ctx = getContext();
    const o = ctx.createOscillator(); const o2 = ctx.createOscillator();
    const f = ctx.createBiquadFilter(); const g = ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'sine';
    o.frequency.value = midiToFreq(midi); o2.frequency.value = midiToFreq(midi);
    f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(250, t + 0.25); f.Q.value = 2;
    const end = t + Math.max(0.12, dur * 0.92);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(this.levels.bass * 0.5, t + 0.01);
    g.gain.setValueAtTime(this.levels.bass * 0.4, end - 0.04); g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(f); o2.connect(f); f.connect(g).connect(this.bus());
    o.start(t); o2.start(t); o.stop(end + 0.02); o2.stop(end + 0.02);
  }
  chordHit(t, name, dur, vel, tone) {
    const ctx = getContext();
    const notes = padVoicing(name);
    const g = ctx.createGain(); const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = tone === 'pad' ? 1400 : 2600;
    f.connect(g).connect(this.bus());
    const amp = this.levels.chords * vel / Math.max(3, notes.length);
    const atk = tone === 'pad' ? 0.15 : 0.006;
    const end = t + Math.max(0.15, dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + atk);
    if (tone === 'pad') g.gain.setValueAtTime(amp, end - 0.15);
    else g.gain.exponentialRampToValueAtTime(amp * 0.35, Math.min(end, t + 0.6));
    g.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);
    for (const m of notes) {
      for (const [type, det] of tone === 'pad' ? [['triangle', -6], ['sawtooth', 6]] : [['triangle', 0], ['sine', 1200]]) {
        const o = ctx.createOscillator(); o.type = type;
        o.frequency.value = midiToFreq(m); o.detune.value = det;
        const og = ctx.createGain(); og.gain.value = type === 'sine' ? 0.25 : type === 'sawtooth' ? 0.35 : 1;
        o.connect(og).connect(f); o.start(t); o.stop(end + 0.1);
      }
    }
  }
}

/** Mjukt "slag" (brus) för att höra slagmönstret. Nedslag lite starkare och mörkare. */
export function strumSound(t, down = true) {
  const ctx = getContext();
  const n = ctx.createBufferSource(); n.buffer = getNoiseBuffer();
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = down ? 2500 : 4200; f.Q.value = 0.9;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(down ? 0.35 : 0.22, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  n.connect(f).connect(g).connect(output()); n.start(t, Math.random() * 0.5); n.stop(t + 0.14);
}

/**
 * Ett gitarrslag i ett riktigt ackord (Karplus–Strong per sträng).
 * Nedslag går från basen uppåt, uppslag från diskanten nedåt och tar bara de ljusa strängarna.
 * Strängarna ringer tills nästa slag (dur).
 */
export function guitarStrum(t, chordName, down = true, { accent = false, dur = 0.4, level = 1 } = {}) {
  const ctx = getContext();
  const chord = chordForName(chordName);
  let notes = chord ? chordMidiNotes(chord) : padVoicing(chordName);
  if (!notes?.length) { strumSound(t, down); return; }
  if (!down) notes = notes.slice(-Math.min(4, notes.length)).reverse();
  const g = ctx.createGain();
  const amp = (down ? (accent ? 0.95 : 0.7) : 0.5) * level;
  const end = t + Math.max(0.08, dur);
  g.gain.setValueAtTime(amp, t);
  g.gain.setValueAtTime(amp, end);
  g.gain.exponentialRampToValueAtTime(0.0001, end + 0.06);
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = down ? 5200 : 6500;
  g.connect(f).connect(output());
  const spread = down ? (accent ? 0.009 : 0.011) : 0.008;
  notes.forEach((m, i) => playPluck(midiToFreq(m), t + i * spread, { gain: 0.32 / Math.sqrt(notes.length / 3), dur: end - t + 0.1, dest: g }));
  // lite "skrap" av plektrumet
  const n = ctx.createBufferSource(); n.buffer = getNoiseBuffer();
  const nf = ctx.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.value = down ? 3000 : 4500;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.05 * level, t + 0.005); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  n.connect(nf).connect(ng).connect(output()); n.start(t, Math.random() * 0.5); n.stop(t + 0.05);
}
