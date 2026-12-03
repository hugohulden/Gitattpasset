// Startsidan.
import { h } from '../ui/dom.js';
import { getState } from '../storage.js';
import { unlock } from '../audio/engine.js';
import { streak, doneToday, totalMinutes } from '../stats.js';
import { activeChords, pickFocusSong, songProgress, songTempo, newChordsIn, songChordIds, songLadder, songCompleted } from '../session.js';
import { displayName } from '../chords.js';
import { chordRow } from '../components/songInfo.js';
import { interleavingNote } from './pass.js';

function pastReminder(time) {
  const [hh, mm] = (time || '18:00').split(':').map(Number);
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() >= hh * 60 + mm;
}

export function homeView(root) {
  const s = getState();
  const done = doneToday(s);
  const st = streak(s);
  const start = (quick) => () => { unlock(); location.hash = `#/pass${quick ? '?snabb=1' : ''}`; };
  const song = pickFocusSong(s);
  const pr = songProgress(s, song.id);
  const fresh = newChordsIn(s, song);
  const doneSongs = songLadder().filter((p) => songCompleted(s, p.id)).length;

  const reminder = done
    ? h('div', { class: 'banner ok', role: 'status' }, '✅ Dagens pass är gjort. Snyggt!')
    : h('div', { class: `banner ${pastReminder(s.settings.reminderTime) ? 'warn' : ''}`, role: 'status' },
      pastReminder(s.settings.reminderTime) ? `⏰ Dags att öva! Dagens pass är inte gjort än (påminnelse ${s.settings.reminderTime}).` : 'Dagens pass är inte gjort än.');

  root.replaceChildren(h('section', { class: 'view home' },
    h('header', { class: 'home-head' },
      h('div', {}, h('h1', {}, 'Gitarrpasset'), h('p', { class: 'hint' }, '20 minuter om dagen')),
      h('a', { class: 'btn round', href: '#/installningar', 'aria-label': 'Inställningar' }, '⚙️')),
    reminder,
    h('button', { class: 'btn primary huge', type: 'button', onclick: start(false) }, done ? '▶ Kör ett pass till (20 min)' : '▶ Starta dagens pass (20 min)'),
    h('button', { class: 'btn big wide', type: 'button', onclick: start(true) }, '⚡ Snabbpass (10 min)'),
    h('div', { class: 'stat-row' },
      h('div', { class: 'stat' }, h('b', {}, `${st}`), h('small', {}, st === 1 ? 'dag i rad' : 'dagar i rad')),
      h('div', { class: 'stat' }, h('b', {}, `${totalMinutes(s)}`), h('small', {}, 'minuter totalt')),
      h('div', { class: 'stat' }, h('b', {}, `${activeChords(s).length}`), h('small', {}, 'ackord'))),
    h('div', { class: 'card focus-song' },
      h('div', { class: 'eyebrow' }, '🎯 Veckans låt'),
      h('h2', {}, song.title), h('p', { class: 'hint' }, song.artist || ''),
      chordRow(songChordIds(song), { fresh }),
      h('div', { class: 'meter', role: 'meter', 'aria-label': 'Tempo mot originalet', 'aria-valuemin': '0', 'aria-valuemax': String(song.bpm), 'aria-valuenow': String(songTempo(s, song)) },
        h('div', { class: 'meter-fill', style: { width: `${Math.min(100, (songTempo(s, song) / song.bpm) * 100)}%` } })),
      h('p', { class: 'hint' }, `Du övar i ${songTempo(s, song)} BPM – originalet går i ${song.bpm} BPM. Klarat i originaltempo: ${pr?.reached || 0} av 2 pass.`),
      h('a', { class: 'btn', href: '#/pass' }, 'Se dagens plan och byt låt')),
    h('div', { class: 'card' },
      h('h2', {}, 'Dina ackord'),
      h('div', { class: 'chips' }, activeChords(s).map((id) => h('a', { class: 'chip', href: `#/ackord/${encodeURIComponent(id)}` }, displayName(id)))),
      h('p', { class: 'hint' }, `${doneSongs} ${doneSongs === 1 ? 'låt' : 'låtar'} klara av ${songLadder().length}. Nya grepp kommer med låtarna.`)),
    h('a', { class: 'card song-teaser', href: '#/spela/kanda' },
      h('b', {}, '⭐ Alla kända låtar'),
      h('small', { class: 'hint' }, 'Spela vilken låt du vill, när du vill.')),
    h('nav', { class: 'quick-links', 'aria-label': 'Genvägar' },
      h('a', { class: 'tile', href: '#/spela/metronom' }, h('span', { 'aria-hidden': 'true' }, '⏲️'), 'Metronom'),
      h('a', { class: 'tile', href: '#/spela/komp' }, h('span', { 'aria-hidden': 'true' }, '🥁'), 'Kompspår'),
      h('a', { class: 'tile', href: '#/spela/latar' }, h('span', { 'aria-hidden': 'true' }, '▶️'), 'Låtar'),
      h('a', { class: 'tile', href: '#/stam' }, h('span', { 'aria-hidden': 'true' }, '🎚️'), 'Stäm')),
    interleavingNote()));
}
