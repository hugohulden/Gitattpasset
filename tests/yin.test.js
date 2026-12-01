import { test, assert, assertClose } from './harness.js';
import { yin, centsBetween, nearestString } from '../js/audio/tuner.js';

const SR = 48000;
const FREQS = [82.41, 110, 146.83, 196, 246.94, 329.63];

function sine(f, n = 4096, sr = SR, amp = 0.5) {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) b[i] = amp * Math.sin(2 * Math.PI * f * i / sr);
  return b;
}
function saw(f, n = 4096, sr = SR, amp = 0.4) {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) { const ph = (f * i / sr) % 1; b[i] = amp * (2 * ph - 1); }
  return b;
}
// Gitarrlik: grundton + starka övertoner (andra övertonen starkare än grundtonen) + lite brus.
function guitarLike(f, n = 4096, sr = SR) {
  const b = new Float32Array(n);
  const amps = [0.5, 0.9, 0.6, 0.4, 0.3, 0.2];
  let seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  for (let i = 0; i < n; i++) {
    let v = 0;
    amps.forEach((a, k) => { v += a * Math.sin(2 * Math.PI * f * (k + 1) * i / sr + k); });
    b[i] = v * 0.2 + rnd() * 0.02;
  }
  return b;
}

for (const f of FREQS) {
  test(`YIN sinus ${f} Hz (±1 cent)`, () => {
    const r = yin(sine(f), SR, { minFreq: 65 });
    assert(r, 'ingen ton hittades');
    assertClose(centsBetween(r.freq, f), 0, 1, `${r.freq.toFixed(3)} Hz:`);
  });
  test(`YIN sågtand ${f} Hz (±2 cent)`, () => {
    const r = yin(saw(f), SR, { minFreq: 65 });
    assert(r, 'ingen ton hittades');
    assertClose(centsBetween(r.freq, f), 0, 2, `${r.freq.toFixed(3)} Hz:`);
  });
  test(`YIN övertonsrik ton ${f} Hz utan oktavfel`, () => {
    const r = yin(guitarLike(f), SR, { minFreq: 65 });
    assert(r, 'ingen ton hittades');
    assertClose(centsBetween(r.freq, f), 0, 3, `${r.freq.toFixed(3)} Hz:`);
  });
}

test('YIN fungerar även vid 44,1 kHz', () => {
  for (const f of FREQS) {
    const r = yin(sine(f, 4096, 44100), 44100, { minFreq: 65 });
    assertClose(centsBetween(r.freq, f), 0, 1, `${f} Hz:`);
  }
});

test('YIN ger null för tystnad', () => {
  assert(yin(new Float32Array(4096), SR) === null);
});

test('Närmaste sträng och cent', () => {
  const r = nearestString(112);
  assert(r.string.name === 'A', `fick ${r.string.name}`);
  assertClose(r.cents, 31.2, 0.5);
  const r2 = nearestString(81);
  assert(r2.string.name === 'E');
});
