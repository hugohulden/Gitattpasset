// Stämapparat: mikrofon + egen YIN-implementation (de Cheveigné & Kawahara, 2002).
import { getContext, setAudioSessionType } from './engine.js';

export const GUITAR_STRINGS = [
  { name: 'E', label: 'Låg E (E2)', midi: 40, freq: 82.41 },
  { name: 'A', label: 'A (A2)', midi: 45, freq: 110.0 },
  { name: 'D', label: 'D (D3)', midi: 50, freq: 146.83 },
  { name: 'G', label: 'G (G3)', midi: 55, freq: 196.0 },
  { name: 'B', label: 'B (B3)', midi: 59, freq: 246.94 },
  { name: 'e', label: 'Hög e (E4)', midi: 64, freq: 329.63 },
];
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/**
 * YIN-tonhöjdsdetektion.
 * @param {Float32Array|number[]} buf  ljudsamplingar
 * @param {number} sampleRate
 * @returns {{freq:number, probability:number}|null}
 */
export function yin(buf, sampleRate, { threshold = 0.12, minFreq = 60, maxFreq = 1100, minRms = 0.005 } = {}) {
  const n = buf.length;
  let rms = 0;
  for (let i = 0; i < n; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / n);
  if (rms < minRms) return null;

  const tauMax = Math.min(Math.floor(sampleRate / minFreq), Math.floor(n / 2) - 1);
  const tauMin = Math.max(2, Math.floor(sampleRate / maxFreq));
  const W = n - tauMax - 1;
  const d = new Float64Array(tauMax + 2);

  // Steg 2: differensfunktionen
  for (let tau = 1; tau <= tauMax + 1; tau++) {
    let sum = 0;
    for (let j = 0; j < W; j++) { const diff = buf[j] - buf[j + tau]; sum += diff * diff; }
    d[tau] = sum;
  }
  // Steg 3: kumulativ medelnormaliserad differens (CMNDF)
  d[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax + 1; tau++) {
    running += d[tau];
    d[tau] = running > 0 ? (d[tau] * tau) / running : 1;
  }
  // Steg 4: absolut tröskel – första dalen under tröskeln
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (d[t] < threshold) {
      while (t + 1 <= tauMax && d[t + 1] < d[t]) t++;
      tau = t; break;
    }
  }
  if (tau === -1) {
    // Ingen dal under tröskeln: ta globalt minimum om det är rimligt tydligt.
    let best = tauMin;
    for (let t = tauMin; t <= tauMax; t++) if (d[t] < d[best]) best = t;
    if (d[best] > 0.3) return null;
    tau = best;
  }
  // Steg 5: parabolisk interpolation
  let better = tau;
  if (tau > 1 && tau < tauMax + 1) {
    const s0 = d[tau - 1], s1 = d[tau], s2 = d[tau + 1];
    const denom = s0 + s2 - 2 * s1;
    if (denom !== 0) better = tau + (s0 - s2) / (2 * denom);
  }
  return { freq: sampleRate / better, probability: Math.max(0, Math.min(1, 1 - d[tau])) };
}

export function centsBetween(f, ref) { return 1200 * Math.log2(f / ref); }

export function noteInfo(freq) {
  const midiF = 69 + 12 * Math.log2(freq / 440);
  const midi = Math.round(midiF);
  return { midi, name: NOTE_NAMES[((midi % 12) + 12) % 12], octave: Math.floor(midi / 12) - 1, cents: (midiF - midi) * 100 };
}

export function nearestString(freq) {
  let best = null;
  for (const s of GUITAR_STRINGS) {
    const c = centsBetween(freq, s.freq);
    if (!best || Math.abs(c) < Math.abs(best.cents)) best = { string: s, cents: c };
  }
  return best;
}

export class Tuner {
  constructor(onReading) {
    this.onReading = onReading;
    this.history = [];
    this.running = false;
    this._loop = this._loop.bind(this);
  }

  async start() {
    const ctx = getContext();
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Mikrofonen stöds inte här. Appen måste köras via https.');
    setAudioSessionType('play-and-record');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (e) {
      setAudioSessionType('playback');
      throw e;
    }
    if (ctx.state !== 'running') { try { await ctx.resume(); } catch { /* visas av motorn */ } }
    this.source = ctx.createMediaStreamSource(this.stream);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 4096;
    this.source.connect(this.analyser);
    this.buf = new Float32Array(this.analyser.fftSize);
    this.running = true;
    this._last = 0;
    this._raf = requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    try { this.source?.disconnect(); } catch { /* */ }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    setAudioSessionType('playback');
  }

  _loop(ts) {
    if (!this.running) return;
    this._raf = requestAnimationFrame(this._loop);
    if (ts - this._last < 45) return; // ~20 analyser per sekund räcker
    this._last = ts;
    this.analyser.getFloatTimeDomainData(this.buf);
    const r = yin(this.buf, this.analyser.context.sampleRate, { minFreq: 65, maxFreq: 1000 });
    if (!r || r.probability < 0.8) { this.onReading(null); return; }
    // Median över de senaste värdena; nollställ vid stort hopp (ny sträng).
    const h = this.history;
    if (h.length && Math.abs(centsBetween(r.freq, h[h.length - 1])) > 60) h.length = 0;
    h.push(r.freq);
    if (h.length > 5) h.shift();
    const sorted = [...h].sort((a, b) => a - b);
    const freq = sorted[Math.floor(sorted.length / 2)];
    this.onReading({ freq, ...nearestString(freq), note: noteInfo(freq) });
  }
}
