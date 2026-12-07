'use strict';
/* WS-PROD — previous-version save upgrade: a save written by the
 * previous version (v2, or an earlier v3 build) loads correctly in
 * this build and upgrading never wipes progress.
 *
 * Coverage that already exists: v1 migration (test-m2g-save.js,
 * test-pp109.js CONTROL) and the PP-109 plausibility gate (a malformed
 * primary recovers the backup instead of migrating to an empty
 * profile). What was missing: a genuine v2 save — the shape the
 * shipped game wrote before v3 — and a v3 save round-trip through the
 * real game load path. Both are pinned here.
 *
 * A faithful v2 save (schemaVersion 2, v2 fields only — see
 * src/saveStore.js migrate()): bestZone, lifetimeFish, wins, bestTime,
 * ach, settings, unlockedWorld, worldBest. No v3 fields (levels,
 * cosmetics, bestRuns).
 * Run: node tests/test-prod-save-upgrade.js — EXPECTED: PASS.
 * Wired into tests/run-all.js (WS-PROD).
 */
const assert = require('node:assert/strict');
const { SaveStore, SAVE_KEY, BACKUP_KEY } = require('../src/saveStore');
const { defaultBindings } = require('../src/input');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function memStore(seed) {
  const s = Object.assign({}, seed || {});
  return { getItem(k) { return k in s ? s[k] : null; },
    setItem(k, v) { s[k] = String(v); }, removeItem(k) { delete s[k]; },
    _dump() { return s; } };
}
/* A genuine v2 save as the previous release wrote it: 3-world
 * campaign progress, Worlds 1-3 unlocked, per-world bests, v2 settings
 * (no per-level records, no cosmetics — those are v3 fields). */
function v2Save() {
  return JSON.stringify({ schemaVersion: 2, bestZone: [8, 6, 0], lifetimeFish: 42,
    wins: 1, bestTime: 50.5, ach: { ACH_FIRST_CATCH: true },
    settings: { quality: 'high', renderScale: 1, musicVol: 0.8, sfxVol: 0.8,
      muted: false, reduceShake: false, reduceFlash: false, bindings: defaultBindings() },
    unlockedWorld: 3,
    worldBest: { 1: { time: 40, fish: 8 }, 2: { time: 60, fish: 7 }, 3: null } });
}
/* A v3 save as an earlier v3 build wrote it (full current shape). */
function v3Save() {
  return JSON.stringify({ schemaVersion: 3, bestZone: [8, 5, 0], lifetimeFish: 120, wins: 3,
    bestTime: 95.5, ach: { ACH_FIRST_CATCH: true }, settings: { quality: 'high',
    renderScale: 1, musicVol: 0.8, sfxVol: 0.8, muted: false, reduceShake: false,
    reduceFlash: false, bindings: defaultBindings() },
    unlockedWorld: 3, worldBest: { 1: { time: 40, fish: 8 }, 2: null, 3: null }, levels: {},
    cosmetics: { owned: [], equipped: {} }, bestRuns: {},
    bestTimeCampaign: { levels: 24, worlds: 8 }, legacyBestTimes: [], legacyWorldBests: [] });
}

console.log('PROD — previous-version save upgrade (v2/v3 migration, no wipe)');

check('a genuine v2 save migrates to v3 with all progress kept', () => {
  const res = new SaveStore(memStore({ [SAVE_KEY]: v2Save() })).load();
  assert.equal(res.status, 'migrated', 'v2 save status was ' + res.status + ' (expected migrated)');
  assert.equal(res.data.schemaVersion, 3, 'migrated save is not stamped v3');
  assert.equal(res.data.lifetimeFish, 42, 'migration lost lifetimeFish');
  assert.equal(res.data.wins, 1, 'migration lost wins');
  assert.equal(res.data.bestTime, 50.5, 'migration lost bestTime');
  assert.equal(res.data.ach.ACH_FIRST_CATCH, true, 'migration lost achievements');
  assert.equal(res.data.unlockedWorld, 3, 'migration lost the World 3 unlock');
  assert.deepEqual(res.data.bestZone, [8, 6, 0], 'migration lost bestZone');
  assert.deepEqual(res.data.worldBest[1], { time: 40, fish: 8 }, 'migration lost the World 1 best');
  assert.deepEqual(res.data.worldBest[2], { time: 60, fish: 7 }, 'migration lost the World 2 best');
});

check('a v3 save from an earlier build loads as ok with progress intact', () => {
  const res = new SaveStore(memStore({ [SAVE_KEY]: v3Save() })).load();
  assert.equal(res.status, 'ok', 'v3 save status was ' + res.status + ' (expected ok)');
  assert.equal(res.data.lifetimeFish, 120, 'v3 load lost lifetimeFish');
  assert.equal(res.data.unlockedWorld, 3, 'v3 load lost the World 3 unlock');
  assert.equal(res.data.wins, 3, 'v3 load lost wins');
});

check('upgrade round-trip: v2 migrates, persists as v3, reloads with progress intact (no wipe)', () => {
  const store = memStore({ [SAVE_KEY]: v2Save() });
  const first = new SaveStore(store).load();
  assert.equal(first.status, 'migrated', 'first load status was ' + first.status);
  const ok = new SaveStore(store).save(first.data);
  assert.equal(ok, true, 'persist of the migrated save failed');
  const written = JSON.parse(store.getItem(SAVE_KEY));
  assert.equal(written.schemaVersion, 3, 'persisted save is not stamped v3');
  assert.equal(written.lifetimeFish, 42, 'persist after upgrade lost lifetimeFish');
  assert.equal(written.unlockedWorld, 3, 'persist after upgrade lost the unlock');
  const second = new SaveStore(store).load();
  assert.equal(second.status, 'ok', 'reload after upgrade status was ' + second.status);
  assert.equal(second.data.lifetimeFish, 42, 'reload after upgrade lost lifetimeFish');
  assert.equal(second.data.bestZone[0], 8, 'reload after upgrade lost bestZone');
  assert.equal(second.data.ach.ACH_FIRST_CATCH, true, 'reload after upgrade lost achievements');
});

check('upgrade through the real game load path: v2 save boots and keeps progress', () => {
  const h = loadGame({ save: v2Save() });
  assert.equal(h.game.save.schemaVersion, 3, 'game did not migrate the v2 save to v3');
  assert.equal(h.game.save.lifetimeFish, 42, 'game load lost lifetimeFish');
  assert.equal(h.game.save.unlockedWorld, 3, 'game load lost the World 3 unlock');
  assert.equal(h.game.save.wins, 1, 'game load lost wins');
  h.game.persist();
  const written = JSON.parse(h.ls.getItem('penguinPeaksSaveV1'));
  assert.equal(written.schemaVersion, 3, 'game persist did not stamp v3');
  assert.equal(written.lifetimeFish, 42, 'game persist after upgrade lost lifetimeFish');
});

check('a v2 save with no backup still migrates (no backup is not corruption)', () => {
  const res = new SaveStore(memStore({ [SAVE_KEY]: v2Save() })).load();
  assert.equal(res.status, 'migrated', 'v2-without-backup status was ' + res.status);
  assert.equal(res.data.lifetimeFish, 42, 'v2-without-backup lost progress');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
