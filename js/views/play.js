// Fliken "Spela": metronom, ackordföljd utan komp, kompspår och byten-spår.
import { h, select, toast } from '../ui/dom.js';
import { getState, update, addPracticeSeconds } from '../storage.js';
import { unlock, getContext } from '../audio/engine.js';
import { Metronome, TapTempo, CLICK_SOUNDS } from '../audio/metronome.js';
import { METERS } from '../audio/scheduler.js';
import { createPlayer } from '../components/player.js';
import { CHORDS, displayName, chordById, chordForName } from '../chords.js';
import { activeChords, pickPairs, missingChords, availablePatterns } from '../session.js';
import { SONGS, progressionById, progressionChords, suggestedPattern, patternById } from '../progressions.js';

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
      tile('#/spela/kanda', '⭐', 'Kända låtar', 'Ackordföljder ur kända låtar som låses upp när du lär dig ackorden.'),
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
    { mode: 'band', progressionId: 'pop-g', bpm: 80, pattern: 'fyra-ned' });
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
    player = createPlayer({ pair: [chordById(a).name, chordById(b).name], mode: 'band', bpm: 70, pattern: 'fyra-ned', logPractice: true });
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

// ---------- Kända låtar ----------
export function knownSongsView(root) {
  const s = getState();
  const rows = SONGS.map((p) => ({ p, missing: missingChords(s, p) }))
    .sort((a, b) => a.missing.length - b.missing.length || maxLevel(a.p) - maxLevel(b.p));
  const ready = rows.filter((r) => !r.missing.length);
  const later = rows.filter((r) => r.missing.length);
  const item = ({ p, missing }) => h('li', {},
    h('a', { class: `song-link ${missing.length ? 'locked' : ''}`, href: `#/spela/kanda/${p.id}` },
      h('b', {}, `${missing.length ? '🔒 ' : ''}${p.title}`),
      h('small', {}, `${p.artist} · ${progressionChords(p).join(' ')}`),
      missing.length ? h('small', { class: 'missing' }, `Lär dig först: ${missing.join(', ')}`) : null));
  root.replaceChildren(h('section', { class: 'view' },
    h('h1', {}, 'Kända låtar'),
    h('p', { class: 'hint' }, 'Förenklade ackordföljder ur kända låtar – bara ackorden, ingen text. Nya låtar låses upp när du lär dig fler ackord, och de dyker också upp i passens musikblock.'),
    h('h2', { class: 'small-title' }, `Kan spelas nu (${ready.length})`),
    ready.length ? h('ul', { class: 'song-list' }, ready.map(item)) : h('p', { class: 'hint' }, 'Inga än – fortsätt med passen så låses de första upp snart.'),
    later.length ? [h('h2', { class: 'small-title' }, 'Låses upp senare'), h('ul', { class: 'song-list' }, later.map(item))] : null));
}

function maxLevel(p) {
  return Math.max(1, ...progressionChords(p).map((n) => chordForName(n)?.level || 6));
}

export function knownSongView(root, id) {
  const p = progressionById(id);
  if (!p) { root.replaceChildren(h('p', {}, 'Låten finns inte.')); return; }
  const missing = missingChords(getState(), p);
  const maxLvl = Math.max(...availablePatterns(getState()).map((x) => x.level));
  const pattern = p.strum || suggestedPattern(p, maxLvl);
  const hard = p.strum && patternById(p.strum).level > maxLvl;
  const player = createPlayer({ capo: p.capo || 0, patternKey: `song:${p.id}`, progressionId: p.id, bpm: p.bpm, style: p.style, mode: 'band', pattern, hearStrum: true, logPractice: true, lockProgression: true });
  root.replaceChildren(h('section', { class: 'view' },
    h('a', { class: 'btn', href: '#/spela/kanda' }, '← Kända låtar'),
    h('h1', {}, p.title), h('p', { class: 'hint' }, `${p.artist} · förenklad ackordföljd · originaltempo ca ${p.bpm} BPM – sänk gärna tempot i början.`),
    p.id.startsWith('l-wonderwall') ? h('p', { class: 'hint' }, 'Originalet spelas med capo på band 2. Utan capo låter det ett helt tonsteg lägre – sätt capo på band 2 om du spelar med inspelningen. G tas här med ring- och lillfinger på band 3 (320033).') : null,
    h('p', { class: 'hint' }, `Slagmönster: ${patternById(pattern).name}. Pilarna under ackordet visar när du slår ner och upp. Stämmer det inte med originalet? Ändra det under Inställningar → Ändra slagmönstret.`,
      hard ? ' Mönstret är svårt – sänk tempot, eller välj "Fyra nedslag" under Inställningar tills ackordbytena sitter.' : ''),
    patternById(pattern).tip ? h('p', { class: 'hint' }, h('b', {}, 'Tips: '), patternById(pattern).tip, ' Rutorna med streck under visar var.') : null,
    missing.length ? h('div', { class: 'banner warn' }, `Den här låten använder ${missing.join(', ')} som du inte övat än. Du kan prova ändå!`) : null,
    player.el,
    h('div', { class: 'card note' }, h('h3', {}, 'Spela med originalet'),
      h('p', {}, 'Lägg in låten under Låtar med en YouTube-länk så visas ackorden i takt med inspelningen. Ackordföljden fylls i åt dig – justera bpm och start (eller använd Tap-läget).'),
      h('a', { class: 'btn', href: `#/spela/latar/ny?fran=${p.id}` }, '▶️ Gör till YouTube-låt'))));
  return () => player.destroy();
}
