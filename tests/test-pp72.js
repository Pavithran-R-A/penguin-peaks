'use strict';
/* PP-72 — historical campaign best times are incomparable after expansion.
 *
 * saveData.bestTime is stored bare, with no record of which campaign
 * it was set on. A 100 s time from the 3-world adventure era is still
 * compared against 12-level (soon 24-level) campaign runs, so no
 * current win can ever beat it and the record is meaningless.
 *
 * Fix: version competitive records — bestTimeCampaign {levels, worlds}
 * stamped when a best is set, worldBest[w].levels, and the WIN
 * comparisons are version-aware: a record stamped with another
 * campaign shape never blocks a current-campaign win (the first such
 * win supersedes it however slow it is, archiving the old record to
 * legacyBestTimes / legacyWorldBests — preserved, never compared).
 * Load and migration NEVER retire a record: the frozen M2g/PP-08
 * guarantees require migration/load to preserve bestTime, so a
 * 3-world-era best survives load stamped {levels:3, worlds:3} and is
 * superseded only by actually winning on the current campaign.
 * Usage: node tests/test-pp72.js (wired into run-all.js as pp72).
 */
const assert = require('node:assert/strict');
const { SaveStore, defaultSave, migrate } = require('../src/saveStore');
const { loadGame } = require('./harness');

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
function unlockedSave(extra) {
  const base = {
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 6, schemaVersion: 3, worldBest: {}, levels: {},
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  };
  return JSON.stringify(Object.assign(base, extra || {}));
}

console.log('PP-72 — competitive records must be versioned by campaign');

check('a 3-world-era bestTime survives load, stamped with its campaign — it is superseded by winning, not retired by loading', () => {
  const save = unlockedSave({ bestTime: 100, bestTimeCampaign: { levels: 3, worlds: 3 } });
  const store = new SaveStore(memStorage({ penguinPeaksSaveV1: save }));
  const r = store.load();
  assert.equal(r.status, 'ok', 'setup: save did not load');
  assert.equal(r.data.bestTime, 100, 'load must preserve bestTime (frozen M2g/PP-08 guarantee)');
  assert.equal(r.data.bestTimeCampaign.levels, 3, 'the 3-world stamp must survive load');
  assert.equal(r.data.bestTimeCampaign.worlds, 3, 'the 3-world stamp must survive load');
  assert.equal((r.data.legacyBestTimes || []).length, 0, 'nothing is archived by loading');
});

check('a current-campaign bestTime is kept and compared', () => {
  const save = unlockedSave({ bestTime: 400, bestTimeCampaign: { levels: 24, worlds: 8 } });
  const store = new SaveStore(memStorage({ penguinPeaksSaveV1: save }));
  const r = store.load();
  assert.equal(r.data.bestTime, 400, 'current-campaign best must survive load');
  assert.equal((r.data.legacyBestTimes || []).length, 0, 'no legacy archive expected');
});

check('a stale per-world best survives load with its stamp — it is superseded by winning, not retired by loading', () => {
  const save = unlockedSave({
    worldBest: { 4: { time: 60, fish: 25, levels: 2 } }, // W4 has 3 levels now
  });
  const store = new SaveStore(memStorage({ penguinPeaksSaveV1: save }));
  const r = store.load();
  assert.ok(r.data.worldBest[4], 'load must preserve the stale W4 record');
  assert.equal(r.data.worldBest[4].time, 60, 'stale W4 time must survive load');
  assert.equal(r.data.worldBest[4].levels, 2, 'the 2-level stamp must survive load');
  assert.equal((r.data.legacyWorldBests || []).length, 0, 'nothing is archived by loading');
});

check('migrating a v1/v2 save preserves its bestTime, stamped as a 3-world record', () => {
  const v2 = { schemaVersion: 2, bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 115, ach: {}, unlockedWorld: 3 };
  const data = migrate(v2);
  assert.equal(data.bestTime, 115, 'migration must preserve bestTime (frozen M2g guarantee)');
  assert.equal(data.bestTimeCampaign.levels, 3, 'migrated record must be marked 3-world (levels)');
  assert.equal(data.bestTimeCampaign.worlds, 3, 'migrated record must be marked 3-world (worlds)');
  assert.equal((data.legacyBestTimes || []).length, 0, 'nothing is archived by migrating');
});

check('a campaign win supersedes a stale-campaign record even when slower, and archives it', () => {
  const h = loadGame({ save: unlockedSave({ bestTime: 100, bestTimeCampaign: { levels: 3, worlds: 3 } }) });
  const g = h.game, G = g.G;
  assert.equal(g.save.bestTime, 100, 'setup: stale bestTime must survive load');
  g.startGame();
  G.time = 400; G.hearts = 3; G.tookDamage = false; G.runInvalid = false;
  g.winGame();
  /* 400 s is SLOWER than the stale 100 s — under raw comparison it
     could never become the best. Version-aware comparison supersedes
     the 3-world record anyway: this is the PP-72 fix. */
  assert.equal(g.save.bestTime, 400, 'the 24-level win must become the new best despite being slower than the stale record');
  /* Field-by-field, not deepEqual: the stamp is built inside the game's
     vm sandbox, whose Object.prototype differs from the test host's —
     deepStrictEqual rejects it on prototype alone. */
  assert.equal(g.save.bestTimeCampaign.levels, 24, 'new best must be stamped with the current campaign (levels)');
  assert.equal(g.save.bestTimeCampaign.worlds, 8, 'new best must be stamped with the current campaign (worlds)');
  assert.equal(g.save.legacyBestTimes.length, 1, 'the superseded record must be archived');
  assert.equal(g.save.legacyBestTimes[0].time, 100, 'archived old best wrong');
  assert.equal(g.save.legacyBestTimes[0].levels, 3, 'archived record must keep its 3-world stamp');
});

check('a world win supersedes a stale-shape world best even when slower, and archives it', () => {
  const h = loadGame({ save: unlockedSave({
    worldBest: { 4: { time: 60, fish: 25, levels: 2 } }, // W4 has 3 levels now
  }) });
  const g = h.game, G = g.G;
  assert.equal(g.save.worldBest[4].time, 60, 'setup: stale W4 record must survive load');
  G.mode = 'world'; G.world = 4; G.time = 200; G.runInvalid = false;
  G.levelFish = { 'world4-level1': 8, 'world4-level2': 8, 'world4-level3': 9 };
  g.winWorld();
  /* 200 s is SLOWER than the stale 60 s — version-aware comparison
     supersedes the 2-level-era record anyway. */
  assert.equal(g.save.worldBest[4].time, 200, 'the current-shape win must become the new world best despite being slower');
  assert.equal(g.save.worldBest[4].levels, 3, 'new world best must be stamped with the current level count');
  assert.equal(g.save.legacyWorldBests.length, 1, 'the superseded world record must be archived');
  assert.equal(g.save.legacyWorldBests[0].world, 4, 'archived world wrong');
  assert.equal(g.save.legacyWorldBests[0].time, 60, 'archived world time wrong');
  assert.equal(g.save.legacyWorldBests[0].levels, 2, 'archived record must keep its 2-level stamp');
});

check('defaultSave carries the versioning fields', () => {
  const d = defaultSave();
  assert.ok('bestTimeCampaign' in d, 'defaultSave must have bestTimeCampaign');
  assert.ok(Array.isArray(d.legacyBestTimes), 'defaultSave must have legacyBestTimes');
  assert.ok(Array.isArray(d.legacyWorldBests), 'defaultSave must have legacyWorldBests');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-72 CHECKS PASSED');
