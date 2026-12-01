// Ljudmotor: AudioContext, upplåsning på iOS, audioSession, återupptagning och grundljud.
let ctx = null;
let master = null;
let unlocked = false;
let sessionType = 'playback';
let noiseBuffer = null;
const pluckCache = new Map();
const listeners = new Set();
let lastStatus = null;

export function getContext() { return ctx; }
export function output() { return master; }
export function isRunning() { return !!ctx && ctx.state === 'running'; }
export function hasAudio() { return !!(globalThis.AudioContext || globalThis.webkitAudioContext); }

/** Prenumerera på 'running' | 'needs-resume'. */
export function onStatus(fn) { listeners.add(fn); return () => listeners.delete(fn); }

function emit(status) {
  if (status === lastStatus) return;
  lastStatus = status;
  for (const fn of listeners) { try { fn(status); } catch (e) { console.error(e); } }
}

export function setAudioSessionType(type) {
  sessionType = type;
  try {
    if (globalThis.navigator && navigator.audioSession && navigator.audioSession.type !== type) {
      navigator.audioSession.type = type;
    }
  } catch { /* stöds inte */ }
}

function checkState() {
  if (!ctx || !unlocked) return;
  if (ctx.state === 'running') emit('running');
  else if (document.visibilityState === 'visible') emit('needs-resume');
}

/**
 * Måste anropas synkront från ett användartryck (t.ex. "Starta pass").
 * Skapar eller återupptar AudioContext och sätter audioSession till playback.
 */
export function unlock() {
  if (!hasAudio()) return Promise.resolve(null);
  setAudioSessionType(sessionType === 'play-and-record' ? sessionType : 'playback');
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 6;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    ctx.onstatechange = checkState;
    document.addEventListener('visibilitychange', onVisibility);
    globalThis.addEventListener?.('pageshow', onVisibility);
  }
  // En tyst buffert "väcker" ljudet på äldre iOS.
  try {
    const b = ctx.createBuffer(1, 1, ctx.sampleRate);
    const s = ctx.createBufferSource();
    s.buffer = b; s.connect(ctx.destination); s.start(0);
  } catch { /* ignorera */ }
  unlocked = true;
  const p = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
  return p.then(() => { checkState(); return ctx; }, () => { checkState(); return ctx; });
}

/** Anropas från "Tryck för att fortsätta"-knappen. */
export function resume() { return unlock(); }

function onVisibility() {
  if (!ctx || !unlocked) return;
  if (document.visibilityState === 'visible' && ctx.state !== 'running') {
    ctx.resume().catch(() => {}).finally(() => setTimeout(checkState, 300));
  }
}

export function setVolume(v) { if (master) master.gain.value = Math.max(0, Math.min(1, v)); }

export function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

export function getNoiseBuffer() {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const len = ctx.sampleRate * 1;
  noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

/** Karplus–Strong-sträng. Uppspelningshastigheten stämmer frekvensen exakt. */
function pluckBuffer(freq, sustain) {
  const key = `${freq.toFixed(3)}:${sustain}`;
  if (pluckCache.has(key)) return pluckCache.get(key);
  const sr = ctx.sampleRate;
  const N = Math.ceil(sr / freq);
  const dur = sustain ? 4.5 : 2.5;
  const len = Math.floor(sr * dur);
  const buf = ctx.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);
  const ring = new Float32Array(N);
  let prev = 0;
  for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; prev = prev * 0.5 + r * 0.5; ring[i] = prev; }
  const perSecond = sustain ? 0.55 : 0.3;
  const decay = Math.pow(perSecond, 1 / freq);
  let idx = 0; let peak = 0;
  for (let i = 0; i < len; i++) {
    const nxt = idx + 1 === N ? 0 : idx + 1;
    const v = ring[idx];
    out[i] = v;
    if (Math.abs(v) > peak) peak = Math.abs(v);
    ring[idx] = decay * 0.5 * (v + ring[nxt]);
    idx = nxt;
  }
  if (peak > 0) for (let i = 0; i < len; i++) out[i] /= peak;
  // KS-loopens period är N + 0,5 samplingar; skala uppspelningen så att tonen blir exakt.
  const entry = { buf, rate: (freq * (N + 0.5)) / sr };
  pluckCache.set(key, entry);
  return entry;
}

export function playPluck(freq, when = 0, { gain = 0.5, dur = 2.2, sustain = false, dest } = {}) {
  if (!ctx) return;
  const t = Math.max(when, ctx.currentTime);
  const { buf, rate } = pluckBuffer(freq, sustain);
  const src = ctx.createBufferSource();
  src.buffer = buf; src.playbackRate.value = rate;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.setValueAtTime(gain, t + dur - 0.15);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  src.connect(g).connect(dest || master);
  src.start(t); src.stop(t + dur + 0.05);
}

/** Klickljud för metronom. level: 2 = betonad etta, 1 = mellanbetoning, 0 = vanligt slag. */
export function click(when, { sound = 'tra', level = 0, gain = 1, dest } = {}) {
  if (!ctx) return;
  const out = dest || master;
  const t = when;
  const amp = (level === 2 ? 1 : level === 1 ? 0.75 : 0.55) * gain;
  if (sound === 'hihat') {
    const src = ctx.createBufferSource(); src.buffer = getNoiseBuffer();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = level === 2 ? 5000 : 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(amp * 0.8, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    src.connect(hp).connect(g).connect(out);
    src.start(t, Math.random() * 0.5); src.stop(t + 0.08);
    return;
  }
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  let f; let decay;
  if (sound === 'pip') { osc.type = 'sine'; f = level === 2 ? 1760 : level === 1 ? 1320 : 880; decay = 0.08; }
  else if (sound === 'klick') { osc.type = 'square'; f = level === 2 ? 2400 : 1600; decay = 0.025; }
  else { osc.type = 'triangle'; f = level === 2 ? 1250 : level === 1 ? 1000 : 800; decay = 0.045; } // träkloss
  osc.frequency.setValueAtTime(f, t);
  if (sound === 'tra') osc.frequency.exponentialRampToValueAtTime(f * 0.6, t + decay);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(amp * (sound === 'klick' ? 0.35 : 0.9), t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  osc.connect(g).connect(out);
  osc.start(t); osc.stop(t + decay + 0.02);
}

/** Korta signaler: 'count' (3-2-1), 'go', 'end'. Schemaläggs på ljudklockan. */
export function signal(kind, when) {
  if (!ctx) return;
  const t = when ?? ctx.currentTime + 0.02;
  const tone = (f, start, dur, amp = 0.35) => {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(amp, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(master); o.start(start); o.stop(start + dur + 0.02);
  };
  if (kind === 'count') tone(880, t, 0.12);
  else if (kind === 'go') tone(1320, t, 0.3, 0.45);
  else if (kind === 'end') { tone(660, t, 0.18); tone(990, t + 0.16, 0.35); }
  else tone(1000, t, 0.1);
}
