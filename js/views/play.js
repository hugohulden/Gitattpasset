// Fliken "Spela": metronom, ackordföljd utan komp, kompspår och byten-spår.
import { h, select, toast } from '../ui/dom.js';
import { getState, update, addPracticeSeconds } from '../storage.js';
import { unlock, getContext } from '../audio/engine.js';
import { Metronome, TapTempo, CLICK_SOUNDS } from '../audio/metronome.js';
import { METERS } from '../audio/scheduler.js';
import { createPlayer } from '../components/player.js';
import { CHORDS, displayName, chordById } from '../chords.js';
import { activeChords, pickPairs } from '../session.js';

export function playHubView(root) {
  const tile = (href, icon, title, desc) => h('a', { class: 'tile big-tile', href },
    h('span', { class: 'tile-icon', 'aria-hidden': 'true' }, icon), h('b', {}, title), h('small', {}, desc));
  root.replaceChildren(h('section', { class: 'view' },
    h('h1', {}, 'Spela'),
    h('h2', { class: 'small-title' }, 'Utan musik'),
    h('div', { class: 'tiles' },
      tile('#/spela/metronom', '⏲️', 'Metronom', 'Tempo, taktart, tap tempo och visuell puls.'),
      tile('#/spela/foljd', '🎼', 'Ackordföljd', 'Aktuellt och nästa ackord med nedräkning – till klick.')),
    h('h2', { class: 'small-title' }, 'Med musik'),
    h('div', { class: 'tiles' },
      tile('#/spela/komp', '🥁', 'Kompspår', 'Trummor, bas och ackord i fem stilar.'),
      tile('#/spela/byten', '🔁', 'Byten-spår', 'Kompet växlar mellan två ackord du väljer.'),
      tile('#/spela/latar', '▶️', 'Låtar (YouTube)', 'Spela med riktiga låtar och dina egna ackordblad.'))));
}

export function metronomeView(root) {
  const s = getState();
  const met = new Metronome({ bpm: s.settings.metronomeBpm || 80, meter: s.settings.metronomeMeter || '4/4', sound: s.settings.clickSound });
  const tapper = new TapTempo();
  let startedAt = 0;
  const bpmOut = h('output', { class: 'metro-bpm', 'aria-live': 'polite' }, String(met.bpm));
  const range = h('input', { type: 'range', min: '40', max: '200', value: String(met.bpm), 'aria-label': 'Tempo i BPM', class: 'wide-range' });
  const pulse = h('div', { class: 'pulse', 'aria-hidden': 'true' }, h('span', {}, ''));
  const hint68 = h('p', { class: 'hint' });
  const startBtn = h('button', { class: 'btn primary huge', type: 'button', onclick: toggle }, '▶ Starta');
  const setBpm = (v) => {
    met.bpm = v; bpmOut.textContent = String(met.bpm); range.value = String(met.bpm);
    update((st) => { st.settings.metronomeBpm = met.bpm; });
  };
  range.addEventListener('input', () => setBpm(+range.value));
  const adj = (d) => h('button', { class: 'btn round', type: 'button', 'aria-label': `${d > 0 ? 'Öka' : 'Minska'} ${Math.abs(d)} BPM`, onclick: () => setBpm(met.bpm + d) }, d > 0 ? `+${d}` : `−${-d}`);
  const meterBtns = Object.keys(METERS).map((m) => h('button', { class: `btn ${m === met.meter ? 'primary' : ''}`, type: 'button', onclick: () => setMeter(m) }, m));
  function setMeter(m) {
    met.setMeter(m);
    meterBtns.forEach((b) => b.classList.toggle('primary', b.textContent === m));
    hint68.textContent = m === '6/8' ? 'I 6/8 klickar metronomen på varje åttondel; BPM gäller åttondelarna. Betoning på 1 och 4.' : '';
    update((st) => { st.settings.metronomeMeter = m; });
  }
  setMeter(met.meter);

  let lastBeat = -1;
  met.onVisual(({ beat }) => {
    if (beat < 0) return;
    const b = Math.floor(beat);
    const frac = beat - b;
    const bpb = METERS[met.meter].beatsPerBar;
    const inBar = b % bpb;
    pulse.style.setProperty('--p', String(Math.max(0, 1 - frac * 2.2)));
    if (b !== lastBeat) {
      lastBeat = b;
      pulse.firstChild.textContent = String(inBar + 1);
      pulse.classList.toggle('accent', inBar === 0 || (met.meter === '6/8' && inBar === 3));
    }
  });

  function toggle() {
    if (met.running) {
      met.stop(); startBtn.textContent = '▶ Starta'; pulse.style.setProperty('--p', '0'); pulse.firstChild.textContent = '';
      addPracticeSeconds((performance.now() - startedAt) / 1000);
    } else {
      unlock().then(() => {
        if (!getContext()) { toast('Ljud stöds inte här.'); return; }
        met.start(); startedAt = performance.now(); lastBeat = -1; startBtn.textContent = '■ Stoppa';
      });
    }
  }

  root.replaceChildren(h('section', { class: 'view metronome' },
    h('h1', {}, 'Metronom'),
    pulse,
    h('div', { class: 'metro-bpm-row' }, adj(-5), adj(-1), h('div', { class: 'bpm-box' }, bpmOut, h('small', {}, 'BPM')), adj(1), adj(5)),
    range,
    startBtn,
    h('button', { class: 'btn big wide', type: 'button', onpointerdown: (e) => { e.preventDefault(); const v = tapper.tap(); if (v) setBpm(v); } }, '👆 Tap tempo'),
    h('div', { class: 'segmented', role: 'group', 'aria-label': 'Taktart' }, meterBtns),
    hint68,
    h('div', { class: 'row wrap' },
      h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => { met.accent = e.target.checked; } }), h('span', {}, 'Betonad etta')),
      h('label', { class: 'field inline' }, h('span', { class: 'field-label' }, 'Ljud'),
        select(CLICK_SOUNDS.map((c) => [c.id, c.label]), s.settings.clickSound, (v) => { met.sound = v; update((st) => { st.settings.clickSound = v; }); }))),
    h('p', { class: 'hint' }, 'Cirkeln blinkar i takt – praktiskt om du vill öva med ljudet avstängt.')));

  return () => { if (met.running) toggle(); };
}

function playerPage(root, title, intro, opts) {
  const p = createPlayer({ logPractice: true, settingsOpen: true, ...opts });
  root.replaceChildren(h('section', { class: 'view' }, h('h1', {}, title), h('p', { class: 'hint' }, intro), p.el));
  return () => p.destroy();
}

export function progressionView(root) {
  return playerPage(root, 'Ackordföljd', 'Spela till klick. Titta på "Nästa" och börja flytta handen när stapeln är nästan full.',
    { mode: 'metronome', click: true, progressionId: 'pop-g', bpm: 70, pattern: 'fyra-ned' });
}

export function backingView(root) {
  return playerPage(root, 'Kompspår', 'Ett litet band som genereras i telefonen. Stäng av instrument du inte vill höra.',
    { mode: 'band', progressionId: 'pop-g', bpm: 80, pattern: null });
}

export function changesView(root) {
  const s = getState();
  const act = activeChords(s);
  const options = (act.length >= 2 ? act : CHORDS.map((c) => c.id)).map((id) => [id, displayName(id)]);
  const suggested = (pickPairs(s, 1)[0] || `${options[0][0]}|${options[1][0]}`).split('|');
  let a = suggested[0], b = suggested[1];
  const holder = h('div');
  let player = null;
  function mount() {
    player?.destroy();
    player = createPlayer({ pair: [chordById(a).name, chordById(b).name], mode: 'band', bpm: 70, pattern: null, logPractice: true });
    holder.replaceChildren(player.el);
  }
  root.replaceChildren(h('section', { class: 'view' },
    h('h1', {}, 'Byten-spår'),
    h('p', { class: 'hint' }, 'Som One Minute Changes, fast med band: kompet byter ackord varannan takt. Välj ett par som känns svårt.'),
    h('div', { class: 'row wrap' },
      h('label', { class: 'field inline' }, h('span', { class: 'field-label' }, 'Ackord 1'), select(options, a, (v) => { a = v; mount(); })),
      h('label', { class: 'field inline' }, h('span', { class: 'field-label' }, 'Ackord 2'), select(options, b, (v) => { b = v; mount(); }))),
    holder));
  mount();
  return () => player?.destroy();
}
