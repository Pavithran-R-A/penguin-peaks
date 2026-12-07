'use strict';
/* PP-73 — per-level save validation permits impossible collectible counts.
 *
 * sanitize() clamps levels[id].bestFish to a generic 0..99, never to
 * the level's actual fish total — a hand-edited save can claim 99
 * fish on an 8-fish level, and the collection totals trust it.
 *
 * Fix: extend the campaign index with per-level fish counts (and
 * secret ids) and clamp bestFish / filter secretsFound against the
 * level's real data; recordLevelRun clamps its input the same way.
 * Usage: node tests/test-pp73.js (wired into run-all.js as pp73).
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
function saveWithLevels(levels) {
  return JSON.stringify({
    bestZone: [0, 0, 0], lifetimeFish: 0, wins: 0, bestTime: 0, ach: {},
    unlockedWorld: 1, schemaVersion: 3, worldBest: {}, levels: levels,
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

console.log('PP-73 — per-level records must be validated against level metadata');

check('bestFish above a level\'s real fish total is clamped to that total', () => {
  const store = new SaveStore(memStorage({ penguinPeaksSaveV1: saveWithLevels({
    'world1-level1': { bestFish: 999, bestTime: 50, medal: 'gold', secretsFound: [], completed: true },
  }) }));
  const r = store.load();
  assert.equal(r.status, 'ok', 'setup: save did not load');
  // world1-level1 has 8 fish — 999 (and the old generic 99) are both impossible.
  assert.equal(r.data.levels['world1-level1'].bestFish, 8,
    'bestFish must clamp to the level\'s 8 fish (got ' + r.data.levels['world1-level1'].bestFish + ')');
});

check('a legitimate bestFish below the total survives unchanged', () => {
  const store = new SaveStore(memStorage({ penguinPeaksSaveV1: saveWithLevels({
    'world4-level3': { bestFish: 7, bestTime: 50, medal: 'silver', secretsFound: [], completed: true },
  }) }));
  const r = store.load();
  assert.equal(r.data.levels['world4-level3'].bestFish, 7, 'legitimate bestFish changed on load');
});

check('secretsFound keeps only secrets that exist in the level data', () => {
  const store = new SaveStore(memStorage({ penguinPeaksSaveV1: saveWithLevels({
    'world4-level1': { bestFish: 6, bestTime: 50, medal: 'bronze', secretsFound: ['w4l1-hidden-ledge', 'bogus-secret', 'w4l1-hidden-ledge'], completed: true },
  }) }));
  const r = store.load();
  assert.deepEqual(r.data.levels['world4-level1'].secretsFound, ['w4l1-hidden-ledge'],
    'unknown secret ids must be dropped from the record');
});

check('recordLevelRun never records more fish than the level contains', () => {
  const store = new SaveStore(memStorage());
  const data = defaultSave();
  store.recordLevelRun(data, 'world1-level1', { fish: 999, time: 95, medal: 'gold', completed: true, valid: true });
  assert.equal(data.levels['world1-level1'].bestFish, 8,
    'recordLevelRun must cap fish at the level total (got ' + data.levels['world1-level1'].bestFish + ')');
  assert.equal(data.bestRuns['world1-level1'].fish, 8, 'bestRuns fish must be capped too');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-73 CHECKS PASSED');
