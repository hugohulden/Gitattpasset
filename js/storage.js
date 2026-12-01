// Lokal lagring i localStorage (med minnesreserv för node-tester och privat läge).
export const STORAGE_KEY = 'gitarrpasset:v1';
export const SCHEMA_VERSION = 1;

const memory = new Map();
const backend = {
  get(key) {
    try { if (globalThis.localStorage) return globalThis.localStorage.getItem(key); } catch { /* blockerad */ }
    return memory.has(key) ? memory.get(key) : null;
  },
  set(key, value) {
    try { if (globalThis.localStorage) { globalThis.localStorage.setItem(key, value); return true; } } catch { /* full/blockerad */ }
    memory.set(key, value);
    return false;
  },
};

export function defaultSettings() {
  return {
    hand: 'right',
    reminderTime: '18:00',
    // Sekunder per block
    blocks: { tune: 90, perfect: 150, omc: 240, rhythm: 240, music: 480 },
    quickBlocks: { tune: 60, perfect: 0, omc: 150, rhythm: 120, music: 270 },
    omcPairsFull: 3,
    omcPairsQuick: 2,
    omcTarget: 60,
    omcUnlock: 30,
    omcRest: 15,
    clickSound: 'tra',
    volume: 0.85,
    musicMode: 'band', // 'band' | 'metronome'
    bandStyle: 'rock',
  };
}

export function defaultState() {
  return {
    version: SCHEMA_VERSION,
    created: Date.now(),
    onboarded: false,
    settings: defaultSettings(),
    chords: { known: [], unlocked: [], unlockedAt: {}, mine: [] },
    omc: {},      // { 'A|D': [{ d:'2026-12-01', t: ms, n: 34 }] }
    rhythm: {},   // { patternId: { bpm, best, history:[{ d, bpm, result }] } }
    sessions: [], // genomförda pass
    log: {},      // { 'YYYY-MM-DD': sekunder övning }
    adapt: { feeling: 'lagom', tempoBias: 0 },
    songs: [],
    progressionsPlayed: {}, // id -> ms
  };
}

function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }

function mergeDefaults(def, val) {
  if (!isObj(val)) return def;
  const out = { ...def };
  for (const [k, v] of Object.entries(val)) {
    out[k] = isObj(def[k]) && isObj(v) ? mergeDefaults(def[k], v) : v;
  }
  return out;
}

export function migrate(raw) {
  const s = mergeDefaults(defaultState(), raw || {});
  s.version = SCHEMA_VERSION;
  return s;
}

let state = null;
const listeners = new Set();

export function load() {
  const raw = backend.get(STORAGE_KEY);
  let parsed = null;
  if (raw) { try { parsed = JSON.parse(raw); } catch { parsed = null; } }
  state = migrate(parsed);
  return state;
}

export function getState() { return state || load(); }

export function save() {
  backend.set(STORAGE_KEY, JSON.stringify(getState()));
  for (const fn of listeners) { try { fn(state); } catch (e) { console.error(e); } }
}

/** Kör en mutation på tillståndet och spara. */
export function update(mutator) {
  const s = getState();
  mutator(s);
  save();
  return s;
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function exportJSON() {
  return JSON.stringify({ app: 'gitarrpasset', exported: new Date().toISOString(), data: getState() }, null, 2);
}

export function importJSON(text) {
  const obj = JSON.parse(text);
  const data = obj && obj.app === 'gitarrpasset' ? obj.data : obj;
  if (!isObj(data) || !isObj(data.settings)) throw new Error('Filen ser inte ut som en Gitarrpasset-export.');
  state = migrate(data);
  save();
  return state;
}

export function resetAll() { state = defaultState(); save(); return state; }

/** Ersätt tillståndet (används av tester). */
export function _setState(s) { state = migrate(s); }

// ---- Datumhjälp (lokal tid) ----
export function dateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addPracticeSeconds(sec, d = new Date()) {
  if (!(sec > 0)) return;
  update((s) => { const k = dateKey(d); s.log[k] = Math.round((s.log[k] || 0) + sec); });
}

export function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
