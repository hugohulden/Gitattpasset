// Chord Perfect och One Minute Changes – används i dagens pass och fristående.
import { h, fmtTime } from '../ui/dom.js';
import { chordById, chordSVG, chordMidiNotes, displayName, pairLabel } from '../chords.js';
import { unlock, getContext, playPluck, signal, midiToFreq } from '../audio/engine.js';
import { getState, update } from '../storage.js';
import { recordOmc, pairScore, isMaintenance } from '../session.js';

/** Spela ett ackord: anslag nedåt och sedan arpeggio. */
export function playChordReference(id) {
  const c = chordById(id);
  if (!c) return;
  unlock().then(() => {
    const ctx = getContext(); if (!ctx) return;
    const notes = chordMidiNotes(c);
    const t = ctx.currentTime + 0.05;
    notes.forEach((m, i) => playPluck(midiToFreq(m), t + i * 0.03, { gain: 0.35, dur: 2 }));
    notes.forEach((m, i) => playPluck(midiToFreq(m), t + 1.6 + i * 0.32, { gain: 0.45, dur: 1.8 }));
  });
}

const PERFECT_STEPS = [
  { t: 'Sätt fingrarna', d: 'Långsamt och exakt. Fingertopparna precis bakom bandet.' },
  { t: 'Slå an', d: 'En sträng i taget eller ett lugnt anslag.' },
  { t: 'Lyssna', d: 'Klingar varje sträng? Rätta det som surrar eller dämpas.' },
  { t: 'Släpp helt', d: 'Lyft handen från halsen och slappna av. Upprepa.' },
];

export function createChordPerfect({ chords, dur = 150, clock, hand = 'right' }) {
  const t0 = clock.now();
  let idx = -1, stepIdx = -1, reps = 0, raf = null;
  const nameEl = h('div', { class: 'perfect-name' });
  const diag = h('div', { class: 'perfect-diagram' });
  const stepTitle = h('div', { class: 'perfect-step-title' });
  const stepDesc = h('div', { class: 'perfect-step-desc' });
  const dots = h('div', { class: 'perfect-steps', 'aria-hidden': 'true' }, PERFECT_STEPS.map(() => h('span')));
  const repsEl = h('output', { class: 'reps' }, '0');
  const tipsEl = h('p', { class: 'hint perfect-tips' });
  const el = h('div', { class: 'perfect' },
    h('div', { class: 'perfect-main' }, h('div', {}, nameEl, diag), h('div', { class: 'perfect-guide' }, dots, stepTitle, stepDesc)),
    h('div', { class: 'row center' },
      h('button', { class: 'btn', type: 'button', onclick: () => playChordReference(chords[Math.max(0, idx)]) }, '🔊 Hur det ska låta'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => { reps++; repsEl.textContent = String(reps); } }, '✓ Rent! ', repsEl),
      chords.length > 1 ? h('button', { class: 'btn', type: 'button', onclick: () => { forced = (forced + 1) % chords.length; } }, 'Byt ackord') : null),
    tipsEl);
  let forced = null;
  const per = dur / Math.max(1, chords.length);

  function frame() {
    raf = requestAnimationFrame(frame);
    const e = (clock.now() - t0) / 1000;
    const want = forced != null ? forced : Math.min(chords.length - 1, Math.floor(e / per));
    if (want !== idx) {
      idx = want;
      const c = chordById(chords[idx]);
      nameEl.textContent = displayName(c.id);
      diag.innerHTML = chordSVG(c, { hand });
      tipsEl.textContent = c.tips;
    }
    const s = Math.floor(e / 4) % PERFECT_STEPS.length;
    if (s !== stepIdx) {
      stepIdx = s;
      stepTitle.textContent = PERFECT_STEPS[s].t;
      stepDesc.textContent = PERFECT_STEPS[s].d;
      [...dots.children].forEach((d, i) => d.classList.toggle('on', i === s));
    }
  }
  raf = requestAnimationFrame(frame);
  return { el, destroy() { cancelAnimationFrame(raf); }, result: () => ({ chords, reps }) };
}

/**
 * One Minute Changes: för varje par: förbered (5 s) → 60 s → mata in antal → vila.
 */
export function createOmc({ pairs, clock, hand = 'right', onDone, restSec = 15, runSec = 60 }) {
  const results = [];
  let pi = 0, phase = 'prep', phaseStart = clock.now(), raf = null, lastBeep = null, count = 0;
  const head = h('div', { class: 'omc-head' });
  const body = h('div', { class: 'omc-body' });
  const el = h('div', { class: 'omc' }, head, body);
  const settings = getState().settings;

  const pairChords = (key) => key.split('|').map((id) => chordById(id));
  function diagrams(key) {
    return h('div', { class: 'omc-chords' }, ...pairChords(key).map((c, i) => [
      i === 1 ? h('div', { class: 'omc-arrow', 'aria-hidden': 'true' }, '⇄') : null,
      h('div', { class: 'omc-chord' }, h('div', { class: 'omc-chord-name' }, displayName(c.id)), h('div', { html: chordSVG(c, { hand }) }))]));
  }

  function setPhase(p) { phase = p; phaseStart = clock.now(); lastBeep = null; render(); }

  function render() {
    const key = pairs[pi];
    head.replaceChildren(h('div', { class: 'omc-progress' }, `Par ${Math.min(pi + 1, pairs.length)} av ${pairs.length}`),
      key ? h('div', { class: 'omc-pair' }, pairLabel(key)) : null);
    if (phase === 'prep' || phase === 'run') {
      const s = pairScore(getState(), key);
      body.replaceChildren(
        h('div', { class: `omc-timer ${phase}` }, h('span', { class: 'omc-time' }, ''), h('small', { class: 'omc-phase' }, phase === 'prep' ? 'Gör dig redo …' : 'Byt så många gånger du kan!')),
        diagrams(key),
        h('p', { class: 'hint center' }, s ? `Förra gången: ${s.last} · bästa: ${s.best}${isMaintenance(getState(), key) ? ' · i underhåll' : ''}` : 'Första gången för det här paret.'),
        phase === 'run' ? h('div', { class: 'row center' }, h('button', { class: 'btn', type: 'button', onclick: () => setPhase('input') }, 'Klar tidigare')) : h('div', { class: 'row center' }, h('button', { class: 'btn', type: 'button', onclick: () => go() }, 'Starta direkt')));
    } else if (phase === 'input') {
      const s = pairScore(getState(), key);
      count = s ? s.last : 20;
      const out = h('output', { class: 'omc-count', 'aria-live': 'polite' }, String(count));
      const inp = h('input', { type: 'number', inputmode: 'numeric', min: '0', max: '200', value: String(count), class: 'omc-input', 'aria-label': 'Antal byten' });
      const set = (v) => { count = Math.max(0, Math.min(200, v)); out.textContent = String(count); inp.value = String(count); };
      inp.addEventListener('input', () => { const v = parseInt(inp.value, 10); if (!Number.isNaN(v)) { count = v; out.textContent = String(v); } });
      const b = (d) => h('button', { class: 'btn round big', type: 'button', onclick: () => set(count + d) }, d > 0 ? `+${d}` : `−${-d}`);
      body.replaceChildren(
        h('h2', { class: 'center' }, 'Hur många byten?'),
        h('p', { class: 'hint center' }, 'Ett byte = varje gång du landar på nästa ackord. Räkna ärligt – bara rena byten.'),
        h('div', { class: 'omc-input-row' }, b(-5), b(-1), out, b(1), b(5)),
        h('div', { class: 'row center' }, inp),
        h('div', { class: 'row center' }, h('button', { class: 'btn primary big', type: 'button', onclick: save }, 'Spara')),
        s ? h('p', { class: 'hint center' }, `Förra gången: ${s.last}`) : null);
    } else if (phase === 'rest') {
      body.replaceChildren(
        h('div', { class: 'omc-timer rest' }, h('span', { class: 'omc-time' }, ''), h('small', {}, 'Vila – skaka loss handen')),
        h('p', { class: 'center' }, `Nästa: ${pairLabel(pairs[pi])}`),
        h('div', { class: 'row center' }, h('button', { class: 'btn', type: 'button', onclick: () => setPhase('prep') }, 'Hoppa över vilan')));
    } else if (phase === 'done') {
      body.replaceChildren(h('div', { class: 'omc-done' },
        h('h2', {}, 'Klart!'),
        h('ul', { class: 'result-list' }, results.map((r) => h('li', {}, h('span', {}, pairLabel(r.pair)), h('b', {}, `${r.n} byten`))))));
    }
  }

  function go() { signal('go'); setPhase('run'); }

  function save() {
    const key = pairs[pi];
    results.push({ pair: key, n: count });
    update((s) => recordOmc(s, key, count));
    pi++;
    if (pi >= pairs.length) { setPhase('done'); onDone?.(results); }
    else setPhase(restSec > 0 ? 'rest' : 'prep');
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const e = (clock.now() - phaseStart) / 1000;
    const tEl = body.querySelector('.omc-time');
    if (phase === 'prep') {
      const left = 5 - e;
      if (tEl) tEl.textContent = String(Math.max(1, Math.ceil(left)));
      const sec = Math.ceil(left);
      if (sec <= 3 && sec >= 1 && sec !== lastBeep) { lastBeep = sec; signal('count'); }
      if (left <= 0) go();
    } else if (phase === 'run') {
      const left = runSec - e;
      if (tEl) tEl.textContent = fmtTime(left);
      const sec = Math.ceil(left);
      if (sec <= 3 && sec >= 1 && sec !== lastBeep) { lastBeep = sec; signal('count'); }
      if (left <= 0) { signal('end'); setPhase('input'); }
    } else if (phase === 'rest') {
      const left = restSec - e;
      if (tEl) tEl.textContent = String(Math.max(0, Math.ceil(left)));
      if (left <= 0) setPhase('prep');
    }
  }

  unlock();
  render();
  raf = requestAnimationFrame(frame);
  return {
    el,
    destroy() { cancelAnimationFrame(raf); },
    result: () => results,
    get finished() { return phase === 'done'; },
    settings,
  };
}
