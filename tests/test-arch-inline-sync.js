'use strict';
/* M4 Step 2+ — inlined-module sync check.
 *
 * The game is still a single file, so src/*.js modules adopted by the
 * migration are inlined VERBATIM into app/index.html between BEGIN/END
 * markers (no <script src> can work from both app/index.html and the
 * root web-demo copy). src/*.js is the source of truth; this test fails
 * if any inline copy drifts from its file, so a fix in the module can
 * never silently miss the game. Steps 3-4 extend MODULES as they adopt
 * saveStore.js and levelLoader.js.
 *
 * Run: node tests/test-arch-inline-sync.js (wired into run-all.js as arch5).
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

let n = 0;
function check(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

const MODULES = [
  { file: 'input.js', begin: '/* ==== BEGIN src/input.js ==== */', end: '/* ==== END src/input.js ==== */' },
  { file: 'saveStore.js', begin: '/* ==== BEGIN src/saveStore.js ==== */', end: '/* ==== END src/saveStore.js ==== */' },
  { file: 'levelFormat.js', begin: '/* ==== BEGIN src/levelFormat.js ==== */', end: '/* ==== END src/levelFormat.js ==== */' },
  { file: 'levelLoader.js', begin: '/* ==== BEGIN src/levelLoader.js ==== */', end: '/* ==== END src/levelLoader.js ==== */' },
];

/* M4 Step 4: the level JSON files are inlined as data (a <script src> or
 * fetch() cannot work from both app/index.html and the root web-demo
 * copy, and the harness has no fetch). Each block is `var LEVEL_WORLDn
 * = <exact file bytes>;` — the check below compares the extracted bytes
 * with the file, so the game can never drift from src/levels/*.json.
 *
 * WS-NEW6 (PP-153): the level list used to be a HAND-WRITTEN literal
 * that omitted Worlds 7–8 — a stale duplicate of the authoritative
 * manifest that could silently stop covering new worlds. It is now
 * DERIVED: the level ids come from scripts/release-spec.json (the
 * release specification, separately controlled from the manifest it
 * validates), the filenames + inline var names come from
 * src/levels/manifest.json (the campaign manifest, in manifest
 * order), and the three sources are cross-checked against each other
 * below — every level, the manifest and the generated runtime
 * registry (CAMPAIGN_MANIFEST inlined in the game) must agree, or
 * the check fails. No hand-written level list remains in this file. */
const releaseSpec = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'scripts', 'release-spec.json'), 'utf8'));
const campaignManifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', 'manifest.json'), 'utf8'));
/* Manifest order: world id -> [filenames in order]; the inline var
 * name for the j-th level of world w is LEVEL_WORLD{w}_{j+1}. */
const manifestOrder = [];
campaignManifest.worlds.forEach(function (w) {
  w.levels.forEach(function (file, j) {
    manifestOrder.push({ file: file, varName: 'LEVEL_WORLD' + w.id + '_' + (j + 1) });
  });
});
/* Release-spec order: the authoritative level-id list, flattened. */
const specLevelIds = [];
(releaseSpec.worlds || []).forEach(function (w) { (w.levels || []).forEach(function (id) { specLevelIds.push(id); }); });
const LEVELS = manifestOrder.map(function (entry) {
  return { file: entry.file, varName: entry.varName };
});
/* The manifest itself is inlined too (var CAMPAIGN_MANIFEST) — the
   game builds its level registry from it, so the inline copy must
   match the file. */
LEVELS.push({ file: 'manifest.json', varName: 'CAMPAIGN_MANIFEST' });

const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');

/* WS-NEW6 (PP-153): cross-check the three authoritative sources
 * BEFORE the byte comparisons — release-spec level ids, manifest
 * filenames, and the inline var names must all describe the same
 * 24 levels in the same order, or a drift in any one of them fails
 * the check instead of silently narrowing coverage. */
check('release-spec, manifest and inline registry describe the same 24 levels in the same order', () => {
  const manifestIds = manifestOrder.map((e) => e.file.replace(/\.json$/, ''));
  assert.strictEqual(specLevelIds.length, releaseSpec.requiredLevels || 24,
    'release-spec lists ' + specLevelIds.length + ' levels, requiredLevels is ' + releaseSpec.requiredLevels);
  assert.deepStrictEqual(manifestIds, specLevelIds,
    'manifest filenames do not match release-spec level ids in order');
  assert.strictEqual(new Set(specLevelIds).size, specLevelIds.length, 'duplicate level id in release-spec');
  assert.strictEqual(new Set(LEVELS.map((l) => l.varName)).size, LEVELS.length, 'duplicate inline var name');
  assert.strictEqual(manifestOrder.length, 24, 'manifest must list 24 levels, lists ' + manifestOrder.length);
});
check('release-spec totals match the manifest (8 worlds / 24 levels / 207 fish)', () => {
  assert.strictEqual(releaseSpec.requiredWorlds, 8, 'requiredWorlds is not 8');
  assert.strictEqual(releaseSpec.requiredLevels, 24, 'requiredLevels is not 24');
  let fish = 0;
  manifestOrder.forEach((e) => {
    if (e.file === 'manifest.json') return;
    const lv = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', e.file), 'utf8'));
    fish += (lv.fish || []).length;
  });
  assert.strictEqual(fish, releaseSpec.totalFish, 'level-file fish total ' + fish + ' != release-spec totalFish ' + releaseSpec.totalFish);
});
for (const m of MODULES) {
  check('inline ' + m.file + ' matches src/' + m.file + ' byte-for-byte', () => {
    const bi = html.indexOf(m.begin);
    assert.ok(bi >= 0, 'BEGIN marker for ' + m.file + ' not found in app/index.html');
    const ei = html.indexOf(m.end, bi);
    assert.ok(ei > bi, 'END marker for ' + m.file + ' not found in app/index.html');
    let block = html.slice(bi + m.begin.length, ei);
    assert.ok(block.startsWith('\n'), 'expected a newline after the BEGIN marker');
    block = block.slice(1);
    assert.ok(block.endsWith('\n'), 'expected a newline before the END marker');
    block = block.slice(0, -1);
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', m.file), 'utf8').replace(/\n$/, '');
    assert.strictEqual(block, src,
      'inline copy of ' + m.file + ' has drifted from src/' + m.file +
      ' — edit the module, then re-inline it between the markers');
  });
  check('app/index.html loads ' + m.file + ' inline, not by <script src>', () => {
    const srcRe = new RegExp('<script[^>]*src=["\'][^"\']*' + m.file.replace('.', '\\.'));
    assert.ok(!srcRe.test(html),
      'a <script src> for the module would break the root web-demo copy (different relative path)');
  });
}
for (const lv of LEVELS) {
  check('inline ' + lv.file + ' matches src/levels/' + lv.file + ' byte-for-byte', () => {
    const begin = '/* ==== BEGIN src/levels/' + lv.file + ' ==== */';
    const end = '/* ==== END src/levels/' + lv.file + ' ==== */';
    const bi = html.indexOf(begin);
    assert.ok(bi >= 0, 'BEGIN marker for ' + lv.file + ' not found in app/index.html');
    const vi = html.indexOf('var ' + lv.varName + ' = ', bi);
    assert.ok(vi > bi, lv.varName + ' assignment not found after its BEGIN marker');
    const ei = html.indexOf(end, vi);
    assert.ok(ei > vi, 'END marker for ' + lv.file + ' not found in app/index.html');
    let block = html.slice(vi + ('var ' + lv.varName + ' = ').length, ei);
    assert.ok(block.endsWith(';\n'), 'expected the level data to end with ";" before the END marker');
    block = block.slice(0, -2);
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', lv.file), 'utf8').trim();
    assert.strictEqual(block, src,
      'inline copy of ' + lv.file + ' has drifted from src/levels/' + lv.file +
      ' — edit the JSON, then re-inline it between the markers');
  });
}

console.log('\n' + n + ' inline-sync checks passed.');
