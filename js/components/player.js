// Ackordföljdsspelare: aktuellt + nästa ackord, nedräkningsstapel, taktslag och slagmönster.
// Kan köras med bara metronom ("utan musik") eller med syntetiserat komp ("med musik").
import { h, select, toast } from '../ui/dom.js';
import { unlock, getContext, click } from '../audio/engine.js';
import { Transport, METERS } from '../audio/scheduler.js';
import { Band, STYLES, stylesForMeter, strumSound } from '../audio/backing.js';
import { parseChordSheet, progressionTimeline } from '../chordsheet.js';
import { PROGRESSIONS, parsedProgression, progressionById, changesTrackSheet, STRUM_PATTERNS, patternById } from '../progressions.js';
import { chordForName, chordSVG } from '../chords.js';
import { getState, update, addPracticeSeconds } from '../storage.js';

const BEAT_OPTIONS = [['', 'Som skrivet'], ['2', '2 slag'], ['4', '4 slag (1 takt)'], ['8', '8 slag (2 takter)'], ['16', '16 slag (4 takter)']];

/**
 * @param {object} o
 * @param {string} [o.progressionId]
 * @param {string} [o.sheetText]      egen följd i ackordsyntax
 * @param {string[]} [o.pair]         byten-spår mellan två ackord
 * @param {'band'|'metronome'} [o.mode]
 */
export function createPlayer(o = {}) {
  const settings = getState().settings;
  const st = {
    mode: o.mode || settings.musicMode || 'band',
    style: o.style || settings.bandStyle || 'rock',
    bpm: o.bpm || 80,
    progressionId: o.progressionId || (o.pair || o.sheetText ? null : 'pop-g'),
    sheetText: o.sheetText || '',
    pair: o.pair || null,
    pairBars: o.pairBars || 2,
    beatsPerChord: o.beatsPerChord || '',
    pattern: o.pattern === undefined ? 'fyra-ned' : o.pattern,
    hearStrum: !!o.hearStrum,
    click: o.mode === 'metronome' || o.click === true,
    mutes: { drums: false, bass: false, chords: false, ...(o.mutes || {}) },
    showDiagram: o.showDiagram ?? true,
  };
  const band = new Band();
  Object.assign(band.mute, st.mutes);
  let transport = null;
  let timeline = null;
  let sheet = null;
  let countIn = 4;
  let playing = false;
  let practiceAcc = 0;
  let practiceStart = 0;

  // ---------- DOM ----------
  const nowName = h('div', { class: 'chord-now', 'aria-live': 'off' }, '–');
  const nowDiagram = h('div', { class: 'chord-now-diagram' });
  const nextName = h('div', { class: 'chord-next-name' }, '–');
  const nextIn = h('div', { class: 'chord-next-in' }, '');
  const barFill = h('div', { class: 'change-bar-fill' });
  const sectionEl = h('div', { class: 'section-name' });
  const beatDots = h('div', { class: 'beat-dots', 'aria-hidden': 'true' });
  const strumRow = h('div', { class: 'strum-row', 'aria-label': 'Slagmönster' });
  const strumHelp = h('details', { class: 'strum-help' },
    h('summary', {}, 'Så slår du'),
    h('ul', {},
      h('li', {}, h('b', {}, '↓ nedslag: '), 'dra handen nedåt över strängarna, från den tjocka mot den tunna.'),
      h('li', {}, h('b', {}, '↑ uppslag: '), 'dra handen uppåt. Det räcker att träffa de 3–4 tunnaste strängarna, lite lättare.'),
      h('li', {}, h('b', {}, '· paus: '), 'handen rör sig ändå, men missar strängarna – lyft den en aning.'),
      h('li', {}, 'Handen pendlar hela tiden ner–upp–ner–upp i jämn takt, som en metronom: ner på siffrorna (1 2 3 4), upp på "o" (och). Mönstret bestäms bara av när du träffar.'),
      h('li', {}, 'Slå från handleden, inte från armbågen, och håll plektrumet löst. Börja långsamt och slå på "Hör slagmönstret" för att höra hur det ska låta.')));
  const playBtn = h('button', { class: 'btn primary big play-btn', type: 'button', onclick: () => (playing ? stop() : start()) }, '▶ Spela');
  const bpmOut = h('output', { class: 'bpm-value' }, String(st.bpm));
  const bpmCtl = h('div', { class: 'stepper', role: 'group', 'aria-label': 'Tempo' },
    h('button', { class: 'btn round', type: 'button', 'aria-label': 'Sänk tempo 5', onclick: () => setBpm(st.bpm - 5) }, '−5'),
    h('div', { class: 'bpm-box' }, bpmOut, h('small', {}, 'BPM')),
    h('button', { class: 'btn round', type: 'button', 'aria-label': 'Höj tempo 5', onclick: () => setBpm(st.bpm + 5) }, '+5'));

  const display = h('div', { class: 'player-display' },
    sectionEl,
    h('div', { class: 'chord-pair' },
      h('div', { class: 'chord-now-wrap' }, h('div', { class: 'label' }, 'Nu'), nowName, nowDiagram),
      h('div', { class: 'chord-next-wrap' }, h('div', { class: 'label' }, 'Nästa'), nextName, nextIn)),
    h('div', { class: 'change-bar', role: 'presentation' }, barFill),
    beatDots, strumRow, strumHelp);

  const controls = h('div', { class: 'player-controls' }, playBtn, bpmCtl);
  const settingsEl = h('details', { class: 'player-settings', open: o.settingsOpen ?? false }, h('summary', {}, 'Inställningar'));
  const el = h('div', { class: 'player' }, display, controls, settingsEl);

  function renderSettings() {
    while (settingsEl.childNodes.length > 1) settingsEl.lastChild.remove();
    const rows = [];
    if (!o.lockProgression) {
      if (st.pair) {
        rows.push(h('div', { class: 'row' },
          h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Byte'),
            select([['1', 'Varje takt'], ['2', 'Varannan takt']], st.pairBars, (v) => { st.pairBars = +v; rebuild(); }))));
      } else {
        const opts = PROGRESSIONS.map((p) => [p.id, `${p.group}: ${p.title}`]);
        opts.push(['__custom', 'Egen följd …']);
        rows.push(h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Ackordföljd'),
          select(opts, st.progressionId || '__custom', (v) => {
            if (v === '__custom') { st.progressionId = null; if (!st.sheetText) st.sheetText = 'G . . . | C . . . | D . . . | G . . .'; }
            else { st.progressionId = v; const p = progressionById(v); st.bpm = p.bpm; if (p.style) st.style = p.style; }
            rebuild(); renderSettings();
          })));
        if (!st.progressionId) {
          const ta = h('textarea', { rows: 3, class: 'mono', spellcheck: 'false', 'aria-label': 'Egen ackordföljd' }, st.sheetText);
          const msg = h('small', { class: 'hint' }, 'Ett ackord eller en punkt per slag, | mellan takter.');
          ta.addEventListener('input', () => { st.sheetText = ta.value; const ok = rebuild(); msg.textContent = ok || 'Ser bra ut.'; });
          rows.push(h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Egen följd'), ta, msg));
        }
      }
    }
    rows.push(h('div', { class: 'row' },
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Slag per ackord'),
        select(BEAT_OPTIONS, st.beatsPerChord, (v) => { st.beatsPerChord = v; rebuild(); })),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Slagmönster'),
        select([['', 'Inget'], ...STRUM_PATTERNS.filter((p) => p.meter === (sheet?.meter || '4/4')).map((p) => [p.id, `${p.name}  ${pretty(p.pattern)}`])],
          st.pattern || '', (v) => { st.pattern = v || null; renderStrum(); }))));
    rows.push(h('div', { class: 'row' },
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Läge'),
        select([['band', 'Med komp (trummor, bas, ackord)'], ['metronome', 'Bara metronom']], st.mode, (v) => {
          st.mode = v; if (v === 'metronome') st.click = true; update((s) => { s.settings.musicMode = v; }); renderSettings();
        })),
      st.mode === 'band' ? h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Stil'),
        select(stylesForMeter(sheet?.meter || '4/4').map((s) => [s.id, s.name]), band.styleId, (v) => {
          st.style = v; band.setStyle(v); update((s) => { s.settings.bandStyle = v; });
        })) : null));
    const toggle = (label, get, set) => h('label', { class: 'toggle' },
      h('input', { type: 'checkbox', checked: get(), onchange: (e) => set(e.target.checked) }), h('span', {}, label));
    rows.push(h('div', { class: 'toggles' },
      st.mode === 'band' ? [
        toggle('Trummor', () => !st.mutes.drums, (v) => { st.mutes.drums = !v; band.mute.drums = !v; }),
        toggle('Bas', () => !st.mutes.bass, (v) => { st.mutes.bass = !v; band.mute.bass = !v; }),
        toggle('Ackord', () => !st.mutes.chords, (v) => { st.mutes.chords = !v; band.mute.chords = !v; }),
      ] : null,
      toggle('Klick', () => st.click, (v) => { st.click = v; }),
      toggle('Hör slagmönstret', () => st.hearStrum, (v) => { st.hearStrum = v; }),
      toggle('Visa grepp', () => st.showDiagram, (v) => { st.showDiagram = v; lastNow = null; nowDiagram.hidden = !v; })));
    settingsEl.append(...rows);
  }

  function pretty(p) { return p.replace(/D/g, '↓').replace(/U/g, '↑').replace(/-/g, '·'); }

  /** Bygg tidslinjen. Returnerar felmeddelande eller ''. */
  function rebuild() {
    let parsed;
    if (st.pair) parsed = parseChordSheet(changesTrackSheet(st.pair[0], st.pair[1], st.pairBars));
    else if (st.progressionId) parsed = parsedProgression(progressionById(st.progressionId));
    else parsed = parseChordSheet(st.sheetText);
    if (parsed.errors.length) return parsed.errors.map((e) => e.msg).join(' ');
    sheet = parsed;
    const meter = METERS[sheet.meter] ? sheet.meter : '4/4';
    const allowed = stylesForMeter(meter).map((s) => s.id);
    if (!allowed.includes(st.style)) st.style = allowed[0] || 'rock';
    band.setStyle(st.style);
    timeline = progressionTimeline(sheet, st.beatsPerChord ? +st.beatsPerChord : null);
    countIn = METERS[meter].beatsPerBar;
    if (transport) transport.beatsPerBar = countIn;
    if (st.pattern && patternById(st.pattern).meter !== meter) {
      st.pattern = STRUM_PATTERNS.find((p) => p.meter === meter)?.id || null;
    }
    renderDots(); renderStrum();
    lastNow = null;
    paint(-countIn);
    return '';
  }

  function renderDots() {
    beatDots.replaceChildren(...Array.from({ length: countIn }, (_, i) => h('span', { class: `dot${i === 0 ? ' accent' : ''}` })));
  }
  function renderStrum() {
    const p = st.pattern ? patternById(st.pattern) : null;
    strumRow.hidden = !p;
    strumHelp.hidden = !p;
    if (!p) return;
    strumRow.replaceChildren(...[...p.pattern].map((c, i) => h('span', { class: `strum ${c === '-' ? 'rest' : ''}` },
      h('b', {}, c === 'D' ? '↓' : c === 'U' ? '↑' : '·'),
      h('small', {}, i % 2 === 0 ? String(i / 2 + 1) : 'o'))));
  }

  function itemAt(beat) {
    const items = timeline.items; const total = timeline.total;
    const b = ((beat % total) + total) % total;
    let idx = items.length - 1;
    for (let i = 0; i < items.length; i++) { if (items[i].start <= b && b < items[i].start + items[i].len) { idx = i; break; } }
    return { idx, b };
  }

  function setBpm(v) {
    st.bpm = Math.max(40, Math.min(200, Math.round(v)));
    bpmOut.textContent = String(st.bpm);
    transport?.setBpm(st.bpm);
    o.onBpm?.(st.bpm);
  }

  // ---------- Ljud ----------
  function onStep(step, time, info) {
    const musicBeat = info.beat - countIn;
    if (musicBeat < 0) {
      if (info.stepInBeat === 0) click(time, { sound: getState().settings.clickSound, level: info.beatInBar === 0 ? 2 : 0 });
      return;
    }
    const { idx } = itemAt(musicBeat);
    const chord = timeline.items[idx].chord;
    if (st.click && info.stepInBeat === 0) {
      const acc = METERS[sheet.meter]?.accents || METERS['4/4'].accents;
      click(time, { sound: getState().settings.clickSound, level: acc[info.beatInBar] ?? 0, gain: st.mode === 'band' ? 0.7 : 1 });
    }
    if (st.mode === 'band' && chord) band.schedule(info, time, chord);
    if (st.hearStrum && st.pattern && info.stepInBeat % 2 === 0) {
      const p = patternById(st.pattern);
      const i = Math.floor(info.stepInBar / 2) % p.pattern.length;
      const c = p.pattern[i];
      let t = time;
      if (p.swing && info.stepInBeat === 2) t += info.stepDur * 4 * (2 / 3 - 1 / 2);
      if (c === 'D' || c === 'U') strumSound(t, c === 'D');
    }
  }

  // ---------- Bild (synkad mot ljudklockan) ----------
  let lastNow = null, lastNext = null, lastDot = -1, lastStrum = -1, lastIn = null, lastSection = null;
  function paint(beat) {
    if (!timeline) return;
    const musicBeat = beat - countIn;
    const items = timeline.items;
    let nowTxt, nextTxt, inTxt, progress, soon = false, section = '';
    if (musicBeat < 0) {
      const n = Math.floor(beat) + 1;
      nowTxt = beat < 0 ? '…' : String(Math.max(1, n));
      nextTxt = items[0].chord || 'N.C.';
      const rem = -musicBeat;
      inTxt = `om ${Math.ceil(rem - 1e-6)}`;
      progress = 1 - rem / countIn;
      soon = rem <= 1;
      section = items[0].section || '';
    } else {
      const { idx, b } = itemAt(musicBeat);
      const it = items[idx];
      const nx = items[(idx + 1) % items.length];
      nowTxt = it.chord || 'N.C.';
      nextTxt = nx.chord || 'N.C.';
      const rem = it.start + it.len - b;
      inTxt = `om ${Math.ceil(rem - 1e-6)}`;
      progress = (b - it.start) / it.len;
      soon = rem <= 1;
      section = it.section || '';
    }
    if (nowTxt !== lastNow) {
      nowName.textContent = nowTxt; lastNow = nowTxt;
      nowName.classList.toggle('counting', musicBeat < 0);
      const c = chordForName(nowTxt);
      nowDiagram.innerHTML = st.showDiagram && c ? chordSVG(c, { hand: getState().settings.hand }) : '';
    }
    if (nextTxt !== lastNext) { nextName.textContent = nextTxt; lastNext = nextTxt; }
    if (inTxt !== lastIn) { nextIn.textContent = items.length > 1 || musicBeat < 0 ? inTxt + ' slag' : ''; lastIn = inTxt; }
    if (section !== lastSection) { sectionEl.textContent = section; lastSection = section; }
    barFill.style.transform = `scaleX(${Math.max(0, Math.min(1, progress))})`;
    display.classList.toggle('soon', soon && playing);
    const dot = beat < 0 ? -1 : Math.floor(beat) % countIn;
    if (dot !== lastDot) {
      [...beatDots.children].forEach((d, i) => d.classList.toggle('on', i === dot));
      lastDot = dot;
    }
    if (st.pattern) {
      const eighths = patternById(st.pattern).pattern.length;
      const sIdx = beat < countIn ? -1 : (Math.floor(beat) % countIn) * 2 + (beat % 1 >= 0.5 ? 1 : 0);
      const si = sIdx % eighths;
      if (si !== lastStrum) { [...strumRow.children].forEach((d, i) => d.classList.toggle('on', i === si)); lastStrum = si; }
    }
  }

  function start() {
    const err = rebuild();
    if (err) { toast(err); return; }
    unlock().then(() => {
      if (!getContext()) { toast('Ljud stöds inte i den här webbläsaren.'); return; }
      if (!transport) {
        transport = new Transport(getContext(), { bpm: st.bpm, beatsPerBar: countIn, stepsPerBeat: 4 });
        transport.onStep(onStep);
        transport.onVisual(({ beat }) => paint(beat));
      }
      transport.ctx = getContext();
      transport.setBpm(st.bpm);
      transport.beatsPerBar = countIn;
      lastNow = null;
      transport.start(0.15);
      transport.ensureVisual();
      playing = true;
      practiceStart = performance.now();
      playBtn.textContent = '■ Stoppa';
      playBtn.classList.add('playing');
      el.classList.add('is-playing');
      if (st.progressionId) update((s) => { s.progressionsPlayed[st.progressionId] = Date.now(); });
      o.onStart?.();
    });
  }

  function stop() {
    if (!playing) return;
    transport?.stop();
    playing = false;
    playBtn.textContent = '▶ Spela';
    playBtn.classList.remove('playing');
    el.classList.remove('is-playing');
    display.classList.remove('soon');
    const sec = (performance.now() - practiceStart) / 1000;
    practiceAcc += sec;
    if (o.logPractice) addPracticeSeconds(sec);
    lastNow = null; paint(-countIn);
    o.onStop?.();
  }

  const err = rebuild();
  if (err) toast(err);
  renderSettings();
  if (o.autoStart) start();

  return {
    el,
    start, stop,
    get playing() { return playing; },
    get bpm() { return st.bpm; },
    get styleName() { return STYLES[band.styleId]?.name; },
    setBpm,
    destroy() { stop(); },
  };
}
