'use strict';
/* PP-31 (WS-A, Low) — loop() swallows step() exceptions with no
 * circuit breaker, and the accumulator is left unconsumed.
 * If step() throws (app/index.html:1716-1718), the catch shows the
 * error box but _acc is never decremented and the stall flush is
 * skipped, so _acc grows by one frame's dt every frame, forever, while
 * the same failing step is retried 60x/s. A persistent physics fault
 * therefore leaves the game in a broken-but-running state with
 * unbounded accumulator growth and no recovery attempt.
 * Run: node tests/test-pp31.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-31 — step() exception leaves the accumulator growing');

check('after repeated step() failures the accumulator stays bounded', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.game.G.pos = null; // corrupt the physics state so step() throws
  h.runFrames(60, 1 / 60);
  assert.ok(h.game.G._acc < 0.5, 'accumulator grew unboundedly across 60 failing frames (_acc=' + h.game.G._acc.toFixed(3) + 's)');
});

check('the simulation halts after repeated failures and R restarts it', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.game.G.pos = null; // corrupt the physics state so step() throws
  h.runFrames(60, 1 / 60);
  assert.equal(h.game.G.simHalted, true, 'simulation did not halt after 30 consecutive failures');
  assert.ok(/restart/i.test(h.elsById.errBox.textContent), 'halt message gives no recovery path: "' + h.elsById.errBox.textContent + '"');
  // Restore a valid position (the fault itself was the null pos) and restart.
  h.game.G.pos = h.game.G.spawn.clone();
  h.game.resetGame(true);
  assert.equal(h.game.G.simHalted, false, 'resetGame did not clear the halt');
  assert.equal(h.elsById.errBox.style.display, 'none', 'resetGame did not hide the error box');
  assert.equal(h.game.G.state, 'playing', 'game did not restart after the halt');
  h.runFrames(5, 1 / 60); // stepping resumes without throwing
  assert.ok(h.game.G._acc < 0.5, 'accumulator unbounded after restart');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
