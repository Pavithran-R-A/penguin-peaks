'use strict';
/* PP-75 — next-world unlock changes occur after persistence.
 *
 * completeLevel() calls persist() right after recordLevelRun, and
 * only then advances saveData.unlockedWorld — with no second persist.
 * The level completion is durable while the unlock it earned lives
 * only in memory until some later write happens to flush it.
 *
 * Fix: make progression durable as one transaction — all state
 * mutations (record + levelsDone + chaining + unlock) first, then a
 * single persist() at the end of the chaining path.
 * Usage: node tests/test-pp75.js (wired into run-all.js as pp75).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function saveWithUnlock(unlockedWorld) {
  return JSON.stringify({
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: unlockedWorld, schemaVersion: 3, worldBest: {}, levels: {},
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}
function storedUnlock(h) {
  const raw = h.ls._store.penguinPeaksSaveV1;
  assert.ok(raw, 'setup: no save was persisted');
  return JSON.parse(raw).unlockedWorld;
}

console.log('PP-75 — world unlocks must be durable in the same write as the completion');

check('completing World 3 in adventure persists unlockedWorld 4 in the same write', () => {
  const h = loadGame({ save: saveWithUnlock(3) });
  const g = h.game, G = g.G;
  g.startGame();
  /* WS-CAMP123: World 3 is 3 levels now — complete all three to cross
     into World 4. */
  G.levelId = 'world3-level1';
  G.levelFish = { 'world3-level1': 8 };
  G.levelStartTime = 0; G.time = 90; G.levelsDone = {};
  g.completeLevel();
  assert.equal(G.levelId, 'world3-level2', 'setup: run did not chain into W3-L2');
  G.levelFish = { 'world3-level2': 9 };
  g.completeLevel();
  assert.equal(G.levelId, 'world3-level3', 'setup: run did not chain into W3-L3');
  G.levelFish = { 'world3-level3': 9 };
  g.completeLevel();
  assert.equal(G.levelId, 'world4-level1', 'setup: run did not chain into World 4');
  assert.equal(g.save.unlockedWorld, 4, 'setup: in-memory unlock missing');
  assert.equal(storedUnlock(h), 4,
    'stored save still says unlockedWorld ' + storedUnlock(h) + ' — the unlock was never persisted');
});

check('the stored save also carries the completed level record (one transaction)', () => {
  const h = loadGame({ save: saveWithUnlock(3) });
  const g = h.game, G = g.G;
  g.startGame();
  G.levelId = 'world3-level1';
  G.levelFish = { 'world3-level1': 8 };
  G.levelStartTime = 0; G.time = 90; G.levelsDone = {};
  g.completeLevel();
  G.levelFish = { 'world3-level2': 9 };
  g.completeLevel();
  G.levelFish = { 'world3-level3': 9 };
  g.completeLevel();
  const stored = JSON.parse(h.ls._store.penguinPeaksSaveV1);
  assert.equal(stored.unlockedWorld, 4, 'stored unlock missing');
  assert.equal(stored.levels['world3-level1'].completed, true, 'stored level record missing');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-75 CHECKS PASSED');
