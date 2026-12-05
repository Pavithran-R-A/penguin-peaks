'use strict';
/**
 * Re-inline the adopted src/*.js modules VERBATIM into app/index.html
 * between their BEGIN/END markers (arch5 enforces byte-identity).
 * src/*.js is the source of truth; run this after editing any module
 * so the game can never drift from it.
 *
 * Usage: node scripts/inline-modules.cjs [module ...]
 * With no args, all four modules are re-inlined. Idempotent.
 */
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const htmlPath = path.join(REPO, 'app', 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const MODULES = ['input.js', 'saveStore.js', 'levelFormat.js', 'levelLoader.js'];
const wanted = process.argv.slice(2);
const list = wanted.length ? MODULES.filter((m) => wanted.indexOf(m) >= 0) : MODULES;
if (wanted.length && list.length !== wanted.length) {
  console.error('unknown module(s): ' + wanted.filter((w) => MODULES.indexOf(w) < 0).join(', '));
  process.exit(1);
}

for (const file of list) {
  const begin = '/* ==== BEGIN src/' + file + ' ==== */';
  const end = '/* ==== END src/' + file + ' ==== */';
  const bi = html.indexOf(begin);
  const ei = html.indexOf(end, bi);
  if (bi < 0 || ei < 0) { console.error('markers missing for ' + file); process.exit(1); }
  const src = fs.readFileSync(path.join(REPO, 'src', file), 'utf8').replace(/\n$/, '');
  html = html.slice(0, bi + begin.length) + '\n' + src + '\n' + html.slice(ei);
  console.log('inlined ' + file);
}
fs.writeFileSync(htmlPath, html);
console.log('wrote ' + htmlPath);
