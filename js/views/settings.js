// Inställningar, export/import och onboarding.
import { h, select, toast, field } from '../ui/dom.js';
import { getState, update, exportJSON, importJSON, resetAll } from '../storage.js';
import { BLOCK_INFO, placeAfterOnboarding } from '../session.js';
import { CHORDS, LEVELS, chordSVG, displayName } from '../chords.js';
import { CLICK_SOUNDS } from '../audio/metronome.js';
import { checkForUpdate, installedVersion, UPDATE_MESSAGES } from '../update.js';

const BLOCK_KEYS = ['tune', 'perfect', 'omc', 'rhythm', 'music'];

function minutesInput(val, onChange, label) {
  const inp = h('input', { type: 'number', min: '0', max: '30', step: '0.5', value: String(val / 60), inputmode: 'decimal', 'aria-label': label });
  inp.addEventListener('change', () => { const v = parseFloat(inp.value.replace(',', '.')); if (v >= 0) onChange(Math.round(v * 60)); });
  return inp;
}

export function settingsView(root, params) {
  let showPasteFromRoute = null;
  const render = () => {
    const s = getState();
    const set = s.settings;
    const total = (b) => Math.round(BLOCK_KEYS.reduce((a, k) => a + b[k], 0) / 60 * 10) / 10;
    const blockTable = (key, title) => h('div', { class: 'card' },
      h('h2', {}, `${title} (${total(set[key])} min)`),
      h('div', { class: 'block-settings' }, BLOCK_KEYS.map((k) => field(`${BLOCK_INFO[k].icon} ${BLOCK_INFO[k].title} (min)`,
        minutesInput(set[key][k], (v) => { update((st) => { st.settings[key][k] = v; }); render(); }, `${title}: ${BLOCK_INFO[k].title} i minuter`)))));
    const fileInput = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { importJSON(await f.text()); toast('Data importerad.'); render(); } catch (err) { toast(`Kunde inte importera: ${err.message}`); }
    } });
    // Flytta data mellan t.ex. förhandsvisningen och hemskärmsappen: kopiera/klistra in text.
    const transferBox = h('div', { class: 'transfer' });
    const showCopy = async () => {
      const text = exportJSON();
      const ta = h('textarea', { class: 'transfer-text', readonly: true, rows: 5, 'aria-label': 'All data som text' });
      ta.value = text;
      ta.addEventListener('focus', () => ta.select());
      let copied = false;
      try { await navigator.clipboard.writeText(text); copied = true; } catch { /* t.ex. blockerat i inbäddad vy */ }
      transferBox.replaceChildren(
        h('p', { class: 'hint' }, copied ? '✅ Kopierat! Öppna appen där du vill ha datan, gå till Inställningar → 📥 Klistra in data.'
          : 'Markera all text i rutan (tryck i rutan → Markera alla → Kopiera). Öppna sedan appen där du vill ha datan och välj Inställningar → 📥 Klistra in data.'),
        ta,
        h('button', { class: 'btn', type: 'button', onclick: () => { ta.focus(); ta.select(); try { document.execCommand('copy'); toast('Kopierat.'); } catch { /* */ } } }, 'Markera och kopiera'));
      if (!copied) { ta.focus(); ta.select(); }
    };
    const showPaste = () => {
      const ta = h('textarea', { class: 'transfer-text', rows: 5, placeholder: 'Klistra in texten här', 'aria-label': 'Klistra in data' });
      transferBox.replaceChildren(
        h('p', { class: 'hint' }, 'Klistra in texten du kopierade. Obs! Det ersätter allt som finns i appen nu.'),
        ta,
        h('div', { class: 'row wrap' },
          navigator.clipboard?.readText ? h('button', { class: 'btn', type: 'button', onclick: async () => { try { ta.value = await navigator.clipboard.readText(); } catch { toast('Tryck länge i rutan och välj Klistra in.'); } } }, 'Klistra in från urklipp') : null,
          h('button', { class: 'btn primary', type: 'button', onclick: () => {
            const txt = ta.value.trim();
            if (!txt) { toast('Rutan är tom.'); return; }
            try { importJSON(txt); toast('Data inläst! 🎉'); location.hash = '#/'; } catch (err) { toast(`Kunde inte läsa in: ${err.message}`); }
          } }, 'Läs in datan')));
      ta.focus();
    };
    showPasteFromRoute = () => { showPaste(); transferBox.scrollIntoView({ block: 'center' }); };
    const versionText = h('span', {}, 'Installerad version: …');
    installedVersion().then((v) => { versionText.textContent = v ? `Installerad version: ${v}` : 'Ingen offlineversion installerad i den här webbläsaren.'; });
    root.replaceChildren(h('section', { class: 'view settings' },
      h('h1', {}, 'Inställningar'),
      h('div', { class: 'card' }, h('h2', {}, 'Allmänt'),
        field('Dominerande hand (spegelvänder ackorddiagrammen)', select([['right', 'Högerhänt'], ['left', 'Vänsterhänt']], set.hand, (v) => update((st) => { st.settings.hand = v; }))),
        field('Påminnelsetid', h('input', { type: 'time', value: set.reminderTime, onchange: (e) => update((st) => { st.settings.reminderTime = e.target.value; }) }), 'Visas på startsidan om dagens pass inte är gjort.'),
        field('Metronomljud', select(CLICK_SOUNDS.map((c) => [c.id, c.label]), set.clickSound, (v) => update((st) => { st.settings.clickSound = v; })))),
      blockTable('blocks', 'Dagens pass'),
      blockTable('quickBlocks', 'Snabbpass'),
      h('div', { class: 'card' }, h('h2', {}, 'One Minute Changes'),
        field('Antal par i dagens pass', select([[2, '2'], [3, '3'], [4, '4']], set.omcPairsFull, (v) => update((st) => { st.settings.omcPairsFull = +v; }))),
        field('Antal par i snabbpass', select([[1, '1'], [2, '2'], [3, '3']], set.omcPairsQuick, (v) => update((st) => { st.settings.omcPairsQuick = +v; }))),
        field('Vila mellan paren (sekunder)', select([[0, 'Ingen'], [10, '10'], [15, '15'], [20, '20'], [30, '30']], set.omcRest, (v) => update((st) => { st.settings.omcRest = +v; }))),
        field('Mål (byten/minut) för underhåll', select([[40, '40'], [50, '50'], [60, '60'], [70, '70']], set.omcTarget, (v) => update((st) => { st.settings.omcTarget = +v; }))),
        field('Gräns för att låsa upp nästa ackord', select([[20, '20'], [25, '25'], [30, '30'], [35, '35'], [40, '40']], set.omcUnlock, (v) => update((st) => { st.settings.omcUnlock = +v; })))),
      h('div', { class: 'card' }, h('h2', {}, 'Uppdatering'),
        h('p', { class: 'hint' }, versionText),
        h('button', { class: 'btn', type: 'button', onclick: async (e) => {
          const btn = e.currentTarget; btn.disabled = true; btn.textContent = '⏳ Söker …';
          const res = await checkForUpdate();
          toast(UPDATE_MESSAGES[res], 4000);
          if (res === 'no-sw') { setTimeout(() => location.reload(), 800); return; }
          if (res !== 'updated') { btn.disabled = false; btn.textContent = '🔄 Sök efter uppdatering'; }
        } }, '🔄 Sök efter uppdatering')),
      h('div', { class: 'card' }, h('h2', {}, 'Data'),
        h('p', { class: 'hint' }, 'Allt sparas bara i den här webbläsaren. Exportera en säkerhetskopia ibland.'),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn', type: 'button', onclick: () => {
            const blob = new Blob([exportJSON()], { type: 'application/json' });
            const a = h('a', { href: URL.createObjectURL(blob), download: `gitarrpasset-${new Date().toISOString().slice(0, 10)}.json` });
            document.body.append(a); a.click(); a.remove();
          } }, '⬇️ Exportera JSON'),
          h('button', { class: 'btn', type: 'button', onclick: () => fileInput.click() }, '⬆️ Importera JSON'), fileInput,
          h('button', { class: 'btn', type: 'button', onclick: () => showCopy() }, '📋 Kopiera all data'),
          h('button', { class: 'btn', type: 'button', onclick: () => showPaste() }, '📥 Klistra in data')),
        transferBox,
        h('div', { class: 'row wrap' },
          h('a', { class: 'btn', href: '#/onboarding' }, 'Gör om introduktionen'),
          h('button', { class: 'btn danger-ghost', type: 'button', onclick: () => { if (confirm('Radera ALL data? Det går inte att ångra.')) { resetAll(); location.hash = '#/onboarding'; } } }, 'Radera allt'))),
      h('p', { class: 'hint' }, 'Gitarrpasset bygger på idéer från JustinGuitars nybörjarkurs (Chord Perfect, One Minute Changes) och på forskning om motorisk inlärning. Appen är fristående och inte kopplad till JustinGuitar.')));
  };
  render();
  if (params?.get?.('flytta')) showPasteFromRoute();
}

export function onboardingView(root) {
  const s = getState();
  const known = new Set(s.chords.known);
  let hand = s.settings.hand;
  let reminder = s.settings.reminderTime;
  let step = 0;
  const render = () => {
    let body;
    if (step === 0) {
      body = [
        h('h1', {}, 'Välkommen till Gitarrpasset 🎸'),
        h('p', { class: 'hint' }, 'Har du redan övat i appen någon annanstans? ', h('a', { href: '#/installningar?flytta=1' }, 'Flytta över din data'), ' i stället för att börja om.'),
        h('p', {}, '20 minuters strukturerad övning om dagen: stämning, rena ackord, snabba ackordbyten, rytm – och mycket musik.'),
        h('h2', {}, 'Vilka ackord kan du redan?'),
        h('p', { class: 'hint' }, 'Kryssa i ackord som du kan ta rent, även om bytena är långsamma.'),
        ...LEVELS.map((L) => h('fieldset', { class: 'level-set' }, h('legend', {}, `${L.title}: ${L.desc}`),
          h('div', { class: 'check-grid' }, CHORDS.filter((c) => c.level === L.n).map((c) => h('label', { class: `check-chord ${known.has(c.id) ? 'on' : ''}` },
            h('input', { type: 'checkbox', checked: known.has(c.id), onchange: (e) => { e.target.checked ? known.add(c.id) : known.delete(c.id); e.target.parentElement.classList.toggle('on', e.target.checked); } }),
            h('span', { class: 'check-name' }, displayName(c.id)),
            h('span', { class: 'check-diagram', 'aria-hidden': 'true', html: chordSVG(c, { hand: s.settings.hand }) })))))),
      ];
    } else if (step === 1) {
      const demo = h('div', { class: 'demo-diagram', html: chordSVG(CHORDS.find((c) => c.id === 'C'), { hand }) });
      body = [
        h('h1', {}, 'Vilken hand slår du an med?'),
        h('div', { class: 'segmented' },
          ...[['right', 'Höger (vanligast)'], ['left', 'Vänster']].map(([v, l]) => h('button', { class: `btn big ${hand === v ? 'primary' : ''}`, type: 'button', onclick: () => { hand = v; render(); } }, l))),
        h('p', { class: 'hint' }, 'Ackorddiagrammen visas som om du tittar på gitarrhalsen framifrån. Vänsterhänta får dem spegelvända.'),
        demo,
      ];
    } else {
      body = [
        h('h1', {}, 'När vill du öva?'),
        h('p', {}, 'Välj en tid. Startsidan påminner dig om dagens pass inte är gjort efter den tiden.'),
        h('input', { type: 'time', value: reminder, class: 'big-time', 'aria-label': 'Påminnelsetid', onchange: (e) => { reminder = e.target.value; } }),
        h('p', { class: 'hint' }, 'Tips: lägg appen på hemskärmen (Dela → Lägg till på hemskärmen) så startar den i helskärm och fungerar offline.'),
      ];
    }
    root.replaceChildren(h('section', { class: 'view onboarding' }, ...body,
      h('div', { class: 'row space' },
        step > 0 ? h('button', { class: 'btn big', type: 'button', onclick: () => { step--; render(); } }, '← Tillbaka') : h('span'),
        h('button', { class: 'btn primary big', type: 'button', onclick: () => {
          if (step < 2) { step++; render(); return; }
          update((st) => {
            placeAfterOnboarding(st, [...known]);
            st.settings.hand = hand; st.settings.reminderTime = reminder; st.onboarded = true;
          });
          location.hash = '#/';
        } }, step < 2 ? 'Nästa →' : 'Klar – börja öva!'))));
  };
  render();
}
