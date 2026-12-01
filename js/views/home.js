// Startsidan.
import { h } from '../ui/dom.js';
import { getState } from '../storage.js';
import { unlock } from '../audio/engine.js';
import { streak, doneToday, totalMinutes } from '../stats.js';
import { activeChords, nextLockedChord, gatePairs, pairScore, isMaintenance, missingChords } from '../session.js';
import { SONGS } from '../progressions.js';
import { displayName, pairLabel, chordById } from '../chords.js';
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
  const start = (quick) => () => { unlock(); location.hash = `#/pass?start=1${quick ? '&snabb=1' : ''}`; };
  const next = nextLockedChord(s);
  const gate = gatePairs(s);
  const target = s.settings.omcUnlock;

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
    h('div', { class: 'card' },
      h('h2', {}, 'Dina ackord'),
      h('div', { class: 'chips' }, activeChords(s).map((id) => h('a', { class: 'chip', href: `#/ackord/${encodeURIComponent(id)}` }, displayName(id)))),
      next ? [
        h('p', { class: 'hint' }, `Nästa ackord (${displayName(next)}, nivå ${chordById(next).level}) låses upp när alla par nedan når ${target} byten/minut:`),
        h('ul', { class: 'gate-list' }, gate.map((k) => {
          const sc = pairScore(s, k); const v = sc ? sc.recentBest : 0;
          return h('li', {}, h('span', {}, pairLabel(k)),
            h('div', { class: 'meter', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(target), 'aria-valuenow': String(v), 'aria-label': pairLabel(k) },
              h('div', { class: 'meter-fill', style: { width: `${Math.min(100, (v / target) * 100)}%` } })),
            h('b', {}, isMaintenance(s, k) ? '✓' : `${v}`));
        })),
      ] : h('p', {}, 'Du har låst upp alla ackord i appen! 🎸')),
    h('a', { class: 'card song-teaser', href: '#/spela/kanda' },
      h('b', {}, `⭐ ${SONGS.filter((p) => !missingChords(s, p).length).length} kända låtar du kan spela`),
      h('small', { class: 'hint' }, (() => { const n = SONGS.find((p) => missingChords(s, p).length === 1); return n ? `Nästa: ${n.title} – lär dig ${missingChords(s, n)[0]}` : 'Se alla låtar'; })())),
    h('nav', { class: 'quick-links', 'aria-label': 'Genvägar' },
      h('a', { class: 'tile', href: '#/spela/metronom' }, h('span', { 'aria-hidden': 'true' }, '⏲️'), 'Metronom'),
      h('a', { class: 'tile', href: '#/spela/komp' }, h('span', { 'aria-hidden': 'true' }, '🥁'), 'Kompspår'),
      h('a', { class: 'tile', href: '#/spela/latar' }, h('span', { 'aria-hidden': 'true' }, '▶️'), 'Låtar'),
      h('a', { class: 'tile', href: '#/stam' }, h('span', { 'aria-hidden': 'true' }, '🎚️'), 'Stäm')),
    interleavingNote()));
}
