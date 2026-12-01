// Ackordbibliotek och ackordsidor.
import { h, toast } from '../ui/dom.js';
import { getState, update } from '../storage.js';
import { CHORDS, LEVELS, chordById, chordSVG, displayName, pairLabel, TUNING, STRING_NAMES } from '../chords.js';
import { activeChords, activePairs, pairScore, isMaintenance, unlockChord, nextLockedChord } from '../session.js';
import { playChordReference } from '../components/practice.js';

export function chordLibraryView(root) {
  const s = getState();
  const act = new Set(activeChords(s));
  const next = nextLockedChord(s);
  root.replaceChildren(h('section', { class: 'view' },
    h('h1', {}, 'Ackord'),
    h('p', { class: 'hint' }, 'Ackorden låses upp i ordning när du klarar 30 byten per minut på din nivå. Du kan också låsa upp ett ackord själv.'),
    ...LEVELS.map((L) => h('div', { class: 'level' },
      h('h2', { class: 'small-title' }, `${L.title}: ${L.desc}`),
      h('div', { class: 'chord-grid' }, CHORDS.filter((c) => c.level === L.n).map((c) => {
        const status = s.chords.known.includes(c.id) ? 'Kan' : act.has(c.id) ? 'Övar' : c.id === next ? 'Nästa' : 'Låst';
        return h('a', { class: `chord-card ${act.has(c.id) ? '' : 'locked'}`, href: `#/ackord/${encodeURIComponent(c.id)}` },
          h('div', { html: chordSVG(c, { hand: s.settings.hand }) }),
          h('b', {}, displayName(c.id)), h('small', {}, status));
      }))))));
}

export function chordDetailView(root, id) {
  const c = chordById(id);
  if (!c) { root.replaceChildren(h('p', {}, 'Okänt ackord.')); return; }
  const render = () => {
    const s = getState();
    const active = activeChords(s).includes(c.id);
    const mine = s.chords.mine.includes(c.id);
    const pairs = activePairs(s, { min: 0 }).filter((k) => k.split('|').includes(c.id));
    const strings = c.frets.map((f, i) => f < 0 ? `${STRING_NAMES[i]}: dämpad` : f === 0 ? `${STRING_NAMES[i]}: öppen` : `${STRING_NAMES[i]}: band ${f}, finger ${c.fingers[i]}`);
    root.replaceChildren(h('section', { class: 'view chord-detail' },
      h('a', { class: 'btn', href: '#/ackord' }, '← Alla ackord'),
      h('h1', {}, displayName(c.id)),
      h('div', { class: 'chord-detail-main' },
        h('div', { class: 'big-diagram', html: chordSVG(c, { hand: s.settings.hand }) }),
        h('div', {},
          h('p', {}, h('b', {}, `Nivå ${c.level}. `), active ? 'Det här ackordet ingår i dina övningar.' : 'Låst – ännu inte med i passen.'),
          h('h3', {}, 'Vanliga fel'),
          h('p', {}, c.tips),
          h('details', {}, h('summary', {}, 'Grepp i text'), h('ul', {}, strings.map((t) => h('li', {}, t)))))),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn big', type: 'button', onclick: () => playChordReference(c.id) }, '🔊 Spela referens'),
        mine
          ? h('button', { class: 'btn big', type: 'button', onclick: () => { update((st) => { st.chords.mine = st.chords.mine.filter((x) => x !== c.id); }); render(); } }, '✓ I mina övningar')
          : h('button', { class: 'btn primary big', type: 'button', onclick: () => {
            update((st) => { if (!activeChords(st).includes(c.id)) unlockChord(st, c.id); st.chords.mine.push(c.id); });
            toast(`${displayName(c.id)} är med i dina övningar.`); render();
          } }, active ? '+ Lägg till i mina övningar' : '🔓 Lås upp och lägg till i mina övningar')),
      pairs.length ? h('div', { class: 'card' }, h('h3', {}, 'Dina par med det här ackordet'),
        h('ul', { class: 'result-list' }, pairs.map((k) => { const sc = pairScore(s, k); return h('li', {}, h('span', {}, pairLabel(k)), h('b', {}, sc ? `${sc.last} senast` : '–'), h('small', {}, isMaintenance(s, k) ? 'underhåll' : sc ? `bästa ${sc.best}` : 'ej övat')); }))) : null));
  };
  render();
}
