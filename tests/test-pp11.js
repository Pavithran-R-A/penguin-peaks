'use strict';
/* PP-11 — broken individual-world objectives.
 * Baseline: startGameAtWorld(2/3) starts with 0 fish but the only victory
 * is the 20-fish full-adventure flag win. From World 2 only 16 fish are
 * reachable (zones 2+3) and from World 3 only 8 — both starts are
 * unwinnable, and a world run would have to contaminate the adventure
 * speedrun record to count at all.
 * Repair: a per-world challenge mode — collect that world's 8 fish and
 * reach its end (Checkpoint 1 / Checkpoint 2 / flag). World wins record
 * a per-world best (saveData.worldBest) and never touch the adventure
 * bestTime / wins / speedrun achievements.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');
const fs = require('fs');
const path = require('path');
/* WS-REZ: every fish/goal spot comes from the level JSONs — the re-z
   moved every absolute z, so no coordinate is hardcoded here. */
function levelJson(id) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', id + '.json'), 'utf8'));
}
function fishSpots(id) { return levelJson(id).fish.map((f) => [f.x, f.y, f.z]); }
function goalSpot(id) { const g = levelJson(id).goal; return [g.x, g.top, g.z]; }

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-11 individual-world objectives');

const UNLOCKED = JSON.stringify({ unlockedWorld: 3 });
/* Fish spots per zone, from the level data (x, y, z). Worlds 1-3 are
   3-level worlds now — multi-level worlds win via the goal trigger
   (3.4 of the level goal point), not the single-level world-end
   block, so the run stands ON each goal. */
const ZONE2 = fishSpots('world2-level1');
const ZONE3 = fishSpots('world3-level1');
const W2L2 = fishSpots('world2-level2');
const W2L3 = fishSpots('world2-level3');
const W3L2 = fishSpots('world3-level2');
const W3L3 = fishSpots('world3-level3');
const GOAL2 = ['world2-level1', 'world2-level2', 'world2-level3'].map(goalSpot);
const GOAL3 = ['world3-level1', 'world3-level2', 'world3-level3'].map(goalSpot);
function standOnGoal(h, g) {
  h.game.G.pos.set(g[0], g[1], g[2]);
  h.runFrames(3, 1 / 60);
}
function winWorld(h, l1, l2, l3, goals) {
  collectSpots(h, l1); standOnGoal(h, goals[0]);
  collectSpots(h, l2); standOnGoal(h, goals[1]);
  collectSpots(h, l3); standOnGoal(h, goals[2]);
}

function collectSpots(h, spots) {
  h.game.G.invuln = 999; // keep stray crabs out of this objective test
  for (const s of spots) {
    h.game.G.pos.set(s[0], s[1] - 0.9, s[2]);
    h.runFrames(2, 1 / 60);
  }
}

check('World 2 challenge is winnable: 26 world-2 fish + final goal wins', () => {
  const h = loadGame({ save: UNLOCKED });
  h.game.startGameAtWorld(2);
  assert.equal(h.game.G.mode, 'world');
  assert.equal(h.game.G.world, 2);
  winWorld(h, ZONE2, W2L2, W2L3, GOAL2);
  assert.equal(h.game.G.zoneFish[1], 26, 'zone-2 fish collected: ' + h.game.G.zoneFish[1]);
  assert.equal(h.game.G.state, 'won', 'world 2 challenge did not end in a win');
  assert.ok(h.game.save.worldBest[2], 'no per-world best recorded for World 2');
  assert.equal(h.game.save.worldBest[2].fish, 26, 'world best fish is not 26');
});

check('World 3 challenge is winnable: 26 world-3 fish + flag wins', () => {
  const h = loadGame({ save: UNLOCKED });
  h.game.startGameAtWorld(3);
  winWorld(h, ZONE3, W3L2, W3L3, GOAL3);
  assert.equal(h.game.G.zoneFish[2], 26, 'zone-3 fish collected: ' + h.game.G.zoneFish[2]);
  assert.equal(h.game.G.state, 'won', 'world 3 challenge did not end in a win');
  assert.ok(h.game.save.worldBest[3], 'no per-world best recorded for World 3');
});

check('reaching the world end with fewer than 8 fish does NOT win', () => {
  const h = loadGame({ save: UNLOCKED });
  h.game.startGameAtWorld(2);
  collectSpots(h, ZONE2.slice(0, 5));
  assert.equal(h.game.G.zoneFish[1], 5);
  standOnGoal(h, GOAL2[0]);
  assert.equal(h.game.G.state, 'playing', 'level ended early with only 5/8 fish');
  // Finish the set and come back: the level must chain, not win yet.
  collectSpots(h, ZONE2.slice(5));
  assert.equal(h.game.G.zoneFish[1], 8);
  standOnGoal(h, GOAL2[0]);
  assert.equal(h.game.G.levelId, 'world2-level2', 'did not chain to L2 after completing the set');
  assert.equal(h.game.G.state, 'playing', 'world ended after L1 alone');
  // Finish L2 + L3: the win must trigger at the final goal.
  collectSpots(h, W2L2); standOnGoal(h, GOAL2[1]);
  collectSpots(h, W2L3); standOnGoal(h, GOAL2[2]);
  assert.equal(h.game.G.state, 'won', 'world did not win after completing the set');
});

check('world-mode wins never contaminate adventure records', () => {
  const h = loadGame({ save: UNLOCKED });
  h.game.startGameAtWorld(2);
  h.game.G.time = 30;
  winWorld(h, ZONE2, W2L2, W2L3, GOAL2);
  assert.equal(h.game.G.state, 'won');
  assert.equal(h.game.save.bestTime, 0, 'world win wrote the adventure bestTime');
  assert.equal(h.game.save.wins, 0, 'world win counted as an adventure win');
  assert.ok(!h.game.save.ach.ACH_FIRST_WIN, 'world win unlocked the adventure First Win achievement');
  assert.ok(!h.game.save.ach.ACH_SPEEDY, 'world win unlocked the Speedy achievement');
  // And an adventure win still records normally afterwards.
  h.game.resetGame(true);
  h.game.G.time = 50.4;
  h.game.G.fish = 20;
  h.game.winGame();
  assert.equal(h.game.save.bestTime, 50.4, 'adventure bestTime not recorded after a world run');
  assert.equal(h.game.save.wins, 1, 'adventure win not counted');
});

check('HUD shows the world target (8), not the adventure target (20)', () => {
  const h = loadGame({ save: UNLOCKED });
  h.game.startGameAtWorld(2);
  const target = h.document.getElementById('fishTarget').textContent;
  assert.ok(/\/ 8/.test(target), 'HUD target is not 8 in world mode: ' + JSON.stringify(target));
  /* WS-CAMP123: multi-level worlds name the per-level target ('in this
     level'); single-level worlds say 'in this world'. */
  assert.ok(/level/i.test(target), 'HUD does not say this is a per-level target: ' + JSON.stringify(target));
  const obj = h.document.getElementById('objective').textContent;
  assert.ok(/World 2/.test(obj) && /8 fish/.test(obj), 'objective line wrong in world mode: ' + obj);
});

if (failures) { console.log(`PP-11: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-11: ALL PASS');
