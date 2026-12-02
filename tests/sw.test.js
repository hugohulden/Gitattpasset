import { test, assert } from './harness.js';

// Kontrollera (i node) att service workern cachar alla filer i appskalet.
test('Service workern cachar alla js-, css- och ikonfiler', async () => {
  if (typeof process === 'undefined') return;
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = new URL('..', import.meta.url).pathname;
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const files = [...walk('js'), ...walk('css'), ...walk('icons'), 'index.html', 'manifest.json'];
  const missing = files.filter((f) => !sw.includes(`'${f}'`));
  assert(!missing.length, `saknas i sw.js: ${missing.join(', ')}`);
});

test('Service workern har giltig syntax', async () => {
  if (typeof process === 'undefined') return;
  const fs = await import('node:fs');
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  let err = null;
  try { new Function(sw); } catch (e) { err = e; }
  assert(!err, `syntaxfel i sw.js: ${err?.message}`);
});
