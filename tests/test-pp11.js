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

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-11 individual-world objectives');

const UNLOCKED = JSON.stringify({ unlockedWorld: 3 });
/* Fish spots per zone, from the level data (x, y, z). */
const ZONE2 = [[0, 2.7, -42], [0, 3.2, -51], [-4, 3.6, -60], [4, 4.0, -67],
  [-2.5, 4.1, -74], [3, 4.1, -77], [0, 6.4, -55], [-2, 3.6, -62]];
const ZONE3 = [[0, 4.6, -85], [0, 5.1, -93], [-3.5, 5.6, -101], [3, 6.1, -108],
  [-3, 6.2, -115], [3.5, 6.2, -119], [-12, 4.6, -85], [-2, 6.2, -113]];

function collectSpots(h, spots) {
  h.game.G.invuln = 999; // keep stray crabs out of this objective test
  for (const s of spots) {
    h.game.G.pos.set(s[0], s[1] - 0.9, s[2]);
    h.runFrames(2, 1 / 60);
  }
}

check('World 2 challenge is winnable: 8 zone-2 fish + Checkpoint 2 wins', () => {
  const h = loadGame({ save: UNLOCKED });
  h.game.startGameAtWorld(2);
  assert.equal(h.game.G.mode, 'world');
  assert.equal(h.game.G.world, 2);
  collectSpots(h, ZONE2);
  assert.equal(h.game.G.zoneFish[1], 8, 'zone-2 fish collected: ' + h.game.G.zoneFish[1]);
  h.game.G.pos.set(0, 3.1, -75); // Checkpoint 2 island
  h.runFrames(3, 1 / 60);
  assert.equal(h.game.G.state, 'won', 'world 2 challenge did not end in a win');
  assert.ok(h.game.save.worldBest[2], 'no per-world best recorded for World 2');
  assert.equal(h.game.save.worldBest[2].fish, 8, 'world best fish is not 8');
});

check('World 3 challenge is winnable: 8 zone-3 fish + flag wins', () => {
  const h = loadGame({ save: UNLOCKED });
  h.game.startGameAtWorld(3);
  collectSpots(h, ZONE3);
  assert.equal(h.game.G.zoneFish[2], 8, 'zone-3 fish collected: ' + h.game.G.zoneFish[2]);
  h.game.G.pos.set(0, 5.2, -117); // flag island
  h.runFrames(3, 1 / 60);
  assert.equal(h.game.G.state, 'won', 'world 3 challenge did not end in a win');
  assert.ok(h.game.save.worldBest[3], 'no per-world best recorded for World 3');
});

check('reaching the world end with fewer than 8 fish does NOT win', () => {
  const h = loadGame({ save: UNLOCKED });
  h.game.startGameAtWorld(2);
  collectSpots(h, ZONE2.slice(0, 5));
  assert.equal(h.game.G.zoneFish[1], 5);
  h.game.G.pos.set(0, 3.1, -75);
  h.runFrames(3, 1 / 60);
  assert.equal(h.game.G.state, 'playing', 'world ended early with only 5/8 fish');
  // Finish the set and come back: the win must still trigger.
  collectSpots(h, ZONE2.slice(5));
  assert.equal(h.game.G.zoneFish[1], 8);
  h.game.G.pos.set(0, 3.1, -75);
  h.runFrames(3, 1 / 60);
  assert.equal(h.game.G.state, 'won', 'world did not win after completing the set');
});

check('world-mode wins never contaminate adventure records', () => {
  const h = loadGame({ save: UNLOCKED });
  h.game.startGameAtWorld(2);
  h.game.G.time = 30;
  collectSpots(h, ZONE2);
  h.game.G.pos.set(0, 3.1, -75);
  h.runFrames(3, 1 / 60);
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
  assert.ok(/world/i.test(target), 'HUD does not say this is a world target: ' + JSON.stringify(target));
  const obj = h.document.getElementById('objective').textContent;
  assert.ok(/World 2/.test(obj) && /8 fish/.test(obj), 'objective line wrong in world mode: ' + obj);
});

if (failures) { console.log(`PP-11: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-11: ALL PASS');
