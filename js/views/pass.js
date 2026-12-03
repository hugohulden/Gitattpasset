// Dagens pass, byggt runt veckans låt.
// Översikt → (för varje steg: "Nästa steg"-skärm → steget) → sammanfattning.
import { h, fmtTime, fmtMinutes, toast } from '../ui/dom.js';
import { getState, update, dateKey, addPracticeSeconds, uid } from '../storage.js';
import {
  buildPlan, planSeconds, BLOCK_INFO, SessionClock, BlockRunner, recordRhythm, applyFeeling,
  previousOmc, pairScore, songLadder, songCompleted, newChordsIn, songChordIds, setFocusSong,
  songProgress, songTempo, recordSongRound, beatsDescription, pickFocusSong, chordSecure,
} from '../session.js';
import { unlock } from '../audio/engine.js';
import { keepAwake } from '../wakelock.js';
import { createTunerPanel } from '../components/tunerPanel.js';
import { createChordPerfect, createOmc } from '../components/practice.js';
import { createPlayer } from '../components/player.js';
import { songChart, chordRow, songPattern, strumPreview } from '../components/songInfo.js';
import { progressionById, parsedProgression } from '../progressions.js';
import { pairLabel, displayName, chordForName } from '../chords.js';
import { streak } from '../stats.js';

export function interleavingNote() {
  return h('details', { class: 'card note' },
    h('summary', {}, 'Varför är passet upplagt så här?'),
    h('p', {}, 'Allt i passet förbereder dig för en riktig låt: först greppen du inte kan, sedan just de byten som finns i låten, sedan låtens rytm – och sist hela låten. Varje steg är lite svårare än det förra.'),
    h('p', {}, 'Korta dagliga pass slår långa pass då och då. Tempot höjs bara när det sitter rent.'));
}

/** Varför appen valde låten, i klartext. */
function whyText(state, p) {
  const fresh = newChordsIn(state, p);
  if (state.focus?.manual) return 'Du valde den här låten själv.';
  if (fresh.length === 1) return `Vald för att den lär dig ett nytt grepp: ${displayName(fresh[0])}. Resten kan du redan.`;
  if (fresh.length > 1) return `Vald för att den lär dig nya grepp: ${fresh.map(displayName).join(' och ')}.`;
  return 'Du kan alla greppen – utmaningen är bytena, rytmen och att komma upp i originaltempo.';
}

export function passView(root, params) {
  const quick = params.get('snabb') === '1';
  let plan = null;
  let song = null;
  const clock = new SessionClock();
  let runner = null, comp = null, raf = null, finished = false, previewing = false, overtime = false;
  let rhythmResult = null;
  let tuner = null;
  const songRounds = [];
  let freshAtStart = [];
  const sessionT = Date.now();
  const hand = getState().settings.hand;

  function makePlan(songId = null) {
    const id = songId || pickFocusSong(getState()).id;
    update((s) => { if (s.focus?.songId !== id) setFocusSong(s, id, { manual: !!songId }); });
    plan = buildPlan(getState(), { quick, songId: id });
    song = progressionById(plan.songId);
    freshAtStart = newChordsIn(getState(), song);
  }

  // ---------- Översikt ----------
  function blockSummary(b) {
    if (b.type === 'grips') return `${b.chords.map(displayName).join(', ')} – ca 1 minut per grepp`;
    if (b.type === 'changes') return `${b.pairs.map(pairLabel).join(', ')} – 1 minut per par`;
    if (b.type === 'strum') return `${b.chord}, ${b.bpm} BPM`;
    if (b.type === 'slow') return `Hela följden i ${b.bpm} BPM`;
    if (b.type === 'song') return `Från ${b.bpm} BPM – originalet går i ${song.bpm} BPM`;
    return BLOCK_INFO[b.type].desc;
  }

  function songFacts(bpm) {
    const pat = songPattern(song);
    const sheet = parsedProgression(song);
    return h('ul', { class: 'facts' },
      h('li', {}, h('b', {}, 'Takt: '), `${sheet.meter} – ${beatsDescription(song)}`),
      h('li', {}, h('b', {}, 'Tempo: '), `${bpm} BPM (originalet ${song.bpm} BPM)`),
      pat ? h('li', {}, h('b', {}, 'Slagmönster: '), pat.name) : null);
  }

  function renderOverview() {
    const s = getState();
    const pr = songProgress(s, song.id);
    const fresh = newChordsIn(s, song);
    const tuneBox = h('div', { class: 'tune-box' });
    const chooser = h('div', { class: 'song-chooser', hidden: true });
    tuner?.destroy?.(); tuner = null;
    const pat = songPattern(song);
    root.replaceChildren(h('section', { class: 'view pass-intro' },
      h('h1', {}, quick ? 'Snabbpass – 10 min' : 'Dagens pass – 20 min'),
      h('div', { class: 'card focus-song' },
        h('div', { class: 'eyebrow' }, '🎯 Veckans låt'),
        h('h2', {}, song.title), h('p', { class: 'hint' }, song.artist || ''),
        h('p', {}, whyText(s, song)),
        chordRow(songChordIds(song), { fresh }),
        songFacts(songTempo(s, song)),
        pat ? strumPreview(pat, song) : null,
        h('details', { class: 'chart-details' }, h('summary', {}, 'Visa hela ackordschemat'), songChart(song)),
        h('div', { class: 'progress-line' },
          h('span', {}, `Klarat i originaltempo: ${pr?.reached || 0} av 2 pass`),
          pr?.best ? h('span', { class: 'hint' }, ` · bästa hittills ${pr.best} BPM`) : null),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn', type: 'button', onclick: () => { chooser.hidden = !chooser.hidden; if (!chooser.hidden) renderChooser(chooser); } }, '🔄 Byt låt'),
          h('button', { class: 'btn', type: 'button', onclick: () => {
            if (tuner) { tuner.destroy(); tuner = null; tuneBox.replaceChildren(); return; }
            unlock();
            tuner = createTunerPanel({ autoStart: true });
            tuneBox.replaceChildren(tuner.el, h('div', { class: 'row center' }, h('button', { class: 'btn', type: 'button', onclick: () => { tuner?.destroy(); tuner = null; tuneBox.replaceChildren(); } }, 'Stämd – stäng')));
          } }, '🎚️ Stäm gitarren'))),
      chooser, tuneBox,
      h('h2', {}, 'Så går passet till'),
      h('ol', { class: 'plan-list' }, plan.blocks.map((b) => h('li', {},
        h('span', { class: 'plan-icon', 'aria-hidden': 'true' }, BLOCK_INFO[b.type].icon),
        h('div', {}, h('b', {}, BLOCK_INFO[b.type].title), h('small', {}, blockSummary(b))),
        h('span', { class: 'plan-time' }, fmtTime(b.dur))))),
      !plan.blocks.some((b) => b.type === 'grips') && !quick ? h('p', { class: 'hint' }, 'Du kan alla greppen i låten, så vi hoppar över greppövningen och lägger tiden på låten.') : null,
      h('p', { class: 'hint' }, `Totalt ${fmtMinutes(planSeconds(plan))}. Före varje steg ser du vad som kommer, och du startar själv. När tiden är slut kan du spela vidare så länge du vill.`),
      h('button', { class: 'btn primary huge', type: 'button', onclick: begin }, '▶ Starta passet'),
      interleavingNote()));
  }

  function renderChooser(box) {
    const s = getState();
    box.replaceChildren(h('div', { class: 'card' },
      h('h3', {}, 'Välj låt'),
      h('p', { class: 'hint' }, 'Låtarna står i ordning från lättast till svårast.'),
      h('ul', { class: 'song-ladder' }, songLadder().map((p) => {
        const fresh = newChordsIn(s, p);
        const status = songCompleted(s, p.id) ? '✓ klar' : fresh.length ? `nytt: ${fresh.map(displayName).join(', ')}` : 'bara grepp du kan';
        return h('li', { class: p.id === song.id ? 'current' : '' },
          h('button', { class: 'btn ladder-btn', type: 'button', onclick: () => { makePlan(p.id); renderOverview(); window.scrollTo(0, 0); toast(`Veckans låt: ${p.title}`); } },
            h('b', {}, p.title), h('small', {}, `${songChordIds(p).map(displayName).join(' ')} · ${status}`)));
      }))));
  }

  // ---------- Körning ----------
  const titleEl = h('div', { class: 'pass-title' });
  const subEl = h('div', { class: 'pass-sub' });
  const timeEl = h('div', { class: 'pass-time', 'aria-live': 'off' });
  const totalFill = h('div', { class: 'pass-progress-fill' });
  const pauseBtn = h('button', { class: 'btn', type: 'button', onclick: togglePause }, '⏸ Paus');
  const nextBtn = h('button', { class: 'btn', type: 'button', onclick: () => goPreview() }, '⏭ Nästa steg');
  const addBtn = h('button', { class: 'btn', type: 'button', onclick: () => { runner.addTime(30); toast('+30 sekunder'); } }, '+30 s');
  const stage = h('div', { class: 'pass-stage' });
  const pausedBanner = h('div', { class: 'paused-banner', hidden: true }, 'Pausat');
  const controls = h('div', { class: 'pass-controls' }, pauseBtn, addBtn, nextBtn,
    h('button', { class: 'btn danger-ghost', type: 'button', onclick: () => { if (confirm('Avsluta passet nu? Det du gjort sparas.')) finish(); } }, 'Avsluta'));

  function begin() {
    tuner?.destroy?.(); tuner = null;
    unlock();
    keepAwake(true);
    runner = new BlockRunner(plan.blocks, clock);
    root.replaceChildren(h('section', { class: 'view pass-run' },
      h('header', { class: 'pass-header' }, h('div', {}, titleEl, subEl), timeEl),
      h('div', { class: 'pass-progress', 'aria-hidden': 'true' }, totalFill),
      pausedBanner, stage, controls));
    showPreview();
    raf = requestAnimationFrame(frame);
  }

  /** "Nästa steg": vad som kommer, med ackord, slag, mönster och tempo. Klockan står still. */
  function showPreview() {
    comp?.destroy?.(); comp = null;
    const b = runner.block;
    if (!b) { finish(); return; }
    previewing = true;
    clock.pause();
    controls.hidden = true;
    const info = BLOCK_INFO[b.type];
    titleEl.textContent = `Steg ${runner.index + 1} av ${runner.blocks.length}`;
    subEl.textContent = song.title;
    timeEl.textContent = fmtTime(b.dur);
    timeEl.classList.remove('ending', 'elapsed');
    const s = getState();
    let details = [];
    if (b.type === 'grips') {
      details = [h('p', {}, 'Du övar bara greppen i låten som du inte kan än. Sätt fingrarna ett i taget, slå an sträng för sträng och lyssna att allt klingar. Släpp helt och gör om.'),
        chordRow(b.chords, { fresh: b.chords })];
    } else if (b.type === 'changes') {
      details = [h('p', {}, `Du får ${b.pairs.length} ackordbyten ur låten, ett i taget. För varje: 5 sekunder att sätta första greppet, sedan 1 minut där du byter fram och tillbaka så många gånger du hinner. Räkna varje byte och skriv in antalet efteråt.`),
        h('ul', { class: 'pair-preview' }, b.pairs.map((k) => {
          const sc = pairScore(s, k);
          return h('li', {}, h('b', {}, pairLabel(k)), h('span', { class: 'hint' }, sc ? ` – förra gången ${sc.last} byten` : ' – första gången'),
            chordRow(k.split('|')));
        }))];
    } else if (b.type === 'strum') {
      const pat = songPattern(song);
      details = [h('p', {}, `Du håller bara ${b.chord} hela tiden och tränar högerhanden på låtens slagmönster. Pilarna visar när du slår ner (↓) och upp (↑). Handen rör sig hela tiden, även på pauserna (·). Det börjar med en takts inräkning.`),
        chordRow([chordForName(b.chord)?.id].filter(Boolean)),
        pat ? strumPreview(pat, song) : null,
        pat?.tip ? h('p', { class: 'hint' }, h('b', {}, 'Tips: '), pat.tip) : null,
        h('p', {}, h('b', {}, 'Tempo: '), `${b.bpm} BPM`)];
    } else if (b.type === 'slow' || b.type === 'song') {
      const pat = songPattern(song);
      details = [h('p', {}, b.type === 'slow'
        ? 'Nu sätter du ihop allt: hela ackordföljden med slagmönstret, men långsamt. Missar du ett byte – fortsätt slå och hoppa in igen på nästa etta.'
        : 'Hela låten med komp. Efter varje varv svarar du hur det gick: sitter det rent höjs tempot 5 BPM, ända upp till originaltempot.'),
        songFacts(b.bpm),
        chordRow(songChordIds(song)),
        pat ? strumPreview(pat, song) : null,
        songChart(song, { compact: true })];
    }
    stage.replaceChildren(h('div', { class: 'card next-step' },
      h('div', { class: 'eyebrow' }, 'Nästa steg'),
      h('h2', {}, `${info.icon} ${info.title}`),
      h('p', { class: 'hint' }, `${fmtMinutes(b.dur)}${b.auto === false ? ' (ungefär)' : ''}`),
      ...details,
      h('div', { class: 'row wrap center' },
        h('button', { class: 'btn primary huge', type: 'button', onclick: startBlock }, '▶ Starta steget'),
        h('button', { class: 'btn', type: 'button', onclick: () => { runner.skip(); showPreview(); } }, 'Hoppa över'))));
    window.scrollTo(0, 0);
  }

  function startBlock() {
    unlock();
    previewing = false;
    controls.hidden = false;
    runner.blockStart = clock.now();
    clock.resume();
    mountBlock();
  }

  function goPreview() {
    if (previewing) return;
    comp?.destroy?.(); comp = null;
    if (runner.index >= runner.blocks.length - 1) { runner.next(); finish(); return; }
    runner.next();
    showPreview();
  }

  const playerOpts = () => ({ capo: song.capo || 0, patternKey: `song:${song.id}`, pattern: song.strum || null, hearStrum: true, mode: 'band', style: song.style || 'rock', settingsOpen: false, autoStart: true });

  function mountBlock() {
    const b = runner.block;
    const info = BLOCK_INFO[b.type];
    titleEl.textContent = `${info.icon} ${info.title}`;
    subEl.textContent = `Steg ${runner.index + 1} av ${runner.blocks.length} · ${song.title}`;
    nextBtn.textContent = runner.index >= runner.blocks.length - 1 ? '🏁 Klar' : '⏭ Nästa steg';
    stage.replaceChildren();
    if (b.type === 'grips') {
      comp = createChordPerfect({ chords: b.chords, dur: b.dur, clock, hand });
      stage.append(h('p', { class: 'hint' }, 'Kvalitet före fart. Varje rent grepp bygger muskelminnet.'), comp.el);
    } else if (b.type === 'changes') {
      comp = createOmc({ pairs: b.pairs, clock, hand, restSec: getState().settings.omcRest, onDone: () => {
        stage.append(h('div', { class: 'row center' }, h('button', { class: 'btn primary big', type: 'button', onclick: () => goPreview() }, 'Vidare till nästa steg →')));
      } });
      stage.append(comp.el);
    } else if (b.type === 'strum') {
      const beats = parsedProgression(song).beatsPerBar || 4;
      const sheetText = `takt: ${parsedProgression(song).meter}\n${[b.chord, ...Array(beats - 1).fill('.')].join(' ')}`;
      const player = createPlayer({ ...playerOpts(), sheetText, lockProgression: true, bpm: b.bpm, mutes: { chords: true }, onBpm: (v) => { b.bpm = v; } });
      comp = player;
      const ratingRow = h('div', { class: 'rating' });
      const renderRating = () => ratingRow.replaceChildren(h('span', {}, `Sitter mönstret i ${b.bpm} BPM?`),
        ...[['clean', 'Ja ✓'], ['almost', 'Nästan'], ['no', 'Inte än']].map(([res, l]) => h('button', { class: `btn ${rhythmResult === res ? 'primary' : ''}`, type: 'button', onclick: () => {
          rhythmResult = res;
          if (song.strum) update((s) => recordRhythm(s, song.strum, b.bpm, res));
          toast(res === 'clean' ? 'Snyggt! Då kör vi hela följden.' : 'Fortsätt en stund till – tiden räcker.');
          renderRating();
        } }, l)));
      renderRating();
      stage.append(player.el, ratingRow);
    } else if (b.type === 'slow' || b.type === 'song') {
      const player = createPlayer({ ...playerOpts(), progressionId: song.id, lockProgression: true, bpm: b.bpm, onBpm: (v) => { b.bpm = v; } });
      comp = player;
      const ratingRow = h('div', { class: 'rating' });
      if (b.type === 'song') {
        const renderRating = () => ratingRow.replaceChildren(h('span', {}, `Hur gick varvet i ${player.bpm} BPM?`),
          ...[['clean', 'Rent ✓'], ['almost', 'Nästan'], ['no', 'Inte än']].map(([res, l]) => h('button', { class: 'btn', type: 'button', onclick: () => {
            const was = player.bpm;
            let nb = was;
            update((s) => { nb = recordSongRound(s, song, was, res); });
            songRounds.push({ bpm: was, result: res });
            if (nb !== was) player.setBpm(nb);
            toast(res === 'clean' ? (was >= song.bpm ? '🎉 Rent i originaltempo!' : `Snyggt! Upp till ${nb} BPM.`) : res === 'almost' ? 'Vi kör samma tempo ett varv till.' : `Vi sänker till ${nb} BPM.`);
            renderRating();
          } }, l)));
        renderRating();
      }
      stage.append(songChart(song, { compact: true }), player.el, b.type === 'song' ? ratingRow : h('p', { class: 'hint' }, 'Långsamt och jämnt. Tempot höjs i nästa steg.'));
    }
  }

  function showOvertimeCard() {
    overtime = true;
    runner.block.auto = false;
    const card = h('div', { class: 'card done-card' },
      h('h3', {}, `🎉 ${quick ? '10' : '20'} minuter klara!`),
      h('p', {}, 'Vill du fortsätta spela? Musiken fortsätter tills du avslutar.'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => { card.remove(); toast('Kör så länge du vill!'); } }, 'Fortsätt spela'),
        h('button', { class: 'btn', type: 'button', onclick: () => finish() }, 'Avsluta och se sammanfattning')));
    stage.prepend(card);
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    if (!runner || finished || previewing) return;
    const b = runner.block;
    if (!b) return;
    totalFill.style.transform = `scaleX(${Math.min(1, runner.totalElapsed() / runner.totalPlanned())})`;
    if (b.auto === false) {
      timeEl.textContent = overtime ? `+${fmtTime(runner.elapsed() - b.dur - b.extra)}` : fmtTime(runner.elapsed());
      timeEl.classList.add('elapsed');
      return;
    }
    const rem = runner.remaining();
    timeEl.textContent = fmtTime(rem);
    timeEl.classList.remove('elapsed');
    timeEl.classList.toggle('ending', rem <= 10);
    if (rem <= 0 && !clock.paused) {
      if (runner.index >= runner.blocks.length - 1) showOvertimeCard();
      else goPreview();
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

  function onHidden() { if (document.visibilityState === 'hidden' && runner && !clock.paused && !finished && !previewing) togglePause(); }
  document.addEventListener('visibilitychange', onHidden);

  // ---------- Sammanfattning ----------
  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    comp?.destroy?.(); comp = null;
    keepAwake(false);
    if (runner && !runner.done && !previewing) runner.next();
    const practiced = runner ? runner.totalElapsed() : 0;
    const blocks = runner ? runner.blocks.map((b) => ({ type: b.type, sec: Math.round(b.elapsed), skipped: b.skipped })) : [];
    const omc = collectOmc();
    const strumBlock = runner?.blocks.find((b) => b.type === 'strum');
    const songBlock = runner?.blocks.find((b) => b.type === 'song');
    const record = {
      id: uid(), d: dateKey(), t: sessionT, type: quick ? 'quick' : 'full',
      plannedSec: planSeconds(plan), practicedSec: Math.round(practiced), blocks, omc,
      rhythm: strumBlock && song.strum ? { pattern: song.strum, bpm: strumBlock.bpm, result: rhythmResult } : null,
      music: { kind: 'progression', id: song.id },
      song: { id: song.id, startBpm: plan.blocks.find((b) => b.type === 'song')?.bpm, endBpm: songBlock?.bpm, rounds: songRounds },
      feeling: null,
    };
    update((s) => {
      s.sessions.push(record);
      s.progressionsPlayed = { ...(s.progressionsPlayed || {}), [song.id]: Date.now() };
    });
    addPracticeSeconds(practiced);
    renderSummary(record);
  }

  function collectOmc() {
    const out = [];
    for (const [pair, rs] of Object.entries(getState().omc)) for (const r of rs) if (r.t >= sessionT) out.push({ pair, n: r.n });
    return out;
  }

  function renderSummary(record) {
    const s = getState();
    const prevSession = s.sessions.length > 1 ? s.sessions[s.sessions.length - 2] : null;
    const pr = songProgress(s, song.id);
    const done = songCompleted(s, song.id);
    // Om låten blev klar: välj nästa låt direkt så att den syns.
    let nextSong = null;
    if (done && s.focus?.songId === song.id) {
      update((st) => { st.focus = null; });
      nextSong = pickFocusSong(getState());
      update((st) => setFocusSong(st, nextSong.id));
    }
    const omcRows = record.omc.map((o) => {
      const prev = previousOmc(s, o.pair, sessionT);
      const diff = prev == null ? null : o.n - prev;
      return h('li', {}, h('span', {}, pairLabel(o.pair)), h('b', {}, `${o.n}`),
        h('span', { class: `diff ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}` }, diff == null ? 'ny' : diff > 0 ? `+${diff}` : diff === 0 ? '±0' : String(diff)));
    });
    const newlySecure = freshAtStart.filter((id) => chordSecure(s, id));
    const feelingHint = h('p', { class: 'hint' });
    const feelingRow = h('div', { class: 'feeling', role: 'group', 'aria-label': 'Hur kändes det?' },
      ...[['lätt', '😌 Lätt'], ['lagom', '🙂 Lagom'], ['svårt', '😅 Svårt']].map(([f, l]) => h('button', { class: 'btn big', type: 'button', onclick: (ev) => {
        update((st) => { applyFeeling(st, f); const ss = st.sessions.find((x) => x.id === record.id); if (ss) ss.feeling = f; });
        feelingRow.querySelectorAll('button').forEach((b) => b.classList.toggle('primary', b === ev.currentTarget));
        feelingHint.textContent = f === 'lätt' ? 'Toppen – säg till om du vill byta till en svårare låt under "Byt låt".' : f === 'svårt' ? 'Det är okej! Tempot sänks automatiskt om du svarar "Inte än" under låten.' : 'Perfekt nivå. Vi fortsätter så.';
      } }, l)));
    const startBpm = record.song.startBpm;
    const tempoNow = pr?.bpm ?? songTempo(s, song);
    root.replaceChildren(h('section', { class: 'view summary' },
      h('h1', {}, 'Bra jobbat! 🎉'),
      h('div', { class: 'stat-row' },
        h('div', { class: 'stat' }, h('b', {}, String(Math.round(record.practicedSec / 60))), h('small', {}, 'minuter idag')),
        h('div', { class: 'stat' }, h('b', {}, String(streak(s))), h('small', {}, 'dagar i rad')),
        prevSession ? h('div', { class: 'stat' }, h('b', {}, String(Math.round((prevSession.practicedSec || 0) / 60))), h('small', {}, 'min förra gången')) : null),
      h('div', { class: 'card' }, h('h3', {}, `🎶 ${song.title}`),
        h('p', {}, record.song.rounds.length
          ? `Du spelade ${record.song.rounds.length} varv och gick från ${startBpm} till ${record.song.endBpm} BPM. Originalet går i ${song.bpm} BPM.`
          : `Du övade låten i ${startBpm} BPM. Originalet går i ${song.bpm} BPM.`),
        done ? h('p', {}, h('b', {}, '🏆 Låten är klar! '), `Du har spelat den rent i originaltempo två olika dagar.`)
          : h('p', { class: 'hint' }, `Nästa pass börjar du i ${tempoNow} BPM. Klarat i originaltempo: ${pr?.reached || 0} av 2 pass.`)),
      nextSong ? h('div', { class: 'card unlock' }, h('h3', {}, `⭐ Nästa låt: ${nextSong.title}`),
        h('p', {}, whyText(getState(), nextSong)), chordRow(songChordIds(nextSong), { fresh: newChordsIn(getState(), nextSong) })) : null,
      newlySecure.length ? h('div', { class: 'card' }, h('h3', {}, '✋ Grepp som sitter'), h('p', {}, `${newlySecure.map(displayName).join(', ')} – du byter nu snabbt till och från ${newlySecure.length > 1 ? 'dem' : 'det'}.`)) : null,
      record.omc.length ? h('div', { class: 'card' }, h('h3', {}, '⏱️ Byten (per minut)'), h('ul', { class: 'result-list' }, omcRows)) : null,
      h('div', { class: 'card' }, h('h3', {}, 'Hur kändes det?'), feelingRow, feelingHint),
      h('a', { class: 'btn primary big', href: '#/' }, 'Klar')));
  }

  makePlan();
  renderOverview();

  return () => {
    document.removeEventListener('visibilitychange', onHidden);
    cancelAnimationFrame(raf);
    comp?.destroy?.();
    tuner?.destroy?.();
    keepAwake(false);
    if (runner && !finished && runner.totalElapsed() > 60) addPracticeSeconds(runner.totalElapsed());
  };
}
