// Kör alla tester i node: node tests/run-node.mjs
import { run } from './harness.js';
const files = ['yin', 'chordsheet', 'scheduler', 'chords', 'session', 'stats', 'sw', 'pluck'];
let fail = 0;
for (const f of files) {
  try { await import(`./${f}.test.js`); } catch (e) { if (e.code === 'ERR_MODULE_NOT_FOUND' && e.message.includes(`${f}.test.js`)) continue; throw e; }
  console.log(`\n— ${f} —`);
  const r = await run();
  fail += r.fail;
}
process.exit(fail ? 1 : 0);
