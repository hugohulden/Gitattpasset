// Stämapparat-panel: nål ±50 cent, grön markering inom ±5 cent, referenstoner per sträng.
import { h } from '../ui/dom.js';
import { Tuner, GUITAR_STRINGS } from '../audio/tuner.js';
import { unlock, playPluck, getContext } from '../audio/engine.js';

export function createTunerPanel({ autoStart = false } = {}) {
  let tuner = null;
  let silentSince = 0;
  const noteEl = h('div', { class: 'tuner-note' }, '–');
  const centsEl = h('div', { class: 'tuner-cents' }, 'Spela en sträng');
  const freqEl = h('div', { class: 'tuner-freq' }, '');
  const needle = h('div', { class: 'tuner-needle' });
  const gauge = h('div', { class: 'tuner-gauge', role: 'meter', 'aria-valuemin': '-50', 'aria-valuemax': '50', 'aria-valuenow': '0', 'aria-label': 'Avvikelse i cent' },
    h('div', { class: 'tuner-scale' },
      ...[-50, -25, 0, 25, 50].map((c) => h('span', { style: { left: `calc(8% + ${(50 + c) * 0.84}%)` } }, c > 0 ? `+${c}` : String(c)))),
    h('div', { class: 'tuner-ok-zone' }), needle);
  const status = h('p', { class: 'hint tuner-status' }, '');
  const micBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => (tuner ? stopMic() : startMic()) }, '🎤 Starta mikrofonen');

  const stringBtns = GUITAR_STRINGS.map((s) => h('button', {
    class: 'btn string-btn', type: 'button', 'aria-label': `Referenston ${s.label}`,
    onclick: () => { unlock().then(() => playPluck(s.freq, getContext().currentTime + 0.02, { gain: 0.7, dur: 4, sustain: true })); },
  }, h('b', {}, s.name), h('small', {}, s.freq.toFixed(1))));

  const el = h('div', { class: 'tuner' },
    h('div', { class: 'tuner-display' }, noteEl, centsEl, gauge, freqEl),
    h('div', { class: 'row center' }, micBtn), status,
    h('h3', { class: 'small-title' }, 'Referenstoner'),
    h('div', { class: 'string-row' }, stringBtns));

  function onReading(r) {
    if (!r) {
      if (performance.now() - silentSince > 1500) { el.classList.remove('in-tune', 'has-pitch'); centsEl.textContent = 'Spela en sträng'; needle.style.left = '50%'; }
      return;
    }
    silentSince = performance.now();
    const c = Math.max(-50, Math.min(50, r.cents));
    const inTune = Math.abs(r.cents) <= 5;
    noteEl.textContent = r.string.name;
    centsEl.textContent = inTune ? 'Stämd ✓' : `${r.cents > 0 ? '+' : ''}${Math.round(r.cents)} cent – ${r.cents > 0 ? 'för högt, skruva ner' : 'för lågt, skruva upp'}`;
    freqEl.textContent = `${r.freq.toFixed(1)} Hz (mål ${r.string.freq} Hz)`;
    needle.style.left = `calc(8% + ${(50 + c) * 0.84}%)`;
    gauge.setAttribute('aria-valuenow', String(Math.round(r.cents)));
    el.classList.add('has-pitch');
    el.classList.toggle('in-tune', inTune);
    stringBtns.forEach((b, i) => b.classList.toggle('active', GUITAR_STRINGS[i] === r.string));
  }

  async function startMic() {
    status.textContent = 'Startar mikrofonen …';
    try {
      await unlock();
      tuner = new Tuner(onReading);
      await tuner.start();
      micBtn.textContent = '■ Stoppa mikrofonen';
      status.textContent = 'Lyssnar. Slå an en sträng i taget och låt den klinga.';
    } catch (e) {
      tuner = null;
      const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
      status.textContent = denied
        ? 'Mikrofonen är inte tillåten. Tillåt den i Inställningar → Safari → Mikrofon (eller via aA-menyn i adressfältet). Du kan stämma med referenstonerna nedan.'
        : `Mikrofonen kunde inte startas (${e?.message || e}). Använd referenstonerna nedan.`;
    }
  }

  function stopMic() {
    tuner?.stop();
    tuner = null;
    micBtn.textContent = '🎤 Starta mikrofonen';
    status.textContent = '';
    el.classList.remove('in-tune', 'has-pitch');
  }

  if (autoStart) startMic();
  return { el, destroy: stopMic, pause: stopMic };
}
