'use strict';
/* PP-153 (Medium) — Synchronization test maintenance (WS-NEW6).
 *
 * tests/test-arch-inline-sync.js carried a HAND-WRITTEN level list
 * that omitted Worlds 7–8: a stale duplicate of the authoritative
 * manifest that could silently stop covering new worlds (reproduced
 * 2026-12-08 on base c73396a: the LEVELS literal lists Worlds 1–6
 * only; tampering with an inlined World 7 level would not have
 * failed the check).
 *
 * FIX: the list is now DERIVED in test-arch-inline-sync.js — level
 * ids from scripts/release-spec.json, filenames + inline var names
 * from src/levels/manifest.json, cross-checked against each other
 * (arch5 now runs 35 checks, Worlds 7–8 included; a tampered W7
 * inline block fails it). This test pins the runtime side: the
 * game's generated registry (CAMPAIGN_MANIFEST inlined in the app)
 * must describe exactly the release-spec campaign — every level,
 * every world, 207 fish — with no hand-written list left anywhere
 * in the sync test.
 * Run: node tests/test-pp153.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

const spec = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'scripts', 'release-spec.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', 'manifest.json'), 'utf8'));
const syncSrc = fs.readFileSync(path.join(__dirname, 'test-arch-inline-sync.js'), 'utf8');

console.log('PP-153 — sync coverage derived from the authoritative manifest');

check('no hand-written level list remains in the sync test', () => {
  assert.ok(!/world7-level1\.json/.test(syncSrc), 'the sync test still hardcodes a level filename');
  assert.ok(!/LEVEL_WORLD7_/.test(syncSrc), 'the sync test still hardcodes a World 7 var name');
  assert.ok(/release-spec\.json/.test(syncSrc), 'the sync test does not read release-spec.json');
  assert.ok(/manifest\.json/.test(syncSrc), 'the sync test does not read the manifest');
});

check('release-spec and manifest agree on all 24 levels in order', () => {
  const specIds = spec.worlds.flatMap((w) => w.levels);
  const manifestIds = manifest.worlds.flatMap((w) => w.levels.map((f) => f.replace(/\.json$/, '')));
  assert.deepStrictEqual(manifestIds, specIds, 'manifest != release-spec');
  assert.strictEqual(specIds.length, 24, 'expected 24 levels');
  assert.ok(specIds.includes('world7-level1-the-old-gate'), 'World 7 missing from the spec');
  assert.ok(specIds.includes('world8-level3-the-summit'), 'World 8 missing from the spec');
});

check('the game runtime registry matches the spec exactly (every level, manifest, generated registry)', () => {
  const h = loadGame();
  const g = h.game;
  const campaignIds = g.campaign.worlds.flatMap((w) => w.levels.map((f) => f.replace(/\.json$/, '')));
  const specIds = spec.worlds.flatMap((w) => w.levels);
  /* JSON comparison, not deepStrictEqual: the registry arrays come
     from the game's vm sandbox, whose Array prototype differs from
     the test host's (same reason test-pp72 compares field-by-field). */
  assert.equal(JSON.stringify(campaignIds), JSON.stringify(specIds),
    'inlined CAMPAIGN_MANIFEST != release-spec: ' + JSON.stringify(campaignIds));
  assert.strictEqual(g.totalFish(), 207, 'totalFish() is not 207');
  assert.strictEqual(g.campaign.worlds.length, 8, 'the runtime registry does not have 8 worlds');
  specIds.forEach((id) => {
    assert.ok(g.levelById(id), 'level ' + id + ' is missing from the runtime registry');
  });
});

check('every level file exists on disk with the fish the registry claims', () => {
  let fish = 0;
  manifest.worlds.forEach((w) => {
    w.levels.forEach((f) => {
      const lv = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', f), 'utf8'));
      assert.equal(lv.id, f.replace(/\.json$/, ''), 'filename ' + f + ' does not match its level id');
      fish += (lv.fish || []).length;
    });
  });
  assert.strictEqual(fish, 207, 'level-file fish total is ' + fish + ', not 207');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-153 CHECKS PASSED');
