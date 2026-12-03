// Syntetiserat komp: trummor, bas och pad/piano. Allt genereras med Web Audio – inga ljudfiler.
import { getContext, output, getNoiseBuffer, midiToFreq, playPluck } from './engine.js';
import { parseChordName, bassMidi, padVoicing, chordForName, chordMidiNotes, TUNING as TUNING_MIDI } from '../chords.js';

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
  reggae: {
    name: 'Reggae (one drop)', meter: '4/4',
    kick: [8], snare: [8], rim: true, hat: [0, 2, 4, 6, 8, 10, 12, 14], hatGain: 0.5, open: [],
    bass: [{ s: 0, n: 'R', d: 3 }, { s: 4, n: '3', d: 2 }, { s: 6, n: '5', d: 2 }, { s: 10, n: 'R', d: 2 }, { s: 12, n: '5', d: 3 }],
    comp: [], tone: 'piano',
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
  schedule(info, time, chordName, { noComp = false, transpose = 0 } = {}) {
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
        this.bassNote(t, bassMidi((pc + transpose + 12) % 12), b.d * info.stepDur);
      }
    }
    if (!this.mute.chords && !noComp) {
      for (const c of st.comp) if (c.s === s) this.chordHit(t, chordName, c.d * info.stepDur, c.v, st.tone, transpose);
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
  chordHit(t, name, dur, vel, tone, transpose = 0) {
    const ctx = getContext();
    const notes = padVoicing(name).map((m) => m + transpose);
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

// ---------- Akustisk gitarr ----------
let gbus = null;

/** Rumsklang: genererat impulssvar (kort rum, ca 1,3 s). */
function roomImpulse(ctx) {
  const len = Math.floor(ctx.sampleRate * 1.3);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / ctx.sampleRate;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2) * (t < 0.012 ? 0 : 1);
    }
  }
  return buf;
}

/** Gemensam kedja för gitarren: gitarrkroppens resonanser, lite rum och två kanaler (vänster/höger dubblering). */
function guitarBus() {
  const ctx = getContext();
  if (gbus && gbus.ctx === ctx) return gbus;
  const input = ctx.createGain(); input.gain.value = 0.9;
  const eq = [
    ['highpass', 70, 0.7, 0],
    ['peaking', 105, 1.3, 5],   // kroppens grundresonans
    ['peaking', 220, 1.4, 2.5], // lock/top
    ['peaking', 480, 1.0, -3],  // mindre "papp"
    ['peaking', 2600, 0.9, 3],  // anslag och närvaro
    ['highshelf', 9000, 0.7, -2],
  ].map(([type, f, q, g]) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (type !== 'highpass') n.gain.value = g; return n; });
  let node = input;
  for (const n of eq) { node.connect(n); node = n; }
  const dry = ctx.createGain(); dry.gain.value = 1;
  node.connect(dry).connect(output());
  try {
    const conv = ctx.createConvolver(); conv.buffer = roomImpulse(ctx);
    const wet = ctx.createGain(); wet.gain.value = 0.22;
    node.connect(conv).connect(wet).connect(output());
  } catch { /* utan rum */ }
  const side = (pan) => {
    const g = ctx.createGain();
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(input); } else g.connect(input);
    return g;
  };
  gbus = { ctx, L: side(-0.55), R: side(0.55) };
  return gbus;
}

/**
 * Ett gitarrslag i ett riktigt ackord.
 * Nedslag går från basen uppåt, uppslag från diskanten nedåt och tar bara de ljusa strängarna.
 * Spelas dubblerat i vänster och höger kanal, som på de flesta inspelningar. transpose = halvtoner (capo).
 */
export function guitarStrum(t, chordName, down = true, { accent = false, dur = 0.4, level = 1, transpose = 0 } = {}) {
  const ctx = getContext();
  const chord = chordForName(chordName);
  let notes = chord ? chordMidiNotes(chord) : padVoicing(chordName);
  if (!notes?.length) { strumSound(t, down); return; }
  notes = notes.map((m) => m + transpose);
  if (!down) notes = notes.slice(-Math.min(4, notes.length)).reverse();
  const bus = guitarBus();
  const vel = (down ? (accent ? 1 : 0.78) : 0.55) * level * (0.92 + Math.random() * 0.16);
  const end = t + Math.max(0.08, dur);
  const per = 0.3 / Math.sqrt(notes.length / 3);
  for (const [side, variant, lag] of [[bus.L, 0, 0], [bus.R, 1, 0.004 + Math.random() * 0.006]]) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.setValueAtTime(vel, end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + 0.05);
    // Hårdare slag = ljusare ton.
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = (down ? 4200 : 5200) + (accent ? 1500 : 0);
    g.connect(f).connect(side);
    const spread = (down ? 0.011 : 0.008) * (0.8 + Math.random() * 0.5);
    notes.forEach((m, i) => playPluck(midiToFreq(m), t + lag + i * spread, { gain: per, dur: end - t + 0.1, dest: g, variant }));
  }
  // Plektrumets skrap.
  const n = ctx.createBufferSource(); n.buffer = getNoiseBuffer();
  const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = down ? 3500 : 5000; nf.Q.value = 0.8;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.035 * vel, t + 0.004); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  n.connect(nf).connect(ng).connect(bus.L); n.start(t, Math.random() * 0.5); n.stop(t + 0.04);
}

/**
 * Ett plockat ton i ackordet (fingerplock/arpeggio).
 * which: 'B' = ackordets basssträng (lägsta strängen som klingar), '1'–'6' = sträng (1 = ljusa e, 6 = tjocka E).
 * Dämpad sträng → närmaste klingande sträng mot diskanten.
 */
export function guitarPick(t, chordName, which, { dur = 0.8, level = 1, transpose = 0, accent = false } = {}) {
  const chord = chordForName(chordName);
  if (!chord) { strumSound(t, true); return; }
  const frets = chord.frets;
  let idx;
  if (which === 'B') idx = frets.findIndex((f) => f >= 0);
  else {
    idx = 6 - Number(which);
    while (idx < 5 && frets[idx] < 0) idx++;
  }
  if (idx < 0 || frets[idx] < 0) return;
  const midi = TUNING_MIDI[idx] + frets[idx] + transpose;
  const bus = guitarBus();
  const vel = (accent ? 0.62 : 0.5) * level * (0.92 + Math.random() * 0.16);
  const end = t + Math.max(0.15, dur);
  for (const [side, variant, lag] of [[bus.L, 0, 0], [bus.R, 1, 0.006]]) {
    const ctx = getContext();
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.setValueAtTime(vel, end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + 0.15);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3800;
    g.connect(f).connect(side);
    playPluck(midiToFreq(midi), t + lag, { gain: 0.5, dur: end - t + 0.2, dest: g, variant, sustain: true });
  }
}
