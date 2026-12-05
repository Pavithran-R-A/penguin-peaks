'use strict';
/**
 * Generic level inliner (PP-55/PP-57): re-inline every level JSON in the
 * campaign manifest — plus the manifest itself — into app/index.html
 * between their BEGIN/END markers (arch5 enforces byte-identity).
 *
 * Manifest-driven: the level list and var names come from
 * src/levels/manifest.json, so adding a world/level needs no script
 * change. Var names follow the existing convention: a single-level
 * world is LEVEL_WORLD<n>, a multi-level world LEVEL_WORLD<n>_<m>.
 *
 * Usage: node scripts/inline-levels.cjs
 * Exits non-zero if a marker is missing. Idempotent.
 */
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const LEVELS_DIR = path.join(REPO, 'src', 'levels');
const htmlPath = path.join(REPO, 'app', 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const manifest = JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, 'manifest.json'), 'utf8'));

function varNameFor(worldId, levelFile, levelCount) {
  const id = levelFile.replace(/\.json$/, '');
  const m = id.match(/^world(\d+)-level(\d+)(?:-|$)/);
  if (!m) throw new Error('cannot derive a var name from level file ' + levelFile);
  return levelCount === 1 ? 'LEVEL_WORLD' + m[1] : 'LEVEL_WORLD' + m[1] + '_' + m[2];
}

function replaceBlock(file, varName, payload) {
  const begin = '/* ==== BEGIN src/levels/' + file + ' ==== */';
  const end = '/* ==== END src/levels/' + file + ' ==== */';
  const bi = html.indexOf(begin);
  const ei = html.indexOf(end, bi);
  if (bi < 0 || ei < 0) { console.error('markers missing for ' + file); process.exit(1); }
  const block = begin + '\nvar ' + varName + ' = ' + payload + ';\n' + end;
  html = html.slice(0, bi) + block + html.slice(ei + end.length);
  console.log('inlined ' + file + ' as ' + varName);
}

for (const world of manifest.worlds) {
  for (const file of world.levels) {
    const payload = fs.readFileSync(path.join(LEVELS_DIR, file), 'utf8').replace(/\n$/, '');
    replaceBlock(file, varNameFor(world.id, file, world.levels.length), payload);
  }
}
replaceBlock('manifest.json', 'CAMPAIGN_MANIFEST',
  fs.readFileSync(path.join(LEVELS_DIR, 'manifest.json'), 'utf8').replace(/\n$/, ''));

fs.writeFileSync(htmlPath, html);
console.log('wrote ' + htmlPath);
