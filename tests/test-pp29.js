'use strict';
/* PP-29 (WS-A, Medium) — Crabs patrol straight through the "safe
 * island" checkpoint spawns.
 * The teach banners promise "You are on a safe island — practise here"
 * (app/index.html:1572, 1579), but makeCrab(0,-32,1.2,3.2,'x',1.5)
 * (line 591) patrols x -3.2..+3.2 at z=-32 — directly through the
 * Checkpoint 1 spawn (0,1.2,-32) — and makeCrab(0,-75,3.1,3.4,'x',1.8)
 * (line 593) does the same at Checkpoint 2. A player standing still
 * reading the teach banner, or respawning at the checkpoint and not
 * moving instantly, takes a hit on the island the game just called safe.
 * Run: node tests/test-pp29.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-29 — crab patrols through the safe-island checkpoint spawn');

check('standing still at the Checkpoint 1 spawn takes no damage', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  const G = h.game.G;
  G.pos.set(0, 1.2, -32); // CP1 spawn, on the "safe island"
  G.invuln = 0;
  const crab = h.game.enemies[0];
  crab.t = 0; // patrol offset sin(0)*3.2 = 0: crab is exactly at the spawn
  crab.mesh.position.set(0, 1.2, -32);
  h.runFrames(1, 1 / 60);
  assert.equal(G.hearts, 3, 'crab patrolling through the CP1 spawn hit the standing player (hearts=' + G.hearts + ')');
});

check('standing still at the Checkpoint 2 spawn takes no damage', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  const G = h.game.G;
  G.pos.set(0, 3.1, -75); // CP2 spawn
  G.invuln = 0;
  const crab = h.game.enemies[2]; // makeCrab(0,-75,3.1,3.4,'x',1.8)
  crab.t = 0;
  crab.mesh.position.set(0, 3.1, -75);
  h.runFrames(1, 1 / 60);
  assert.equal(G.hearts, 3, 'crab patrolling through the CP2 spawn hit the standing player (hearts=' + G.hearts + ')');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
