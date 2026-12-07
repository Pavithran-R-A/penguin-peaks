'use strict';
/* PP-80 — validate bestRuns against actual level IDs, record
 * eligibility and collectible limits.
 *
 * sanitize() only checks bestRuns entries for time > 0: an entry
 * under a level id that does not exist is kept, an entry with
 * valid:false (never a record) is kept, and fish is never capped —
 * a hand-edited save can claim a 99-fish best run on an 8-fish level.
 *
 * Fix: drop bestRuns entries for unknown level ids (when an index is
 * present), entries with valid !== true, and entries whose fish is
 * missing / non-integer / negative / above the level's real fish
 * total; recordLevelRun clamps fish to the level total as well.
 * Usage: node tests/test-pp80.js (wired into run-all.js as pp80).
 */
const assert = require('node:assert/strict');
const { SaveStore, defaultSave } = require('../src/saveStore');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function memStorage(seed) {
  const store = Object.assign({}, seed || {});
  return {
    _store: store,
    getItem(k) { return k in store ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; },
  };
}
function saveWithBestRuns(bestRuns) {
  return JSON.stringify({
    bestZone: [0, 0, 0], lifetimeFish: 0, wins: 0, bestTime: 0, ach: {},
    unlockedWorld: 1, schemaVersion: 3, worldBest: {}, levels: {},
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: bestRuns,
  });
}

console.log('PP-80 — bestRuns must be validated against level ids, eligibility and fish limits');

check('orphan, ineligible and over-cap bestRuns are dropped on load', () => {
  const store = new SaveStore(memStorage({ penguinPeaksSaveV1: saveWithBestRuns({
    'no-such-level': { time: 50, valid: true, fish: 3 },
    'world1-level1': { time: 60, valid: false, fish: 8 },
    'world2-level1': { time: 80, valid: true, fish: 9 }, // W2 has 8 fish
    'world4-level1': { time: 70, valid: true, fish: 8 }, // legitimate
  }) }));
  const r = store.load();
  assert.equal(r.status, 'ok', 'setup: save did not load');
  assert.deepEqual(Object.keys(r.data.bestRuns), ['world4-level1'],
    'only the legitimate record may survive (got ' + JSON.stringify(r.data.bestRuns) + ')');
  assert.equal(r.data.bestRuns['world4-level1'].time, 70, 'legitimate record time changed');
});

check('a valid best run with fish at the level cap survives', () => {
  const store = new SaveStore(memStorage({ penguinPeaksSaveV1: saveWithBestRuns({
    'world1-level1': { time: 95, valid: true, fish: 8 },
  }) }));
  const r = store.load();
  assert.equal(r.data.bestRuns['world1-level1'].time, 95, 'legitimate best run was dropped');
  assert.equal(r.data.bestRuns['world1-level1'].fish, 8, 'legitimate best run fish changed');
});

check('recordLevelRun caps the stored bestRuns fish at the level total', () => {
  const store = new SaveStore(memStorage());
  const data = defaultSave();
  store.recordLevelRun(data, 'world2-level1', { fish: 42, time: 90, medal: 'gold', completed: true, valid: true });
  assert.equal(data.bestRuns['world2-level1'].fish, 8,
    'bestRuns fish must cap at the level total (got ' + data.bestRuns['world2-level1'].fish + ')');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-80 CHECKS PASSED');
