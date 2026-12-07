'use strict';
/* PP-94 (WS-REVAL repro; WS-ARCH2 fix) — Runtime level registration
 * is GENERATED from canonical campaign data, not hand-maintained.
 *
 * The old app/index.html kept a hand-written literal mapping every
 * level id to its inlined LEVEL_WORLD* variable:
 *   var _LEVEL_VARS={ 'world1-level1':LEVEL_WORLD1_1, ... 18 entries ... };
 * and ALL_LEVELS was built by walking CAMPAIGN_MANIFEST and looking
 * each id up in that map — boot THREW when the manifest and the map
 * disagreed, and every new level needed a manual map edit in
 * addition to its level file + manifest entry.
 *
 * The fix (WS-ARCH2): scripts/inline-levels.cjs GENERATES the
 * registry block (var ALL_LEVELS=[...] in manifest order) from
 * src/levels/manifest.json, with a boot-time guard that throws if
 * the registry and the manifest ever disagree. No _LEVEL_VARS
 * literal remains anywhere in the shipped source.
 *
 * REGRESSION TEST. Wired into tests/run-all.js as pp94.
 * Run: node tests/test-pp94-repro.js
 */
const assert = require('node:assert/strict');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-94 — campaign registry is generated from canonical campaign data');

const repo = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(repo, 'app', 'index.html'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(repo, 'src', 'levels', 'manifest.json'), 'utf8'));
const manifestIds = [];
manifest.worlds.forEach((w) => w.levels.forEach((f) => manifestIds.push(f.replace(/\.json$/, ''))));

check('no hand-maintained id->variable map in the shipped source', () => {
  assert.ok(!/var _LEVEL_VARS\s*=\s*\{/.test(src),
    'app/index.html still carries the hand-maintained _LEVEL_VARS literal; ' +
    'adding a level must not need a manual map edit');
  assert.ok(!src.includes('_LEVEL_VARS'),
    'app/index.html still mentions _LEVEL_VARS');
});

check('the registry block is the generated one (markers present)', () => {
  assert.ok(src.includes('/* ==== BEGIN generated campaign registry (PP-94) ==== */'),
    'generated registry BEGIN marker missing from app/index.html');
  assert.ok(src.includes('/* ==== END generated campaign registry (PP-94) ==== */'),
    'generated registry END marker missing from app/index.html');
  assert.ok(/var ALL_LEVELS=\[LEVEL_WORLD1_1,/.test(src),
    'ALL_LEVELS is not the generated manifest-order variable list');
});

check('the generator reproduces app/index.html byte-for-byte (--check, no drift)', () => {
  execFileSync('node', [path.join(repo, 'scripts', 'inline-levels.cjs'), '--check'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
});

check('the live game registry IS the manifest, in manifest order', () => {
  const h = loadGame();
  assert.equal(h.game.builtLevels.length, manifestIds.length,
    'built ' + h.game.builtLevels.length + ' levels for ' + manifestIds.length + ' manifest entries');
  const builtIds = h.game.builtLevels.map((b) => b.level.id);
  // NOTE: builtLevels lives in the harness vm realm, so deepStrictEqual
  // rejects its arrays on prototype grounds ("not reference-equal")
  // even when every element matches — compare serialized values.
  assert.strictEqual(JSON.stringify(builtIds), JSON.stringify(manifestIds),
    'built level order differs from manifest order: ' + builtIds.join(','));
  manifestIds.forEach((id) => assert.ok(h.game.levelById(id), 'manifest level ' + id + ' does not resolve'));
  assert.strictEqual(JSON.stringify(h.game.campaign.worlds.map((w) => w.id)),
    JSON.stringify(manifest.worlds.map((w) => w.id)), 'manifest worlds differ');
});

check('the boot-time guard throws on a registry/manifest mismatch', () => {
  const begin = src.indexOf('var LEVELS=ALL_LEVELS;');
  assert.ok(begin >= 0, 'generated registry block not found');
  const guardStart = src.indexOf('(function(){var ids=[];', begin);
  const guardEnd = src.indexOf('})();', guardStart);
  assert.ok(guardStart > 0 && guardEnd > guardStart, 'boot-time guard IIFE not found in the generated block');
  const guard = src.slice(guardStart, guardEnd + 5);
  // Matching data passes silently.
  const okCtx = { CAMPAIGN_MANIFEST: manifest, ALL_LEVELS: manifestIds.map((id) => ({ id: id })) };
  vm.createContext(okCtx);
  vm.runInContext(guard, okCtx);
  // A manifest entry with no registry level throws.
  const missingCtx = { CAMPAIGN_MANIFEST: manifest, ALL_LEVELS: manifestIds.slice(0, -1).map((id) => ({ id: id })) };
  vm.createContext(missingCtx);
  assert.throws(() => vm.runInContext(guard, missingCtx), /out of sync with manifest/,
    'guard did not throw when the registry was short one level');
  // A registry level in the wrong position throws.
  const swapped = manifestIds.slice();
  const tmp = swapped[0]; swapped[0] = swapped[1]; swapped[1] = tmp;
  const wrongCtx = { CAMPAIGN_MANIFEST: manifest, ALL_LEVELS: swapped.map((id) => ({ id: id })) };
  vm.createContext(wrongCtx);
  assert.throws(() => vm.runInContext(guard, wrongCtx), /out of sync with manifest/,
    'guard did not throw when the registry order differed from the manifest');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
