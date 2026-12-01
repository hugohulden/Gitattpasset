// Look-ahead-schemaläggare ("A tale of two clocks").
// En setInterval (~25 ms) väcker schemaläggaren som lägger ut alla steg som infaller
// inom de närmaste ~100 ms på audioContext.currentTime. Visuella cues hämtar
// positionen från ljudklockan i requestAnimationFrame.

export class Transport {
  /**
   * @param {{currentTime:number}} ctx  AudioContext (eller fejkklocka i tester)
   * @param {object} opts
   */
  constructor(ctx, {
    bpm = 80, beatsPerBar = 4, stepsPerBeat = 4,
    lookahead = 0.1, interval = 25, maxLate = 0.05,
    timers = globalThis, raf = globalThis.requestAnimationFrame?.bind(globalThis),
    caf = globalThis.cancelAnimationFrame?.bind(globalThis),
  } = {}) {
    this.ctx = ctx;
    this.bpm = bpm;
    this.beatsPerBar = beatsPerBar;
    this.stepsPerBeat = stepsPerBeat;
    this.lookahead = lookahead;
    this.interval = interval;
    this.maxLate = maxLate;
    this.timers = timers;
    this.raf = raf; this.caf = caf;
    this.stepListeners = new Set();
    this.visualListeners = new Set();
    this.running = false;
    this.marks = [];
    this.stats = { scheduled: 0, dropped: 0, maxLate: 0, minLead: Infinity };
    this._timer = null; this._rafId = null;
    this._tick = this._tick.bind(this);
    this._frame = this._frame.bind(this);
  }

  get stepDur() { return 60 / this.bpm / this.stepsPerBeat; }
  get beatDur() { return 60 / this.bpm; }

  /** cb(step, time, info) anropas för varje steg som ska ljuda. */
  onStep(cb) { this.stepListeners.add(cb); return () => this.stepListeners.delete(cb); }
  /** cb({ beat, time }) anropas varje bildruta medan transporten går. */
  onVisual(cb) { this.visualListeners.add(cb); return () => this.visualListeners.delete(cb); }

  setBpm(bpm) { this.bpm = Math.max(20, Math.min(300, bpm)); }

  start(delay = 0.12) {
    if (this.running) this.stop();
    this.running = true;
    this.step = 0;
    this.startTime = this.ctx.currentTime + delay;
    this.nextTime = this.startTime;
    this.marks = [];
    this.stats = { scheduled: 0, dropped: 0, maxLate: 0, minLead: Infinity };
    this._tick();
    this._timer = this.timers.setInterval(this._tick, this.interval);
    if (this.raf && this.visualListeners.size) this._rafId = this.raf(this._frame);
  }

  stop() {
    this.running = false;
    if (this._timer != null) this.timers.clearInterval(this._timer);
    this._timer = null;
    if (this._rafId != null && this.caf) this.caf(this._rafId);
    this._rafId = null;
  }

  _tick() {
    if (!this.running) return;
    const now = this.ctx.currentTime;
    const horizon = now + this.lookahead;
    while (this.nextTime < horizon) {
      const step = this.step;
      const stepDur = this.stepDur;
      const time = this.nextTime;
      const spb = this.stepsPerBeat;
      if (step % spb === 0) {
        this.marks.push({ time, beat: step / spb, beatDur: stepDur * spb });
      }
      const lead = time - now;
      if (lead < this.stats.minLead) this.stats.minLead = lead;
      if (-lead > this.stats.maxLate) this.stats.maxLate = -lead;
      if (-lead > this.maxLate) {
        // Vi har legat efter (t.ex. strypt flik). Hoppa över i stället för att spela fel.
        this.stats.dropped++;
      } else {
        const beat = Math.floor(step / spb);
        const info = {
          step, beat, stepInBeat: step % spb,
          bar: Math.floor(beat / this.beatsPerBar), beatInBar: beat % this.beatsPerBar,
          stepInBar: step % (spb * this.beatsPerBar), stepDur, beatDur: stepDur * spb,
        };
        for (const cb of this.stepListeners) cb(step, time, info);
        this.stats.scheduled++;
      }
      this.nextTime += stepDur;
      this.step++;
    }
    // Behåll bara de senaste markeringarna.
    if (this.marks.length > 64) this.marks.splice(0, this.marks.length - 64);
  }

  /** Position i taktslag (flyttal) vid ljudtiden t. Negativ före start. */
  positionAt(t) {
    const m = this.marks;
    if (!m.length) {
      if (this.startTime == null) return 0;
      return (t - this.startTime) / this.beatDur;
    }
    let i = m.length - 1;
    while (i > 0 && m[i].time > t) i--;
    const mk = m[i];
    return mk.beat + (t - mk.time) / mk.beatDur;
  }

  /** Tiden som just nu hörs i högtalaren (kompenserar utgångslatens). */
  audibleTime() {
    const c = this.ctx;
    const lat = (c.outputLatency || 0) || (c.baseLatency || 0);
    return c.currentTime - lat;
  }

  _frame() {
    if (!this.running) return;
    const t = this.audibleTime();
    const beat = this.positionAt(t);
    for (const cb of this.visualListeners) { try { cb({ beat, time: t }); } catch (e) { console.error(e); } }
    this._rafId = this.raf(this._frame);
  }

  /** Starta rAF-loopen i efterhand om visuella lyssnare tillkommit. */
  ensureVisual() {
    if (this.running && this._rafId == null && this.raf) this._rafId = this.raf(this._frame);
  }
}

export const METERS = {
  '4/4': { beatsPerBar: 4, accents: [2, 0, 0, 0], label: '4/4' },
  '3/4': { beatsPerBar: 3, accents: [2, 0, 0], label: '3/4' },
  '6/8': { beatsPerBar: 6, accents: [2, 0, 0, 1, 0, 0], label: '6/8' },
};
