// Metronom ovanpå Transport. Ljudet schemaläggs alltid på ljudklockan.
import { Transport, METERS } from './scheduler.js';
import { click, getContext, output } from './engine.js';

export const CLICK_SOUNDS = [
  { id: 'tra', label: 'Träkloss' },
  { id: 'klick', label: 'Klick' },
  { id: 'pip', label: 'Pip' },
  { id: 'hihat', label: 'Hi-hat' },
];

/** Klickinstrument som kan kopplas på valfri transport. */
export class ClickTrack {
  constructor({ meter = '4/4', sound = 'tra', accent = true, gain = 1, enabled = true } = {}) {
    this.meter = meter; this.sound = sound; this.accent = accent; this.gain = gain; this.enabled = enabled;
    this.dest = null;
  }
  attach(transport) {
    this.detach();
    this._off = transport.onStep((step, time, info) => {
      if (!this.enabled || info.stepInBeat !== 0) return;
      const m = METERS[this.meter] || METERS['4/4'];
      const level = this.accent ? (m.accents[info.beatInBar] ?? 0) : 0;
      click(time, { sound: this.sound, level, gain: this.gain, dest: this.dest || output() });
    });
  }
  detach() { if (this._off) this._off(); this._off = null; }
}

export class Metronome {
  constructor({ bpm = 80, meter = '4/4', sound = 'tra', accent = true } = {}) {
    this.meter = meter;
    this.transport = new Transport(getContext(), { bpm, beatsPerBar: (METERS[meter] || METERS['4/4']).beatsPerBar });
    this.clicks = new ClickTrack({ meter, sound, accent });
    this.clicks.attach(this.transport);
  }
  get bpm() { return this.transport.bpm; }
  set bpm(v) { this.transport.setBpm(Math.max(40, Math.min(200, Math.round(v)))); }
  setMeter(m) {
    this.meter = m; this.clicks.meter = m;
    this.transport.beatsPerBar = (METERS[m] || METERS['4/4']).beatsPerBar;
  }
  set sound(s) { this.clicks.sound = s; }
  set accent(a) { this.clicks.accent = a; }
  get running() { return this.transport.running; }
  start() { this.transport.ctx = getContext(); this.transport.start(); }
  stop() { this.transport.stop(); }
  onVisual(cb) { const off = this.transport.onVisual(cb); this.transport.ensureVisual(); return off; }
}

/** Tap tempo: medel av de senaste intervallen, nollställs efter 2 s paus. */
export class TapTempo {
  constructor({ maxTaps = 6, resetMs = 2000 } = {}) { this.taps = []; this.maxTaps = maxTaps; this.resetMs = resetMs; }
  tap(now = performance.now()) {
    const last = this.taps[this.taps.length - 1];
    if (last != null && now - last > this.resetMs) this.taps = [];
    this.taps.push(now);
    if (this.taps.length > this.maxTaps) this.taps.shift();
    if (this.taps.length < 2) return null;
    const span = this.taps[this.taps.length - 1] - this.taps[0];
    const bpm = 60000 / (span / (this.taps.length - 1));
    return Math.max(40, Math.min(200, Math.round(bpm)));
  }
}
