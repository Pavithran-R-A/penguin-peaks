'use strict';
/* PP-78 — residual hardcoded checkpoint indices, spawn references and
 * goal-flag assumptions.
 *
 * startGameAtWorld() activates checkpoints[0]/checkpoints[1] and reads
 * LEVELS[1]/LEVELS[2].spawn; the goal flag pole is built from
 * LEVELS[2].goal; the checkpoint loop keys world unlocks and the
 * double-jump/dash teaches on c.id===1/2; the world-mode end uses
 * checkpoints[G.world-1]. Any level/checkpoint reordering breaks them.
 *
 * Fix: derive everything from level data — the goal-checkpoint of the
 * previous level for W2/W3 starts; a goalFlag:true marker on
 * world3-level1.json for the mid-course flag; end-checkpoint unlocks
 * and move teaches from the checkpoint's level and the next level's
 * mechanics; the world-mode end from the current level's END
 * CHECKPOINT (its island centre — the same island the old
 * checkpoints[G.world-1] pointed at), falling back to the level goal
 * when the level has no end checkpoint (World 3's flag island).
 * WS-CAMP123: Worlds 1-3 are 3-level worlds now and their final
 * levels (L3) carry NO goal checkpoint by design (the annex sits
 * 600 u north — a goal checkpoint there would strand the NEXT world's
 * start in the annex with no live platform). So W2/W3 starts fall
 * back to their own first.spawn, and no previous-world checkpoint is
 * active at those starts; the world-mode end is the final level's
 * goal, reached by playing all 3 levels. (PP-101: the L1 spawns are
 * on the previous world's goal island, not live in world mode.)
 * Usage: node tests/test-pp78.js (wired into run-all.js as pp78).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function unlockedSave() {
  return JSON.stringify({
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 6, schemaVersion: 3, worldBest: {}, levels: {},
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

console.log('PP-78 — starts, checkpoints and the goal flag must come from level data');

check('the mid-course goal flag is marked in level data, and flagPos matches it', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game;
  const flagLv = g.levelById('world3-level1');
  assert.equal(flagLv.goalFlag, true, 'world3-level1 must carry goalFlag:true (the flag level must be data, not LEVELS[2])');
  assert.equal(g.flagPos.x, flagLv.goal.x, 'flagPos.x must equal the flagged level\'s goal');
  assert.equal(g.flagPos.z, flagLv.goal.z, 'flagPos.z must equal the flagged level\'s goal');
});

check('World 2 start falls back to its own first spawn (W1-L3 has no goal checkpoint)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(2);
  const w1cp = g.checkpoints.filter((c) => c.levelId === 'world1-level1');
  assert.equal(w1cp.length, 1, 'setup: expected exactly one World 1 checkpoint');
  assert.equal(w1cp[0].active, false, 'no World 1 checkpoint may be active at a World 2 start (W1-L3 carries no goal checkpoint)');
  const first = g.levelById('world2-level1').spawn;
  assert.ok(G.spawn.x === first.x && G.spawn.z === first.z, 'spawn must be World 2 Level 1\'s spawn');
});

check('World 3 start falls back to its own first spawn (W2-L3 has no goal checkpoint)', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(3);
  const w2cp = g.checkpoints.filter((c) => c.levelId === 'world2-level1');
  assert.equal(w2cp.length, 1, 'setup: expected exactly one World 2 checkpoint');
  assert.equal(w2cp[0].active, false, 'no World 2 checkpoint may be active at a World 3 start (W2-L3 carries no goal checkpoint)');
  const w1cp = g.checkpoints.filter((c) => c.levelId === 'world1-level1');
  assert.equal(w1cp[0].active, false, 'the World 1 checkpoint must NOT activate at a World 3 start');
  const first = g.levelById('world3-level1').spawn;
  assert.ok(G.spawn.x === first.x && G.spawn.z === first.z, 'spawn must be World 3 Level 1\'s spawn');
});

check('World 1 world-mode end is the final level goal, reached by playing all 3 levels', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(1);
  /* WS-CAMP123: multi-level worlds win via the goal trigger (3.4 of
     each level goal point), not the single-level world-end block —
     play L1, L2 and L3 through in turn. Goal points come from the
     level data (WS-REZ: the re-z moved every absolute z). */
  const goals = ['world1-level1', 'world1-level2', 'world1-level3'];
  for (const id of goals) {
    const lv = g.levelById(id);
    G.levelFish[id] = lv.fishRequired;
    G.pos.set(lv.goal.x, lv.goal.top, lv.goal.z);
    G.vel.set(0, 0, 0);
    h.runFrames(10, 1 / 60);
  }
  assert.equal(G.state, 'won', 'standing on the World 1 final goal with full fish must win the world');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-78 CHECKS PASSED');
