'use strict';
/**
 * WS-W5 helper: re-inline the three World 5 level JSONs into
 * app/index.html between their BEGIN/END markers (arch5 enforces
 * byte-identity). The writer (scripts/write-w5-levels.cjs) only writes
 * src/levels/*.json — it does NOT inline; run this after it.
 * Usage: node scripts/inline-w5-levels.cjs
 * Exits non-zero if a marker is missing. Idempotent.
 */
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const htmlPath = path.join(REPO, 'app', 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const FILES = [
  ['world5-level1-first-gust', 'LEVEL_WORLD5_1'],
  ['world5-level2-shelter-run', 'LEVEL_WORLD5_2'],
  ['world5-level3-whiteout-pass', 'LEVEL_WORLD5_3'],
];
for (const [id, varName] of FILES) {
  const json = fs.readFileSync(path.join(REPO, 'src', 'levels', id + '.json'), 'utf8').replace(/\n$/, '');
  const begin = '/* ==== BEGIN src/levels/' + id + '.json ==== */';
  const end = '/* ==== END src/levels/' + id + '.json ==== */';
  const bi = html.indexOf(begin);
  const ei = html.indexOf(end, bi);
  if (bi < 0 || ei < 0) { console.error('markers missing for ' + id); process.exit(1); }
  html = html.slice(0, bi + begin.length) + '\nvar ' + varName + ' = ' + json + ';\n' + html.slice(ei);
  console.log('inlined ' + id);
}
fs.writeFileSync(htmlPath, html);
console.log('wrote ' + htmlPath);
