// Minimal testmotor som fungerar både i node och i webbläsaren.
const tests = [];
export function test(name, fn) { tests.push({ name, fn }); }
export function assert(cond, msg = 'assertion failed') { if (!cond) throw new Error(msg); }
export function assertEq(a, b, msg = '') {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} väntade ${JSON.stringify(b)}, fick ${JSON.stringify(a)}`);
}
export function assertClose(a, b, tol, msg = '') {
  if (!(Math.abs(a - b) <= tol)) throw new Error(`${msg} ${a} ligger inte inom ±${tol} från ${b}`);
}
export async function run(log = console.log) {
  let pass = 0, fail = 0;
  const results = [];
  for (const t of tests) {
    try { await t.fn(); pass++; results.push({ name: t.name, ok: true }); log(`✓ ${t.name}`); }
    catch (e) { fail++; results.push({ name: t.name, ok: false, error: e.message }); log(`✗ ${t.name}\n    ${e.message}`); }
  }
  log(`\n${pass} gröna, ${fail} röda`);
  tests.length = 0;
  return { pass, fail, results };
}
