// Statistik: streak, minuter, kalender, One Minute Changes per par och rytmtempo.
import { h, select } from '../ui/dom.js';
import { getState } from '../storage.js';
import { streak, longestStreak, totalMinutes, monthGrid, lineChartSVG, omcSeries, rhythmSeries } from '../stats.js';
import { pairLabel } from '../chords.js';
import { patternById } from '../progressions.js';

const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];

export function statsView(root) {
  const s = getState();
  const now = new Date();
  let y = now.getFullYear(), m = now.getMonth();
  const cal = h('div', { class: 'calendar' });
  function renderCal() {
    const weeks = monthGrid(s, y, m);
    cal.replaceChildren(
      h('div', { class: 'row space' },
        h('button', { class: 'btn round', type: 'button', 'aria-label': 'Föregående månad', onclick: () => { m--; if (m < 0) { m = 11; y--; } renderCal(); } }, '‹'),
        h('b', {}, `${MONTHS[m]} ${y}`),
        h('button', { class: 'btn round', type: 'button', 'aria-label': 'Nästa månad', onclick: () => { m++; if (m > 11) { m = 0; y++; } renderCal(); } }, '›')),
      h('table', { class: 'cal-table' },
        h('thead', {}, h('tr', {}, ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'].map((d) => h('th', { scope: 'col' }, d)))),
        h('tbody', {}, weeks.map((w) => h('tr', {}, w.map((c) => {
          if (!c) return h('td', {});
          const min = Math.round(c.sec / 60);
          const lvl = min >= 20 ? 3 : min >= 10 ? 2 : min >= 5 || c.session ? 1 : 0;
          return h('td', { class: `cal-day l${lvl}`, title: `${c.key}: ${min} min` }, h('span', {}, String(c.day)), min ? h('small', {}, `${min}′`) : null);
        }))))));
  }
  renderCal();

  const pairsWithData = Object.keys(s.omc).filter((k) => s.omc[k].length);
  const omcBox = h('div');
  function renderOmc(key) {
    omcBox.innerHTML = key ? lineChartSVG(omcSeries(s, key).slice(-30), { target: s.settings.omcTarget, yLabel: `Byten per minut för ${pairLabel(key)}` }) : '';
  }
  const rhythmIds = Object.keys(s.rhythm).filter((k) => rhythmSeries(s, k).length);
  const rhythmBox = h('div');
  function renderRhythm(id) {
    rhythmBox.innerHTML = id ? lineChartSVG(rhythmSeries(s, id).slice(-30), { yLabel: `Högsta rena tempo för ${patternById(id).name}`, color: 'var(--accent2)' }) : '';
  }
  renderOmc(pairsWithData[0]); renderRhythm(rhythmIds[0]);

  root.replaceChildren(h('section', { class: 'view stats' },
    h('h1', {}, 'Statistik'),
    h('div', { class: 'stat-row' },
      h('div', { class: 'stat' }, h('b', {}, String(streak(s))), h('small', {}, 'dagar i rad')),
      h('div', { class: 'stat' }, h('b', {}, String(longestStreak(s))), h('small', {}, 'längsta streak')),
      h('div', { class: 'stat' }, h('b', {}, String(totalMinutes(s))), h('small', {}, 'minuter totalt')),
      h('div', { class: 'stat' }, h('b', {}, String(s.sessions.length)), h('small', {}, 'pass'))),
    h('div', { class: 'card' }, h('h2', {}, 'Kalender'), cal),
    h('div', { class: 'card' }, h('h2', {}, 'One Minute Changes'),
      pairsWithData.length ? [select(pairsWithData.map((k) => [k, pairLabel(k)]), pairsWithData[0], renderOmc, { 'aria-label': 'Ackordpar' }), omcBox]
        : h('p', { class: 'hint' }, 'Inga resultat än. Kör ett pass!')),
    h('div', { class: 'card' }, h('h2', {}, 'Rytm – högsta rena tempo'),
      rhythmIds.length ? [select(rhythmIds.map((k) => [k, patternById(k).name]), rhythmIds[0], renderRhythm, { 'aria-label': 'Slagmönster' }), rhythmBox]
        : h('p', { class: 'hint' }, 'Markera "Rent ✓" i rytmblocket så syns ditt tempo här.')),
    s.sessions.length ? h('div', { class: 'card' }, h('h2', {}, 'Senaste passen'),
      h('ul', { class: 'result-list' }, s.sessions.slice(-10).reverse().map((x) => h('li', {},
        h('span', {}, `${x.d}${x.type === 'quick' ? ' (snabb)' : ''}`), h('b', {}, `${Math.round(x.practicedSec / 60)} min`), h('small', {}, x.feeling || ''))))) : null));
}
