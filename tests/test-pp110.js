'use strict';
/* PP-110 (WS-AUDIT2, High) — Storage read errors are treated as "no
 * save" and destructively replace existing player progress.
 * SaveStore.load() wraps getItem() in try/catch, but on a throw it
 * leaves `raw` as null and returns status 'fresh' with a default
 * profile — indistinguishable from a genuinely nonexistent save, and
 * the game (loadSave/persist) has no way to tell the difference. The
 * next persist() then overwrites the real primary with the fresh
 * profile, and the persist after that overwrites the backup too (the
 * fresh profile validates as a v3-shaped save, so PP-61 backs it up
 * over the last known good). A single transient read failure at boot
 * can therefore permanently destroy a player's progress once storage
 * recovers. The denied-WRITE path is fine (save() returns false and
 * keeps the in-memory data) — the gap is the read path only.
 * Run: node tests/test-pp110.js — EXPECTED: PASS on fixed source (WS-FIX2).
 */
const assert = require('node:assert/strict');
const { SaveStore, SAVE_KEY, BACKUP_KEY } = require('../src/saveStore');
const { defaultBindings } = require('../src/input');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function realSave() {
  return JSON.stringify({ schemaVersion: 3, bestZone: [8, 5, 0], lifetimeFish: 120, wins: 3,
    bestTime: 95.5, ach: {}, settings: { quality: 'high', renderScale: 1, musicVol: 0.8,
    sfxVol: 0.8, muted: false, reduceShake: false, reduceFlash: false, bindings: defaultBindings() },
    unlockedWorld: 3, worldBest: { 1: { time: 40, fish: 8 }, 2: null, 3: null }, levels: {},
    cosmetics: { owned: [], equipped: {} }, bestRuns: {},
    bestTimeCampaign: { levels: 24, worlds: 8 }, legacyBestTimes: [], legacyWorldBests: [] });
}
/* Storage whose reads fail transiently (e.g. a browser profile lock /
 * transient I/O error) and then recover. Writes always work. */
function flakyStorage(backing, failReads) {
  let remaining = failReads;
  return {
    getItem(k) {
      if (remaining > 0) { remaining--; throw new Error('transient read failure'); }
      return k in backing ? backing[k] : null;
    },
    setItem(k, v) { backing[k] = String(v); },
    removeItem(k) { delete backing[k]; } };
}

console.log('PP-110 — storage read errors');

check('a transient read failure at load must NOT be reported as "fresh" (no save)', () => {
  const backing = { [SAVE_KEY]: realSave() };
  const store = new SaveStore(flakyStorage(backing, 1));
  const res = store.load();
  assert.notEqual(res.status, 'fresh',
    "load() reported 'fresh' although a real save exists — the game cannot tell a failed read from no save");
});

check('a persist after a failed-read load must NOT overwrite the pre-existing save', () => {
  const backing = { [SAVE_KEY]: realSave(), [BACKUP_KEY]: realSave() };
  const store = new SaveStore(flakyStorage(backing, 1));
  const res = store.load(); // transient failure: returns 'fresh' + empty profile
  store.save(res.data); // storage has recovered by now: this is the first fish / settings persist
  const primary = JSON.parse(backing[SAVE_KEY]);
  assert.equal(primary.lifetimeFish, 120,
    'the first persist after the failed read overwrote the real save (lifetimeFish 120 -> ' + primary.lifetimeFish + ')');
});

check('the backup must survive the failed-read sequence (it is the last known good)', () => {
  const backing = { [SAVE_KEY]: realSave(), [BACKUP_KEY]: realSave() };
  const store = new SaveStore(flakyStorage(backing, 1));
  const res = store.load();
  store.save(res.data); // persist 1: overwrites the primary with the fresh profile
  store.save(res.data); // persist 2: backs the fresh profile over the good backup (PP-61)
  const backup = JSON.parse(backing[BACKUP_KEY]);
  assert.equal(backup.lifetimeFish, 120,
    'the good backup was overwritten by the fresh profile (lifetimeFish 120 -> ' + backup.lifetimeFish + ') — the real progress is unrecoverable');
});

check('CONTROL: a denied write still fails safe (save() false, in-memory data kept)', () => {
  const backing = { [SAVE_KEY]: realSave() };
  const denied = {
    getItem(k) { return k in backing ? backing[k] : null; },
    setItem() { throw new Error('quota / read-only'); },
    removeItem() {} };
  const store = new SaveStore(denied);
  const data = JSON.parse(realSave());
  assert.equal(store.save(data), false, 'save() did not report the denied write');
  assert.ok(store.saveError, 'saveError was not set on a denied write');
  assert.equal(JSON.parse(backing[SAVE_KEY]).lifetimeFish, 120, 'the denied write changed the stored save');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
