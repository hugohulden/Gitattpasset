import { test, assert } from './harness.js';
import { ksSynth } from '../js/audio/engine.js';
import { yin, GUITAR_STRINGS } from '../js/audio/tuner.js';

// Gitarrljudet (Karplus–Strong) ska vara rätt stämt: uppspelat med den angivna hastigheten
// ska tonen ligga inom ±2 cent för alla lösa strängar och några högre toner.
test('Syntgitarrens strängar är rent stämda (±2 cent)', () => {
  const sr = 48000;
  const freqs = [...GUITAR_STRINGS.map((s) => s.freq), 440, 659.25];
  for (const f of freqs) {
    const { data, rate } = ksSynth(f, sr, { seconds: 0.6 });
    const n = Math.floor((data.length - 2) / rate);
    const res = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i * rate; const k = Math.floor(x); res[i] = data[k] + (data[k + 1] - data[k]) * (x - k); }
    const r = yin(res.subarray(2048, 2048 + 4096), sr, {});
    const got = typeof r === 'number' ? r : r?.freq;
    assert(got, `ingen ton hittades för ${f} Hz`);
    const cents = 1200 * Math.log2(got / f);
    assert(Math.abs(cents) <= 2, `${f} Hz låter ${cents.toFixed(1)} cent fel`);
  }
});
