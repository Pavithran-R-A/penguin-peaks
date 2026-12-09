'use strict';
/* WS-PPREPRO — PP-52 (brief PP-48): SaveStore validates W1-3 records
 * but not equivalently W4 + future world records.
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp52-repro.js   (expect FAILs on d310b59)
 *
 * Evidence: src/saveStore.js sanitize() (:~187-200) and migrate()
 * (:~235-248) loop `for (var w = 1; w <= 3; w++)` over worldBest —
 * entries for worlds 4..8 pass through untouched: no type check, no
 * time>=0 check, no fish clamp. worldBest[4] legitimately holds fish
 * up to 25 and worldBest[5] up to 26 (winWorld :3111-3114), so even a
 * "clamp to 8" fix would corrupt them — validation must be per-world
 * against that world's fish total. Related gap (same function): the
 * per-level `levels` map IS validated generically (bestFish 0..99,
 * medal allowlist, :~262-271) but with NO existence check — a record
 * under a level id that does not exist (e.g. world9-level9) is kept
 * verbatim, the same orphan class PP-44 fixed for migration seeding.
 * Fix acceptance: sanitize()+migrate() validate worldBest[1..8] with
 * per-world fish caps (8/8/8/25/26, future worlds from level data);
 * malformed entries reset to null; unknown level ids are dropped or
 * flagged. (REVAL2, WS-FIX6: the orphan stand-in world1-level3 is a
 * real level in the 24-level campaign — the test now uses
 * world2-level9, which does not exist.)
 */
const assert = require('node:assert/strict');
const { SaveStore, defaultSave, sanitize } = require('../src/saveStore');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function memStorage(seed) {
  const store = seed ? { ...seed } : {};
  return {
    getItem(k) { return k in store ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; },
  };
}
const KEY = 'penguinPeaksSaveV1';

console.log('PP-52 (brief PP-48) repro — W4+ world records not validated');

check('sanitize() clamps a corrupt worldBest[4] (fish 999, time -3) or resets it', () => {
  const data = defaultSave();
  data.worldBest[4] = { time: -3, fish: 999 };
  data.worldBest[5] = { time: 10, fish: 'not-a-number' };
  sanitize(data);
  const wb4 = data.worldBest[4];
  assert.ok(!wb4 || (typeof wb4.fish === 'number' && wb4.fish <= 25 && wb4.time >= 0),
    'worldBest[4] survived sanitize unvalidated: ' + JSON.stringify(wb4));
  const wb5 = data.worldBest[5];
  assert.ok(!wb5 || (typeof wb5.fish === 'number' && wb5.fish <= 26 && wb5.time >= 0),
    'worldBest[5] survived sanitize unvalidated: ' + JSON.stringify(wb5));
});

check('CONTROL: sanitize() DOES clamp/reset a corrupt worldBest[1..3]', () => {
  const data = defaultSave();
  data.worldBest[1] = { time: -3, fish: 999 };
  sanitize(data);
  assert.ok(!data.worldBest[1] || (data.worldBest[1].fish <= 8 && data.worldBest[1].time >= 0),
    'worldBest[1] survived sanitize unvalidated: ' + JSON.stringify(data.worldBest[1]));
});

check('load() rejects a hand-edited worldBest[4] with impossible fish/time', () => {
  const save = defaultSave();
  save.worldBest[4] = { time: 0.01, fish: 999 };
  save.worldBest[5] = { time: -5, fish: 26 };
  const ss = new SaveStore(memStorage({ [KEY]: JSON.stringify(save) }));
  const res = ss.load();
  assert.strictEqual(res.status, 'ok', 'load status ' + res.status);
  assert.ok(!res.data.worldBest[4] || res.data.worldBest[4].fish <= 25,
    'loaded worldBest[4].fish=' + (res.data.worldBest[4] || {}).fish);
  assert.ok(!res.data.worldBest[5] || res.data.worldBest[5].time >= 0,
    'loaded worldBest[5].time=' + (res.data.worldBest[5] || {}).time);
});

check('sanitize() drops per-level records under level ids that do not exist', () => {
  const data = defaultSave();
  data.levels['world9-level9'] = { bestFish: 9, bestTime: 1, medal: 'gold', secretsFound: [], completed: true };
  /* REVAL2 (WS-FIX6): world1-level3 is a REAL level now (24-level
     campaign) — the orphan stand-in is world2-level9, which does
     not exist (world 2 has 3 levels). */
  data.levels['world2-level9'] = { bestFish: 8, bestTime: 1, medal: 'gold', secretsFound: [], completed: true };
  sanitize(data);
  assert.strictEqual(data.levels['world9-level9'], undefined,
    'orphan record world9-level9 kept: ' + JSON.stringify(data.levels['world9-level9']));
  assert.strictEqual(data.levels['world2-level9'], undefined,
    'orphan record world2-level9 (no such level) kept: ' + JSON.stringify(data.levels['world2-level9']));
});

console.log(failures ? ('PP-52 REPRODUCED: ' + failures + ' check(s) failing — defect present') : 'PP-52 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
