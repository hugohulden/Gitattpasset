import { test, assert, assertClose } from './harness.js';
import { Transport } from '../js/audio/scheduler.js';

// Simulerad ljudklocka och ojämna timers (jitter) – vi kör 5 minuter i 120 BPM.
function simulate({ seconds, bpm, jitterMs = 15, stallEvery = 0, stallMs = 0 }) {
  const ctx = { currentTime: 0 };
  let cb = null;
  const timers = { setInterval: (f) => { cb = f; return 1; }, clearInterval: () => { cb = null; } };
  const tr = new Transport(ctx, { bpm, beatsPerBar: 4, stepsPerBeat: 4, timers, raf: null });
  const beats = [];
  tr.onStep((step, time, info) => { if (info.stepInBeat === 0) beats.push({ time, at: ctx.currentTime }); });
  tr.start(0.1);
  let seed = 42;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let n = 0;
  while (ctx.currentTime < seconds) {
    let dt = (25 + (rnd() * 2 - 1) * jitterMs) / 1000;
    if (stallEvery && ++n % stallEvery === 0) dt += stallMs / 1000;
    ctx.currentTime += dt;
    cb && cb();
  }
  tr.stop();
  return { beats, tr };
}

test('Metronom 5 min i 120 BPM: ingen drift mot ljudklockan', () => {
  const { beats, tr } = simulate({ seconds: 300, bpm: 120 });
  assert(beats.length >= 599, `bara ${beats.length} slag`);
  let maxDev = 0;
  beats.forEach((b, i) => { maxDev = Math.max(maxDev, Math.abs(b.time - (0.1 + i * 0.5))); });
  console.log(`    slag: ${beats.length}, största avvikelse från idealrutnät: ${(maxDev * 1e6).toFixed(3)} µs, min framförhållning: ${(tr.stats.minLead * 1000).toFixed(1)} ms`);
  assert(maxDev < 1e-6, `drift ${maxDev}`);
  assert(tr.stats.dropped === 0);
  assert(tr.stats.minLead > 0, 'något slag schemalades för sent');
});

test('Alla toner schemaläggs i förväg trots jitter på ±15 ms', () => {
  const { beats } = simulate({ seconds: 60, bpm: 200, jitterMs: 20 });
  for (const b of beats) assert(b.time > b.at, 'slag schemalagt i det förflutna');
});

test('Vid kraftig strypning hoppas sena slag över men rutnätet ligger kvar', () => {
  const { beats, tr } = simulate({ seconds: 60, bpm: 120, stallEvery: 200, stallMs: 400 });
  assert(tr.stats.dropped > 0, 'inget slag hoppades över');
  for (const b of beats) {
    const k = Math.round((b.time - 0.1) / 0.5);
    assertClose(b.time, 0.1 + k * 0.5, 1e-6);
  }
});

test('positionAt följer tempobyte', () => {
  const ctx = { currentTime: 0 };
  let cb = null;
  const timers = { setInterval: (f) => { cb = f; return 1; }, clearInterval: () => {} };
  const tr = new Transport(ctx, { bpm: 60, timers, raf: null });
  tr.start(0);
  for (let i = 0; i < 40; i++) { ctx.currentTime += 0.025; cb(); } // 1 s
  tr.setBpm(120);
  for (let i = 0; i < 80; i++) { ctx.currentTime += 0.025; cb(); } // 2 s till
  // Första 1–2 slagen i 60 BPM, därefter 120 BPM.
  const pos = tr.positionAt(ctx.currentTime);
  assert(pos > 4 && pos < 6, `position ${pos}`);
  assertClose(tr.positionAt(0.5), 0.5, 1e-9);
});
