// YouTube IFrame Player API + synk av ackord mot videons tid, hastighet, A–B-loop och tap-synk.
import { h, toast, fmtTime } from './ui/dom.js';
import { parseChordSheet, buildSongTimeline, indexAtTime, chordChanges } from './chordsheet.js';
import { chordForName, chordSVG } from './chords.js';
import { getState, update, addPracticeSeconds } from './storage.js';

let apiPromise = null;

export function loadYouTubeAPI(timeoutMs = 12000) {
  if (globalThis.YT && globalThis.YT.Player) return Promise.resolve(globalThis.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const prev = globalThis.onYouTubeIframeAPIReady;
    globalThis.onYouTubeIframeAPIReady = () => { prev?.(); resolve(globalThis.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => { apiPromise = null; reject(new Error('offline')); };
    document.head.append(s);
    setTimeout(() => { if (!(globalThis.YT && globalThis.YT.Player)) { apiPromise = null; reject(new Error('timeout')); } }, timeoutMs);
  });
  return apiPromise;
}

/** Plocka ut video-id ur de vanligaste länkformaten. */
export function parseVideoId(input) {
  if (!input) return null;
  const s = String(input).trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\.|^m\.|^music\./, '');
    if (host === 'youtu.be') return u.pathname.slice(1, 12) || null;
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.searchParams.get('v')) return u.searchParams.get('v').slice(0, 11);
      const m = /^\/(?:embed|shorts|live|v)\/([\w-]{11})/.exec(u.pathname);
      if (m) return m[1];
    }
  } catch { /* inte en URL */ }
  return null;
}

const ERRORS = {
  2: 'Ogiltigt video-id. Kontrollera länken.',
  5: 'Videon kan inte spelas i den här spelaren.',
  100: 'Videon hittades inte (borttagen eller privat).',
  101: 'Ägaren tillåter inte att videon spelas inbäddad. Prova en annan video.',
  150: 'Ägaren tillåter inte att videon spelas inbäddad. Prova en annan video.',
  153: 'YouTube fick ingen giltig Referer (fel 153). Appen måste köras via https, t.ex. GitHub Pages – inte som en lokal fil.',
};

export function songTimeline(song) {
  const sheet = parseChordSheet(song.sheet || '');
  if (sheet.errors.length) return { sheet, items: [], sections: [] };
  const tl = buildSongTimeline(sheet, song.taps && song.taps.length ? song.taps : null);
  const off = song.offset || 0;
  if (off) {
    tl.items.forEach((it) => { it.t0 += off; it.t1 += off; });
    tl.sections.forEach((s) => { s.t0 += off; s.t1 += off; });
  }
  return { sheet, ...tl };
}

/** Komponent: spela en sparad låt med ackorden synkade. */
export function createSongPlayer(song, { logPractice = true } = {}) {
  let player = null, ready = false, raf = null, destroyed = false;
  let anchor = { media: 0, wall: 0, reported: -1 };
  let rate = 1, playing = false, loop = null, tapMode = null, playStart = 0, markedPlayed = false;
  let tl = songTimeline(song);

  const host = h('div', { class: 'yt-frame' }, h('div', { id: `yt-${Math.random().toString(36).slice(2)}` }));
  const msg = h('p', { class: 'hint yt-msg' }, 'Laddar YouTube …');
  const secEl = h('div', { class: 'section-name' });
  const nowEl = h('div', { class: 'chord-now' }, '–');
  const nowDiag = h('div', { class: 'chord-now-diagram' });
  const nextEl = h('div', { class: 'chord-next-name' }, '–');
  const nextIn = h('div', { class: 'chord-next-in' });
  const barFill = h('div', { class: 'change-bar-fill' });
  const timeEl = h('span', { class: 'yt-time' }, '0:00');
  const display = h('div', { class: 'player-display compact' }, secEl,
    h('div', { class: 'chord-pair' },
      h('div', { class: 'chord-now-wrap' }, h('div', { class: 'label' }, 'Nu'), nowEl, nowDiag),
      h('div', { class: 'chord-next-wrap' }, h('div', { class: 'label' }, 'Nästa'), nextEl, nextIn)),
    h('div', { class: 'change-bar' }, barFill));

  const playBtn = h('button', { class: 'btn primary big', type: 'button', onclick: () => { if (!ready) return; playing ? player.pauseVideo() : player.playVideo(); } }, '▶ Spela');
  const rateBtns = [0.5, 0.75, 1].map((r) => h('button', { class: `btn ${r === 1 ? 'primary' : ''}`, type: 'button', onclick: () => setRate(r) }, `${r}×`));
  const loopSel = h('select', { 'aria-label': 'Loop' });
  const loopInfo = h('small', { class: 'hint' });
  const tapPanel = h('div', { class: 'tap-panel', hidden: true });

  function fillLoopSelect() {
    loopSel.replaceChildren(h('option', { value: '' }, 'Ingen loop'),
      ...tl.sections.map((s, i) => h('option', { value: `s${i}` }, `${s.name} (${fmtTime(s.t0)}–${fmtTime(s.t1)})`)),
      h('option', { value: 'ab' }, 'Egen A–B'));
  }
  loopSel.addEventListener('change', () => {
    const v = loopSel.value;
    if (!v) loop = null;
    else if (v === 'ab') loop = loop && loop.custom ? loop : { a: currentTime(), b: null, custom: true };
    else { const s = tl.sections[+v.slice(1)]; loop = { a: s.t0, b: s.t1 }; if (ready) player.seekTo(s.t0, true); }
    renderLoopInfo();
  });
  function renderLoopInfo() {
    loopInfo.textContent = loop ? `Loop: ${fmtTime(loop.a)} → ${loop.b != null ? fmtTime(loop.b) : 'sätt B'}` : '';
  }

  const el = h('div', { class: 'song-player' },
    h('h2', { class: 'song-title' }, song.title || 'Namnlös låt'),
    host, msg, display,
    h('div', { class: 'player-controls wrap' },
      h('button', { class: 'btn round', type: 'button', 'aria-label': 'Bakåt 5 sekunder', onclick: () => seekRel(-5) }, '−5 s'),
      playBtn,
      h('button', { class: 'btn round', type: 'button', 'aria-label': 'Framåt 5 sekunder', onclick: () => seekRel(5) }, '+5 s'),
      timeEl),
    h('div', { class: 'row wrap' }, h('span', { class: 'field-label' }, 'Hastighet'), ...rateBtns),
    h('div', { class: 'row wrap' }, h('span', { class: 'field-label' }, 'Loop'), loopSel,
      h('button', { class: 'btn', type: 'button', onclick: () => { loop = { a: currentTime(), b: loop?.b ?? null, custom: true }; loopSel.value = 'ab'; renderLoopInfo(); } }, 'Sätt A'),
      h('button', { class: 'btn', type: 'button', onclick: () => { const t = currentTime(); loop = { a: loop?.a ?? 0, b: t, custom: true }; if (loop.b <= loop.a) loop.a = Math.max(0, t - 10); loopSel.value = 'ab'; renderLoopInfo(); } }, 'Sätt B'),
      loopInfo),
    h('div', { class: 'row wrap' }, h('span', { class: 'field-label' }, 'Synk'),
      h('button', { class: 'btn', type: 'button', onclick: () => nudge(-0.1) }, 'Ackorden tidigare'),
      h('button', { class: 'btn', type: 'button', onclick: () => nudge(0.1) }, 'Ackorden senare'),
      h('button', { class: 'btn', type: 'button', onclick: startTap }, '👆 Tap-läge')),
    tapPanel);

  fillLoopSelect();

  function nudge(d) {
    song.offset = Math.round(((song.offset || 0) + d) * 100) / 100;
    persist({ offset: song.offset });
    tl = songTimeline(song); fillLoopSelect();
    toast(`Förskjutning ${song.offset > 0 ? '+' : ''}${song.offset.toFixed(2)} s`);
  }

  function persist(patch) {
    update((s) => { const x = s.songs.find((y) => y.id === song.id); if (x) Object.assign(x, patch); });
  }

  function setRate(r) {
    rate = r;
    rateBtns.forEach((b) => b.classList.toggle('primary', b.textContent === `${r}×`));
    if (ready) { anchor = { media: currentTime(), wall: performance.now(), reported: anchor.reported }; player.setPlaybackRate(r); }
  }

  function seekRel(d) { if (!ready) return; const t = Math.max(0, currentTime() + d); player.seekTo(t, true); anchor = { media: t, wall: performance.now(), reported: -1 }; }

  /** Uppskattad mediatid: senast rapporterade tid + förfluten väggtid × hastighet. */
  function currentTime() {
    if (!ready) return 0;
    const reported = player.getCurrentTime?.() ?? 0;
    const now = performance.now();
    if (reported !== anchor.reported) anchor = { media: reported, wall: now, reported };
    if (!playing) return reported;
    const est = anchor.media + ((now - anchor.wall) / 1000) * rate;
    return Math.min(est, reported + 0.6);
  }

  let lastIdx = -2;
  function frame() {
    raf = requestAnimationFrame(frame);
    if (!ready) return;
    const t = currentTime();
    timeEl.textContent = fmtTime(t);
    if (loop && loop.b != null && playing && t >= loop.b) { player.seekTo(loop.a, true); anchor = { media: loop.a, wall: performance.now(), reported: -1 }; }
    const items = tl.items;
    if (!items.length) return;
    const i = indexAtTime(items, t);
    const spb = 60 / tl.sheet.bpm;
    if (i !== lastIdx) {
      lastIdx = i;
      const cur = i >= 0 ? items[i] : null;
      const nx = items[i + 1] || null;
      const curName = cur ? (cur.chord || 'N.C.') : '–';
      nowEl.textContent = curName;
      const c = chordForName(curName);
      nowDiag.innerHTML = c ? chordSVG(c, { hand: getState().settings.hand }) : '';
      nextEl.textContent = nx ? (nx.chord || 'N.C.') : '–';
      secEl.textContent = (cur || nx)?.section || '';
    }
    const cur = i >= 0 ? items[i] : null;
    const nxT = items[i + 1]?.t0;
    if (nxT != null) {
      const from = cur ? cur.t0 : Math.max(0, nxT - 4 * spb);
      const rem = nxT - t;
      barFill.style.transform = `scaleX(${Math.max(0, Math.min(1, (t - from) / (nxT - from)))})`;
      nextIn.textContent = `om ${Math.max(1, Math.ceil(rem / spb - 1e-6))} slag`;
      display.classList.toggle('soon', playing && rem <= spb);
    } else { nextIn.textContent = ''; barFill.style.transform = 'scaleX(1)'; display.classList.remove('soon'); }
    if (tapMode) renderTap();
  }

  // ---------- Tap-läge ----------
  function startTap() {
    if (!ready) { toast('Vänta tills videon har laddats.'); return; }
    const sheet = parseChordSheet(song.sheet || '');
    if (sheet.errors.length) { toast('Rätta ackordbladet först.'); return; }
    tapMode = { changes: chordChanges(sheet), taps: [] };
    tapPanel.hidden = false;
    player.seekTo(0, true); player.playVideo();
    renderTap(true);
  }
  function renderTap(force) {
    const { changes, taps } = tapMode;
    const nextChange = changes[taps.length];
    if (!force && tapPanel.dataset.n === String(taps.length)) return;
    tapPanel.dataset.n = String(taps.length);
    tapPanel.replaceChildren(
      h('p', {}, 'Tryck på den stora knappen varje gång ackordet byts (även på första ackordet).'),
      h('button', { class: 'btn primary tap-btn', type: 'button', onpointerdown: (e) => { e.preventDefault(); tap(); } },
        nextChange ? `TAP: ${nextChange.chord || 'N.C.'}` : 'Alla byten inspelade'),
      h('p', { class: 'hint' }, `${taps.length} av ${changes.length} byten`),
      h('div', { class: 'row center' },
        h('button', { class: 'btn', type: 'button', onclick: () => { taps.pop(); renderTap(true); } }, 'Ångra'),
        h('button', { class: 'btn primary', type: 'button', onclick: saveTap }, 'Spara'),
        h('button', { class: 'btn', type: 'button', onclick: () => { tapMode = null; tapPanel.hidden = true; } }, 'Avbryt')));
  }
  function tap() {
    if (!tapMode || tapMode.taps.length >= tapMode.changes.length) return;
    tapMode.taps.push(Math.round(currentTime() * 1000) / 1000);
    renderTap(true);
  }
  function saveTap() {
    const taps = tapMode.taps;
    tapMode = null; tapPanel.hidden = true;
    if (!taps.length) return;
    song.taps = taps; song.offset = 0;
    persist({ taps, offset: 0 });
    tl = songTimeline(song); fillLoopSelect(); lastIdx = -2;
    toast(`${taps.length} tidpunkter sparade.`);
  }

  // ---------- Start ----------
  if (location.protocol === 'file:') msg.textContent = ERRORS[153];
  loadYouTubeAPI().then((YT) => {
    if (destroyed) return;
    player = new YT.Player(host.firstChild.id, {
      videoId: song.videoId,
      width: '100%', height: '100%',
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin, enablejsapi: 1 },
      events: {
        onReady: () => { ready = true; msg.textContent = ''; setRate(rate); },
        onStateChange: (e) => {
          const was = playing;
          playing = e.data === YT.PlayerState.PLAYING;
          anchor = { media: player.getCurrentTime(), wall: performance.now(), reported: player.getCurrentTime() };
          playBtn.textContent = playing ? '⏸ Paus' : '▶ Spela';
          if (playing && !was) {
            playStart = performance.now();
            if (!markedPlayed) { markedPlayed = true; persist({ lastPlayed: Date.now() }); }
          }
          if (!playing && was && logPractice) addPracticeSeconds((performance.now() - playStart) / 1000);
        },
        onPlaybackRateChange: (e) => { rate = e.data; anchor = { media: player.getCurrentTime(), wall: performance.now(), reported: -1 }; },
        onError: (e) => { msg.textContent = ERRORS[e.data] || `YouTube-fel ${e.data}.`; },
      },
    });
    raf = requestAnimationFrame(frame);
  }).catch(() => {
    msg.textContent = 'YouTube kunde inte laddas. YouTube-läget kräver nätverk – resten av appen fungerar offline.';
  });

  function destroy() {
    destroyed = true;
    cancelAnimationFrame(raf);
    if (playing && logPractice) addPracticeSeconds((performance.now() - playStart) / 1000);
    try { player?.destroy(); } catch { /* */ }
  }
  return { el, destroy, pause: () => { try { player?.pauseVideo(); } catch { /* */ } } };
}
