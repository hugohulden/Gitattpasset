// Dagens pass: guidad sekvens av block med nedräkning, 3-2-1-övergångar, paus, hoppa över och +30 s.
import { h, fmtTime, fmtMinutes, toast } from '../ui/dom.js';
import { getState, update, dateKey, addPracticeSeconds, uid } from '../storage.js';
import {
  buildPlan, planSeconds, BLOCK_INFO, SessionClock, BlockRunner, recordRhythm, applyFeeling,
  previousOmc, checkUnlock, unlockChord, activePairs, pairScore, songsUnlockedBy, availablePatterns,
} from '../session.js';
import { unlock, getContext, signal } from '../audio/engine.js';
import { keepAwake } from '../wakelock.js';
import { createTunerPanel } from '../components/tunerPanel.js';
import { createChordPerfect, createOmc } from '../components/practice.js';
import { createPlayer } from '../components/player.js';
import { createSongPlayer } from '../youtube.js';
import { progressionById, patternById, changesTrackSheet, suggestedPattern } from '../progressions.js';
import { pairLabel, displayName, chordById } from '../chords.js';
import { streak } from '../stats.js';

export function interleavingNote() {
  return h('details', { class: 'card note' },
    h('summary', {}, 'Varför hoppar passet mellan olika saker?'),
    h('p', {}, 'Passet blandar ackordpar, rytm och musik i stället för att nöta en sak i taget. Det kallas ',
      h('b', {}, 'interleaving'), '. Det känns ofta svårare och rörigare medan du övar – men forskningen visar att du minns och kan det bättre dagen efter.'),
    h('p', {}, 'Så om det känns som att det går trögt: det är ett tecken på att hjärnan jobbar. Korta dagliga pass slår långa pass då och då.'));
}

export function passView(root, params) {
  const quick = params.get('snabb') === '1';
  const state = getState();
  const plan = buildPlan(state, { quick });
  const clock = new SessionClock();
  let runner = null, comp = null, raf = null, transition = null, finished = false;
  let rhythmResult = null;
  const sessionT = Date.now();
  const hand = state.settings.hand;

  // ---------- Intro ----------
  function blockSummary(b) {
    if (b.type === 'perfect') return b.chords.map(displayName).join(' och ');
    if (b.type === 'omc') return b.pairs.map(pairLabel).join(', ');
    if (b.type === 'rhythm') return `${patternById(b.pattern).name}, ${b.bpm} BPM`;
    if (b.type === 'music') return b.music.kind === 'progression' ? progressionById(b.music.id).title : `Byten-spår ${pairLabel(b.music.pair)}`;
    return BLOCK_INFO[b.type].desc;
  }
  function renderIntro() {
    root.replaceChildren(h('section', { class: 'view pass-intro' },
      h('h1', {}, quick ? 'Snabbpass (10 min)' : 'Dagens pass (20 min)'),
      h('ol', { class: 'plan-list' }, plan.blocks.map((b) => h('li', {},
        h('span', { class: 'plan-icon', 'aria-hidden': 'true' }, BLOCK_INFO[b.type].icon),
        h('div', {}, h('b', {}, BLOCK_INFO[b.type].title), h('small', {}, blockSummary(b))),
        h('span', { class: 'plan-time' }, fmtTime(b.dur))))),
      h('p', { class: 'hint' }, `Totalt ${fmtMinutes(planSeconds(plan))}. Ställ telefonen på notstället – texten är stor.`),
      h('button', { class: 'btn primary huge', type: 'button', onclick: begin }, '▶ Starta'),
      interleavingNote()));
  }

  // ---------- Körning ----------
  const titleEl = h('div', { class: 'pass-title' });
  const subEl = h('div', { class: 'pass-sub' });
  const timeEl = h('div', { class: 'pass-time', 'aria-live': 'off' });
  const totalFill = h('div', { class: 'pass-progress-fill' });
  const pauseBtn = h('button', { class: 'btn', type: 'button', onclick: togglePause }, '⏸ Paus');
  const skipBtn = h('button', { class: 'btn', type: 'button', onclick: skip }, '⏭ Hoppa över');
  const addBtn = h('button', { class: 'btn', type: 'button', onclick: () => { runner.addTime(30); toast('+30 sekunder'); } }, '+30 s');
  const stage = h('div', { class: 'pass-stage' });
  const overlay = h('div', { class: 'pass-overlay', hidden: true });
  const pausedBanner = h('div', { class: 'paused-banner', hidden: true }, 'Pausat');

  function begin() {
    unlock();
    keepAwake(true);
    clock.start();
    runner = new BlockRunner(plan.blocks, clock);
    root.replaceChildren(h('section', { class: 'view pass-run' },
      h('header', { class: 'pass-header' },
        h('div', {}, titleEl, subEl), timeEl),
      h('div', { class: 'pass-progress', 'aria-hidden': 'true' }, totalFill),
      pausedBanner, stage, overlay,
      h('div', { class: 'pass-controls' }, pauseBtn, addBtn, skipBtn,
        h('button', { class: 'btn danger-ghost', type: 'button', onclick: () => { if (confirm('Avsluta passet nu? Det du gjort sparas.')) finish(); } }, 'Avsluta'))));
    mountBlock();
    raf = requestAnimationFrame(frame);
  }

  function mountBlock() {
    comp?.destroy?.();
    comp = null;
    const b = runner.block;
    if (!b) { finish(); return; }
    titleEl.textContent = `${BLOCK_INFO[b.type].icon} ${BLOCK_INFO[b.type].title}`;
    subEl.textContent = `Block ${runner.index + 1} av ${runner.blocks.length}`;
    stage.replaceChildren();
    if (b.type === 'tune') {
      comp = createTunerPanel({ autoStart: true });
      stage.append(comp.el, nextHint());
    } else if (b.type === 'perfect') {
      comp = createChordPerfect({ chords: b.chords, dur: b.dur, clock, hand });
      stage.append(h('p', { class: 'hint' }, 'Kvalitet före fart. Varje rent ackord bygger muskelminnet.'), comp.el);
    } else if (b.type === 'omc') {
      comp = createOmc({ pairs: b.pairs, clock, hand, restSec: getState().settings.omcRest, onDone: () => {
        stage.append(h('div', { class: 'row center' }, h('button', { class: 'btn primary big', type: 'button', onclick: () => startTransition() }, 'Vidare →')));
        setTimeout(() => { if (runner.block === b && !transition) startTransition(); }, 4000);
      } });
      stage.append(comp.el);
    } else if (b.type === 'rhythm') {
      mountRhythm(b, false);
    } else if (b.type === 'music') {
      mountMusic(b);
    }
  }

  function nextHint() {
    return h('div', { class: 'row center' }, h('button', { class: 'btn', type: 'button', onclick: () => startTransition() }, 'Stämd – vidare →'));
  }

  function rhythmSheet(pattern) {
    // Ett välbekant par så att fokus ligger på högerhanden.
    const meter = patternById(pattern).meter;
    const pairs = activePairs(getState());
    const best = pairs.map((k) => ({ k, s: pairScore(getState(), k)?.avg ?? 0 })).sort((a, b) => b.s - a.s)[0];
    const [a, c] = (best?.k || 'A|D').split('|').map((id) => chordById(id).name);
    return changesTrackSheet(a, c, 2, meter);
  }

  function mountRhythm(b, drums) {
    comp?.destroy?.();
    const player = createPlayer({
      sheetText: rhythmSheet(b.pattern), lockProgression: true, bpm: b.bpm, pattern: b.pattern,
      mode: drums ? 'band' : 'metronome', click: !drums, style: patternById(b.pattern).meter === '3/4' ? 'vals' : (patternById(b.pattern).swing ? 'shuffle' : 'rock'),
      mutes: drums ? { bass: true, chords: true } : undefined,
      autoStart: true, onBpm: (v) => { b.bpm = v; },
    });
    const rate = (result, label) => h('button', { class: `btn ${rhythmResult === result ? 'primary' : ''}`, type: 'button', onclick: () => {
      rhythmResult = result;
      update((s) => recordRhythm(s, b.pattern, b.bpm, result));
      toast(result === 'clean' ? 'Snyggt! Nästa gång +5 BPM.' : result === 'almost' ? 'Samma tempo nästa gång.' : 'Vi sänker tempot lite nästa gång.');
      mountRhythmRating();
    } }, label);
    const ratingRow = h('div', { class: 'rating' });
    function mountRhythmRating() {
      ratingRow.replaceChildren(h('span', {}, `Satt det rent i ${b.bpm} BPM?`), rate('clean', 'Rent ✓'), rate('almost', 'Nästan'), rate('no', 'Inte än'));
    }
    mountRhythmRating();
    comp = player;
    stage.replaceChildren(
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'Ljud' },
        h('button', { class: `btn ${drums ? '' : 'primary'}`, type: 'button', onclick: () => mountRhythm(b, false) }, 'Metronom'),
        h('button', { class: `btn ${drums ? 'primary' : ''}`, type: 'button', onclick: () => mountRhythm(b, true) }, 'Trummor')),
      h('p', { class: 'hint' }, `${patternById(b.pattern).name}. Rytm före fart: höj tempot först när det sitter rent. Handen rör sig hela tiden, även på pauserna (·).`),
      player.el, ratingRow);
  }

  function mountMusic(b) {
    const m = b.music;
    const opts = m.kind === 'progression'
      ? { progressionId: m.id, bpm: m.bpm, style: m.style }
      : { pair: m.pair.split('|').map((id) => chordById(id).name), bpm: m.bpm, style: m.style };
    const prog = m.kind === 'progression' ? progressionById(m.id) : null;
    const maxLvl = Math.max(...availablePatterns(getState()).map((x) => x.level));
    const player = createPlayer({ ...opts, pattern: prog ? suggestedPattern(prog, maxLvl) : 'fyra-ned', autoStart: true, settingsOpen: false });
    comp = player;
    const songs = getState().songs;
    stage.replaceChildren(
      h('p', { class: 'hint' }, 'Halva passet är musik. Håll igång handen även om du missar ett byte – hoppa in igen på nästa etta.'),
      player.el,
      songs.length ? h('details', { class: 'card' }, h('summary', {}, 'Spela till en sparad låt i stället'),
        h('div', { class: 'song-pick' }, songs.map((s) => h('button', { class: 'btn', type: 'button', onclick: () => {
          comp?.destroy?.();
          const sp = createSongPlayer(s, { logPractice: false });
          comp = sp;
          stage.replaceChildren(sp.el);
        } }, s.title || 'Namnlös låt')))) : null);
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    if (!runner || finished) return;
    const b = runner.block;
    if (!b) return;
    const total = runner.totalPlanned();
    totalFill.style.transform = `scaleX(${Math.min(1, runner.totalElapsed() / total)})`;
    if (transition) { renderTransition(); return; }
    if (b.auto === false) {
      timeEl.textContent = fmtTime(runner.elapsed());
      timeEl.classList.add('elapsed');
      if (runner.remaining() <= 0 && !b._warned) { b._warned = true; }
    } else {
      const rem = runner.remaining();
      timeEl.textContent = fmtTime(rem);
      timeEl.classList.remove('elapsed');
      timeEl.classList.toggle('ending', rem <= 10);
      if (rem <= 0 && !clock.paused) startTransition();
    }
  }

  function startTransition() {
    if (transition || !runner.block) return;
    const nextBlock = runner.blocks[runner.index + 1];
    comp?.destroy?.();
    comp = null;
    if (!nextBlock) { runner.next(); finish(); return; }
    transition = { start: clock.now(), next: nextBlock, last: null };
    const ctx = getContext();
    if (ctx) {
      // Signalerna schemaläggs på ljudklockan.
      const t = ctx.currentTime + 0.05;
      signal('end', t); signal('count', t + 1); signal('count', t + 2); signal('go', t + 3);
    }
    overlay.hidden = false;
  }

  function renderTransition() {
    const e = (clock.now() - transition.start) / 1000;
    const n = 3 - Math.floor(e);
    if (n !== transition.last) {
      transition.last = n;
      overlay.replaceChildren(h('div', { class: 'overlay-box' },
        h('div', { class: 'overlay-next' }, 'Nästa: ', h('b', {}, `${BLOCK_INFO[transition.next.type].icon} ${BLOCK_INFO[transition.next.type].title}`)),
        h('div', { class: 'overlay-count' }, n > 0 ? String(n) : 'Kör!')));
    }
    timeEl.textContent = fmtTime(transition.next.dur);
    if (e >= 3.4) {
      transition = null;
      overlay.hidden = true;
      runner.next();
      mountBlock();
    }
  }

  function togglePause() {
    if (clock.paused) {
      clock.resume();
      pauseBtn.textContent = '⏸ Paus';
      pausedBanner.hidden = true;
      unlock();
    } else {
      clock.pause();
      comp?.pause?.();
      comp?.stop?.();
      pauseBtn.textContent = '▶ Fortsätt';
      pausedBanner.hidden = false;
    }
  }

  function skip() {
    if (transition) { transition.start -= 10000; return; }
    comp?.destroy?.(); comp = null;
    runner.skip();
    mountBlock();
  }

  function onHidden() { if (document.visibilityState === 'hidden' && runner && !clock.paused && !finished) togglePause(); }
  document.addEventListener('visibilitychange', onHidden);

  // ---------- Sammanfattning ----------
  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    comp?.destroy?.(); comp = null;
    keepAwake(false);
    if (runner && !runner.done) runner.next();
    const practiced = runner ? runner.totalElapsed() : 0;
    const blocks = runner ? runner.blocks.map((b) => ({ type: b.type, sec: Math.round(b.elapsed), skipped: b.skipped })) : [];
    const omc = collectOmc();
    const rhythmBlock = runner?.blocks.find((b) => b.type === 'rhythm');
    const record = {
      id: uid(), d: dateKey(), t: sessionT, type: quick ? 'quick' : 'full',
      plannedSec: planSeconds(plan), practicedSec: Math.round(practiced), blocks, omc,
      rhythm: rhythmBlock ? { pattern: rhythmBlock.pattern, bpm: rhythmBlock.bpm, result: rhythmResult } : null,
      music: runner?.blocks.find((b) => b.type === 'music')?.music || null, feeling: null,
    };
    update((s) => { s.sessions.push(record); });
    addPracticeSeconds(practiced);
    let unlocked = null;
    const next = checkUnlock(getState());
    if (next) { update((s) => unlockChord(s, next)); unlocked = next; }
    renderSummary(record, unlocked);
  }

  function collectOmc() {
    const out = [];
    for (const [pair, rs] of Object.entries(getState().omc)) for (const r of rs) if (r.t >= sessionT) out.push({ pair, n: r.n });
    return out;
  }

  function renderSummary(record, unlocked) {
    const s = getState();
    const prevSession = s.sessions.length > 1 ? s.sessions[s.sessions.length - 2] : null;
    const omcRows = record.omc.map((o) => {
      const prev = previousOmc(s, o.pair, sessionT);
      const diff = prev == null ? null : o.n - prev;
      return h('li', {}, h('span', {}, pairLabel(o.pair)), h('b', {}, `${o.n}`),
        h('span', { class: `diff ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}` }, diff == null ? 'ny' : diff > 0 ? `+${diff}` : diff === 0 ? '±0' : String(diff)));
    });
    const rhythmEl = h('div', { class: 'card' });
    function renderRhythm() {
      const r = record.rhythm;
      if (!r) { rhythmEl.hidden = true; return; }
      const prevR = prevSession?.rhythm?.pattern === r.pattern ? prevSession.rhythm : null;
      rhythmEl.replaceChildren(h('h3', {}, '🥁 Rytm'),
        h('p', {}, `${patternById(r.pattern).name} i ${r.bpm} BPM${prevR ? ` (förra gången ${prevR.bpm} BPM)` : ''}.`),
        r.result ? h('p', { class: 'hint' }, r.result === 'clean' ? 'Satt rent – nästa gång går vi upp 5 BPM.' : r.result === 'almost' ? 'Nästan – samma tempo nästa gång.' : 'Vi sänker tempot lite nästa gång.')
          : h('div', { class: 'rating' }, h('span', {}, 'Satt det rent?'),
            ...[['clean', 'Rent ✓'], ['almost', 'Nästan'], ['no', 'Inte än']].map(([res, l]) => h('button', { class: 'btn', type: 'button', onclick: () => {
              r.result = res;
              update((st) => { recordRhythm(st, r.pattern, r.bpm, res); const ss = st.sessions.find((x) => x.id === record.id); if (ss) ss.rhythm = { ...r }; });
              renderRhythm();
            } }, l))));
    }
    renderRhythm();
    const feelingRow = h('div', { class: 'feeling', role: 'group', 'aria-label': 'Hur kändes det?' },
      ...[['lätt', '😌 Lätt'], ['lagom', '🙂 Lagom'], ['svårt', '😅 Svårt']].map(([f, l]) => h('button', { class: 'btn big', type: 'button', onclick: (ev) => {
        update((st) => { applyFeeling(st, f); const ss = st.sessions.find((x) => x.id === record.id); if (ss) ss.feeling = f; });
        feelingRow.querySelectorAll('button').forEach((b) => b.classList.toggle('primary', b === ev.currentTarget));
        feelingHint.textContent = f === 'lätt' ? 'Då höjer vi tempot lite och tar in nyare ackord i morgon.' : f === 'svårt' ? 'Då tar vi det lite lugnare i morgon – lägre tempo och mer bekanta ackord.' : 'Perfekt nivå. Vi fortsätter så.';
      } }, l)));
    const feelingHint = h('p', { class: 'hint' });
    root.replaceChildren(h('section', { class: 'view summary' },
      h('h1', {}, 'Bra jobbat! 🎉'),
      h('div', { class: 'stat-row' },
        h('div', { class: 'stat' }, h('b', {}, String(Math.round(record.practicedSec / 60))), h('small', {}, 'minuter idag')),
        h('div', { class: 'stat' }, h('b', {}, String(streak(s))), h('small', {}, 'dagar i rad')),
        prevSession ? h('div', { class: 'stat' }, h('b', {}, String(Math.round((prevSession.practicedSec || 0) / 60))), h('small', {}, 'min förra gången')) : null),
      unlocked ? h('div', { class: 'card unlock' }, h('h3', {}, `🔓 Nytt ackord: ${displayName(unlocked)}`), h('p', {}, 'Alla par på din nivå har nått 30 byten per minut. Det nya ackordet kommer med i morgondagens pass.'),
        songsUnlockedBy(s, unlocked).length ? h('p', {}, `⭐ Nya låtar du kan spela: ${songsUnlockedBy(s, unlocked).map((p) => p.title).join(', ')}`) : null, h('a', { class: 'btn', href: `#/ackord/${encodeURIComponent(unlocked)}` }, 'Titta på ackordet')) : null,
      record.omc.length ? h('div', { class: 'card' }, h('h3', {}, '⏱️ One Minute Changes'), h('ul', { class: 'result-list' }, omcRows)) : null,
      rhythmEl,
      h('div', { class: 'card' }, h('h3', {}, 'Hur kändes det?'), feelingRow, feelingHint),
      h('a', { class: 'btn primary big', href: '#/' }, 'Klar')));
  }

  renderIntro();
  if (params.get('start') === '1') begin();

  return () => {
    document.removeEventListener('visibilitychange', onHidden);
    cancelAnimationFrame(raf);
    comp?.destroy?.();
    keepAwake(false);
    if (runner && !finished && runner.totalElapsed() > 60) {
      // Lämnar man mitt i ett pass sparas övningstiden ändå.
      addPracticeSeconds(runner.totalElapsed());
    }
  };
}
