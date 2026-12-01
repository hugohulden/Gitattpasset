// Låtbibliotek (YouTube): lista, redigera och spela.
import { h, toast, fmtTime } from '../ui/dom.js';
import { getState, update, uid } from '../storage.js';
import { parseChordSheet, chordChanges } from '../chordsheet.js';
import { parseVideoId, createSongPlayer } from '../youtube.js';
import { progressionById } from '../progressions.js';

const TEMPLATE = `bpm: 96
start: 0          # sekunder till första slaget
takt: 4/4
[Vers] G . . . | D . . . | Em . . . | C . . .
[Refräng] C . D . | G . Em . | C . D . | G . . .
[Vers]
[Refräng]`;

function fmtDate(ms) {
  if (!ms) return 'aldrig spelad';
  return new Date(ms).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function songListView(root) {
  const songs = [...getState().songs].sort((a, b) => (b.lastPlayed || b.created || 0) - (a.lastPlayed || a.created || 0));
  root.replaceChildren(h('section', { class: 'view' },
    h('h1', {}, 'Låtar'),
    h('p', { class: 'hint' }, 'Klistra in en YouTube-länk och skriv själv in låtens ackord. Appen visar rätt ackord i takt med videon. Inga låttexter eller ackordblad följer med appen – du fyller i allt själv.'),
    h('a', { class: 'btn primary big wide', href: '#/spela/latar/ny' }, '+ Ny låt'),
    songs.length ? h('ul', { class: 'song-list' }, songs.map((s) => h('li', {},
      h('a', { class: 'song-link', href: `#/spela/latar/${s.id}` }, h('b', {}, s.title || 'Namnlös låt'), h('small', {}, `Senast spelad: ${fmtDate(s.lastPlayed)}`)),
      h('a', { class: 'btn round', href: `#/spela/latar/${s.id}/redigera`, 'aria-label': `Redigera ${s.title}` }, '✏️'))))
      : h('p', { class: 'empty' }, 'Inga låtar än.')));
}

export function songEditView(root, id, params = new URLSearchParams()) {
  const existing = id ? getState().songs.find((s) => s.id === id) : null;
  if (id && !existing) { root.replaceChildren(h('p', {}, 'Låten finns inte.')); return; }
  const from = params.get('fran') ? progressionById(params.get('fran')) : null;
  const fromSheet = from ? `bpm: ${from.bpm}\nstart: 0          # sekunder till första slaget – justera!\n${from.sheet}` : null;
  const song = existing ? { ...existing } : { id: uid(), title: from ? `${from.title} – ${from.artist}` : '', url: '', videoId: '', sheet: fromSheet || TEMPLATE, taps: null, offset: 0, created: Date.now(), lastPlayed: null };
  const title = h('input', { type: 'text', value: song.title, placeholder: 'Låtens namn', 'aria-label': 'Titel' });
  const url = h('input', { type: 'url', value: song.url, placeholder: 'https://www.youtube.com/watch?v=…', 'aria-label': 'YouTube-länk', inputmode: 'url' });
  const urlMsg = h('small', { class: 'hint' });
  const sheet = h('textarea', { rows: 10, class: 'mono', spellcheck: 'false', 'aria-label': 'Ackordblad' }, song.sheet);
  const sheetMsg = h('div', { class: 'parse-result', 'aria-live': 'polite' });
  const tapInfo = h('div', { class: 'row wrap' });

  function checkUrl() {
    const v = parseVideoId(url.value);
    urlMsg.textContent = url.value && !v ? 'Hittar inget video-id i länken.' : v ? `Video-id: ${v}` : '';
    return v;
  }
  function checkSheet() {
    const p = parseChordSheet(sheet.value);
    const ch = p.errors.length ? [] : chordChanges(p);
    sheetMsg.replaceChildren(
      ...p.errors.map((e) => h('div', { class: 'err' }, `Rad ${e.line}: ${e.msg}`)),
      ...p.warnings.map((w) => h('div', { class: 'warn' }, `Rad ${w.line}: ${w.msg}`)),
      p.errors.length ? null : h('div', { class: 'ok' },
        `✓ ${p.bpm} BPM, ${p.meter}, ${p.sections.length} sektioner, ${ch.length} ackordbyten, ca ${fmtTime(p.start + p.totalBeats * 60 / p.bpm)} lång.`));
    return p;
  }
  function renderTaps() {
    tapInfo.replaceChildren(song.taps && song.taps.length
      ? [h('span', {}, `Tap-synk: ${song.taps.length} tidpunkter sparade (används i stället för BPM-räkning).`),
        h('button', { class: 'btn', type: 'button', onclick: () => { song.taps = null; renderTaps(); } }, 'Rensa tap-synk')]
      : h('small', { class: 'hint' }, 'Tips: låtar utan stadigt tempo kan synkas med Tap-läget när du spelar låten.'));
  }
  url.addEventListener('input', checkUrl);
  sheet.addEventListener('input', checkSheet);
  checkUrl(); checkSheet(); renderTaps();

  function save() {
    const vid = checkUrl();
    const p = checkSheet();
    if (!vid) { toast('Lägg in en giltig YouTube-länk.'); return; }
    if (p.errors.length) { toast('Rätta felen i ackordbladet först.'); return; }
    const out = { ...song, title: title.value.trim() || p.title || 'Namnlös låt', url: url.value.trim(), videoId: vid, sheet: sheet.value };
    if (existing && existing.sheet !== out.sheet && out.taps) {
      const n = chordChanges(p).length;
      if (n !== out.taps.length && !confirm('Ackordbladet har ändrats. Den sparade tap-synken kanske inte stämmer längre. Behålla den ändå?')) out.taps = null;
    }
    update((s) => {
      const i = s.songs.findIndex((x) => x.id === out.id);
      if (i >= 0) s.songs[i] = out; else s.songs.push(out);
    });
    location.hash = `#/spela/latar/${out.id}`;
  }

  root.replaceChildren(h('section', { class: 'view' },
    h('h1', {}, existing ? 'Redigera låt' : 'Ny låt'),
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Titel'), title),
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'YouTube-länk'), url, urlMsg),
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Ackord'), sheet), sheetMsg,
    h('details', { class: 'card note' }, h('summary', {}, 'Så skriver du ackorden'),
      h('ul', {},
        h('li', {}, h('code', {}, 'bpm: 96'), ' – låtens tempo.'),
        h('li', {}, h('code', {}, 'start: 4.2'), ' – sekunder in i videon där första slaget kommer.'),
        h('li', {}, h('code', {}, 'takt: 4/4'), ' – taktart.'),
        h('li', {}, h('code', {}, '[Vers] G . . . | D . . .'), ' – ett ackord eller en punkt per slag, ', h('code', {}, '|'), ' = taktstreck.'),
        h('li', {}, 'En ensam ', h('code', {}, '[Vers]'), ' på en rad upprepar en sektion du redan skrivit.'),
        h('li', {}, h('code', {}, '%'), ' upprepar förra takten, ', h('code', {}, 'x2'), ' sist på en rad upprepar raden, ', h('code', {}, 'N.C.'), ' = inget ackord.'),
        h('li', {}, h('code', {}, '#'), ' börjar en kommentar.'))),
    tapInfo,
    h('div', { class: 'row' },
      h('button', { class: 'btn primary big', type: 'button', onclick: save }, 'Spara'),
      existing ? h('button', { class: 'btn danger-ghost', type: 'button', onclick: () => {
        if (!confirm(`Ta bort "${existing.title}"?`)) return;
        update((s) => { s.songs = s.songs.filter((x) => x.id !== existing.id); });
        location.hash = '#/spela/latar';
      } }, 'Ta bort') : null)));
}

export function songPlayView(root, id) {
  const song = getState().songs.find((s) => s.id === id);
  if (!song) { root.replaceChildren(h('section', { class: 'view' }, h('p', {}, 'Låten finns inte.'), h('a', { class: 'btn', href: '#/spela/latar' }, 'Till låtlistan'))); return; }
  const p = createSongPlayer(song);
  root.replaceChildren(h('section', { class: 'view' },
    h('div', { class: 'row space' }, h('a', { class: 'btn', href: '#/spela/latar' }, '← Låtar'), h('a', { class: 'btn', href: `#/spela/latar/${song.id}/redigera` }, '✏️ Redigera')),
    p.el));
  return () => p.destroy();
}
