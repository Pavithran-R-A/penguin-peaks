'use strict';
/* PP-147 (High) — Insufficient current-schema save validation (WS-NEW6).
 *
 * src/saveStore.js isPlausibleSave() used to count ANY non-array map
 * (ach / worldBest / levels) as save-shaped, so a structurally
 * incomplete object like {"schemaVersion":3,"levels":{}} passed the
 * plausibility validator: load() returned 'ok' with an empty profile
 * while a valid backup sat unused (reproduced 2026-12-08 on base
 * c73396a: status 'ok', lifetimeFish 0, backup ignored).
 *
 * FIX: an empty map never counts, and a levels map counts only when
 * it holds at least one recognisable per-level record; the minimum
 * structural requirements are defined per schema (see
 * minSaveRequirements() in src/saveStore.js). Genuine saves always
 * carry well-shaped numeric core fields, so only fragments tighten.
 * Run: node tests/test-pp147.js
 */
const assert = require('node:assert/strict');
const { SaveStore, defaultSave, isPlausibleSave, minSaveRequirements } = require('../src/saveStore');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function memStore(seed) {
  const m = Object.assign({}, seed || {});
  return { getItem(k) { return k in m ? m[k] : null; }, setItem(k, v) { m[k] = String(v); }, _m: m };
}
function validBackup() {
  const g = defaultSave();
  g.lifetimeFish = 42; g.wins = 2; g.bestTime = 123.4; g.bestZone = [5, 0, 0];
  return JSON.stringify(g);
}

console.log('PP-147 — save validation: structurally incomplete saves must not pass as plausible');

check('the brief example {"schemaVersion":3,"levels":{}} is implausible and recovers the valid backup', () => {
  const r = new SaveStore(memStore({
    penguinPeaksSaveV1: JSON.stringify({ schemaVersion: 3, levels: {} }),
    'penguinPeaksSaveV1.bak': validBackup(),
  })).load();
  assert.equal(r.status, 'recovered', 'status was ' + r.status + ' (expected recovered)');
  assert.equal(r.data.lifetimeFish, 42, 'backup progress was not restored');
});

check('empty ach / worldBest maps do not make a fragment plausible either', () => {
  assert.equal(isPlausibleSave({ schemaVersion: 3, levels: {}, ach: {}, worldBest: {} }), false);
  assert.equal(isPlausibleSave({ schemaVersion: 3, ach: {} }), false);
  assert.equal(isPlausibleSave({ schemaVersion: 3, worldBest: {} }), false);
  assert.equal(isPlausibleSave({ schemaVersion: 3 }), false, 'a schemaVersion alone is still not a save');
  assert.equal(isPlausibleSave({ schemaVersion: 3, levels: { 'world1-level1': {} } }), false,
    'a levels entry with no record field is not a recognisable record');
});

check('a levels map with a recognisable per-level record IS plausible (partially recoverable data kept)', () => {
  const r = new SaveStore(memStore({
    penguinPeaksSaveV1: JSON.stringify({ schemaVersion: 3, levels: { 'world1-level1': { bestFish: 3, completed: false } } }),
    'penguinPeaksSaveV1.bak': validBackup(),
  })).load();
  assert.equal(r.status, 'ok', 'status was ' + r.status + ' (expected ok — the record is real progress)');
  assert.equal(r.data.levels['world1-level1'].bestFish, 3, 'the partial record was not kept');
});

check('a genuine v3 save (defaultSave shape) still loads ok', () => {
  const r = new SaveStore(memStore({ penguinPeaksSaveV1: JSON.stringify(defaultSave()) })).load();
  assert.equal(r.status, 'ok', 'status was ' + r.status);
});

check('a genuine v1 save (bestZone only) still migrates, keeping its progress', () => {
  const r = new SaveStore(memStore({
    penguinPeaksSaveV1: JSON.stringify({ bestZone: [8, 0, 0], lifetimeFish: 8, wins: 0 }),
  })).load();
  assert.equal(r.status, 'migrated', 'status was ' + r.status);
  assert.equal(r.data.bestZone[0], 8, 'migration lost the zone best');
});

check('a settings-only fragment with a real bindings table is still save-shaped (PP-25 fixtures)', () => {
  assert.equal(isPlausibleSave({ schemaVersion: 3, settings: { bindings: { jump: ['Space'] } } }), true);
  assert.equal(isPlausibleSave({ schemaVersion: 3, settings: { bindings: {} } }), false,
    'an empty bindings table is not save-shaped');
});

check('a v2 fragment {"schemaVersion":2,"levels":{}} recovers the backup (v2 never wrote levels)', () => {
  const r = new SaveStore(memStore({
    penguinPeaksSaveV1: JSON.stringify({ schemaVersion: 2, levels: {} }),
    'penguinPeaksSaveV1.bak': validBackup(),
  })).load();
  assert.equal(r.status, 'recovered', 'status was ' + r.status);
});

check('an ach map with a real unlock counts; a worldBest map with a real record counts', () => {
  assert.equal(isPlausibleSave({ schemaVersion: 3, ach: { ACH_FIRST_CATCH: true } }), true);
  assert.equal(isPlausibleSave({ schemaVersion: 3, worldBest: { 1: { time: 40, fish: 8 } } }), true);
  assert.equal(isPlausibleSave({ schemaVersion: 3, ach: { ACH_FIRST_CATCH: false } }), false,
    'an ach map with no true entry is not progress');
});

check('minSaveRequirements documents the per-schema contract', () => {
  assert.match(minSaveRequirements(1), /v1/);
  assert.match(minSaveRequirements(2), /v2/);
  assert.match(minSaveRequirements(3), /levels/);
});

check('zero-progress record fragments are implausible and recover the valid backup (PP-161, REAUDIT-A F-03)', () => {
  /* A levels entry carrying only zero/false/empty values is a fragment
     with no progress — it must not count as save-shaped and block the
     valid backup. Same for a worldBest entry with no progress. */
  assert.equal(isPlausibleSave({ schemaVersion: 3, levels: { 'world1-level1': { bestFish: 0 } } }), false);
  assert.equal(isPlausibleSave({ schemaVersion: 3, levels: { 'world1-level1': { completed: false } } }), false);
  assert.equal(isPlausibleSave({ schemaVersion: 3, levels: { 'world1-level1': { medal: 'none' } } }), false);
  assert.equal(isPlausibleSave({ schemaVersion: 3, levels: { 'world1-level1': { secretsFound: [] } } }), false);
  assert.equal(isPlausibleSave({ schemaVersion: 3, worldBest: { 1: { time: 0, fish: 0 } } }), false);
  assert.equal(isPlausibleSave({ schemaVersion: 3, worldBest: { 1: null } }), false);
  const r = new SaveStore(memStore({
    penguinPeaksSaveV1: JSON.stringify({ schemaVersion: 3, levels: { 'world1-level1': { bestFish: 0 } } }),
    'penguinPeaksSaveV1.bak': validBackup(),
  })).load();
  assert.equal(r.status, 'recovered', 'zero-progress fragment blocked backup recovery (status ' + r.status + ')');
  assert.equal(r.data.lifetimeFish, 42, 'backup progress was not restored');
});

check('real progress still counts: a levels entry with any progress signal IS plausible (PP-161 guard)', () => {
  assert.equal(isPlausibleSave({ schemaVersion: 3, levels: { 'world1-level1': { bestTime: 5 } } }), true);
  assert.equal(isPlausibleSave({ schemaVersion: 3, levels: { 'world1-level1': { medal: 'gold' } } }), true);
  assert.equal(isPlausibleSave({ schemaVersion: 3, levels: { 'world1-level1': { completed: true } } }), true);
  assert.equal(isPlausibleSave({ schemaVersion: 3, levels: { 'world1-level1': { secretsFound: ['s1'] } } }), true);
  assert.equal(isPlausibleSave({ schemaVersion: 3, levels: { 'world1-level1': { foundFish: [1, 2] } } }), true);
  assert.equal(isPlausibleSave({ schemaVersion: 3, worldBest: { 1: { time: 0, fish: 8 } } }), true);
  assert.equal(isPlausibleSave({ schemaVersion: 3, worldBest: { 1: { time: 40, fish: 0 } } }), true);
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-147 CHECKS PASSED');
