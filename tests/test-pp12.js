'use strict';
/* PP-12 — terminal-state processing is not atomic.
 * Baseline: fatal damage in the hazard/enemy step is followed by fish
 * collection, checkpoint activation and victory processing in the SAME
 * physics step (the code keeps running after gameOver() flips the state).
 * Repair: once a terminal transition fires (game over / win / respawn
 * keeps playing), no further gameplay event in that step may fire.
 * Acceptance: simultaneous fatal damage + fish, fatal damage + checkpoint,
 * fatal damage + flag, and a fatal fall + fish — the post-terminal event
 * must not happen, and a legit same-step fish-then-win still works.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-12 terminal-state processing');

check('fatal spike damage + fish in the same step: fish is NOT collected', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.hearts = 1; h.game.G.invuln = 0;
  const f = h.game.fishes[2]; // fish at (3.5,2.1,-24)
  f.mesh.position.set(1.2, 1.2, -24); // move it onto the spike at (1.2,-24)
  h.game.G.pos.set(1.2, 1.1, -24);
  h.runFrames(3, 1 / 60);
  assert.equal(h.game.G.state, 'over', 'game did not end on the fatal spike');
  assert.equal(h.game.G.hearts, 0);
  assert.equal(h.game.G.fish, 0, 'fish was collected after fatal damage in the same step');
  assert.equal(f.taken, false, 'fish marked taken after fatal damage');
});

check('fatal crab damage + checkpoint in the same step: checkpoint NOT activated', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.hearts = 1; h.game.G.invuln = 0;
  // Park the penguin on Checkpoint 1 and drag a crab onto it: the crab
  // patrols x in [-3.2, 3.2] around (0,-32); freeze it on the penguin.
  const crab = h.game.enemies[0];
  crab.mesh.position.set(0, 1.2, -32);
  crab.cx = 0; crab.cz = -32; crab.range = 0;
  h.game.G.pos.set(0, 1.2, -32);
  h.runFrames(3, 1 / 60);
  assert.equal(h.game.G.state, 'over', 'game did not end on the fatal crab hit');
  assert.equal(h.game.checkpoints[0].active, false,
    'checkpoint activated after fatal damage in the same step');
  assert.equal(h.game.G.level, 1, 'level advanced after fatal damage');
});

check('fatal fall + fish: falling below the world does not collect on the way out', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.hearts = 1; h.game.G.invuln = 0;
  const f = h.game.fishes[0]; // fish at (0,1.0,-9.5)
  f.mesh.position.set(0, -8.6, 2); // into the fall path, within pickup range of y=-9.5
  h.game.G.pos.set(0, -9.5, 2); // already below the -9 line: the fall fires on step 1
  h.game.G.vy = -5;
  h.runFrames(3, 1 / 60);
  assert.equal(h.game.G.state, 'over', 'game did not end on the fatal fall');
  assert.equal(h.game.G.fish, 0, 'fish was collected during the fatal fall step');
});

check('non-fatal damage in the same step as a fish still collects the fish', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.hearts = 3; h.game.G.invuln = 0;
  const f = h.game.fishes[2];
  f.mesh.position.set(1.2, 1.2, -24);
  h.game.G.pos.set(1.2, 1.1, -24);
  h.runFrames(3, 1 / 60);
  assert.equal(h.game.G.state, 'playing', 'game ended on non-fatal damage');
  assert.equal(h.game.G.hearts, 2, 'damage was not applied');
  assert.equal(h.game.G.fish, 1, 'fish was not collected on a surviving step');
});

check('legit win still works: 20th fish then flag in the same run', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.fish = 19;
  const f = h.game.fishes[16]; // fish at (3.5,6.2,-119), on the flag island
  f.mesh.position.set(0.5, 6.2, -117);
  h.game.G.pos.set(0, 5.2, -117);
  h.runFrames(5, 1 / 60);
  assert.equal(h.game.G.fish, 20, '20th fish was not collected at the flag');
  assert.equal(h.game.G.state, 'won', 'win did not fire after the 20th fish at the flag');
});

if (failures) { console.log(`PP-12: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-12: ALL PASS');
