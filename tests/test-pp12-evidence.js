'use strict';
/* WS-A Phase A evidence for PP-12 (terminal-state processing).
 * Fatal damage from a crab, followed in the SAME physics step by a fish
 * pickup and a checkpoint activation: step() never returns early after
 * gameOver(), so the dead run still collects and still checkpoints.
 * Setup: 1 heart, player on the World 2 fish at (-2,1.2,-31) with the
 * CP1 crab parked on top of the player (enemy[0] patrols (0,-32) ±3.2).
 * Run: node tests/test-pp12-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-12 evidence — terminal-state processing');

check('fatal crab hit must not collect a fish in the same step', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  const G = h.game.G;
  G.pos.set(-2, 1.2, -31); // on top of the fish at (-2,2.2,-31)
  G.hearts = 1;
  G.invuln = 0;
  const crab = h.game.enemies[0];
  crab.t = -0.675; // sin(t)*3.2 = -2: crab sits at x=-2
  crab.mesh.position.set(-2, 1.2, -32);
  const fishBefore = G.fish;
  h.runFrames(1, 1 / 60);
  assert.equal(G.state, 'over', 'expected game over after the fatal hit, got ' + G.state);
  assert.equal(G.fish, fishBefore, 'fish collected AFTER fatal damage in the same step (fish=' + G.fish + ')');
});

check('fatal crab hit must not activate a checkpoint in the same step', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  const G = h.game.G;
  G.pos.set(-2, 1.2, -31); // within CP1 trigger radius (3.4 of (0,-32))
  G.hearts = 1;
  G.invuln = 0;
  const crab = h.game.enemies[0];
  crab.t = -0.675;
  crab.mesh.position.set(-2, 1.2, -32);
  h.runFrames(1, 1 / 60);
  assert.equal(G.state, 'over', 'expected game over, got ' + G.state);
  assert.equal(h.game.checkpoints[0].active, false, 'checkpoint 1 activated AFTER fatal damage in the same step (and unlocked World 2)');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
