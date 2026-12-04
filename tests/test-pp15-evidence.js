'use strict';
/* WS-A Phase A evidence for PP-15 (stuck slide input).
 * clearAllInput() (app/index.html:1132) clears activeCodes, touchHeld,
 * gamepadHeld, padSlideHeld, jumpQueued and dashQueued — but NOT the
 * keyboard/touch level variable slideHeld (declared line 719). So a
 * belly slide held across a focus loss survives the recovery: the key
 * is released while tabbed out (release never delivered), the game
 * auto-pauses, and on resume the penguin slides with no input held.
 * The slide runs SOUTH here so the penguin stays on the big start
 * island (z clamps at 9) instead of sliding off the north edge.
 * Run: node tests/test-pp15-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-15 evidence — stuck slide input after focus loss');

function slidingSetup() {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.keyDown('KeyS'); // run south
  h.runSeconds(0.8, 60);
  h.keyDown('KeyX'); // hold slide
  h.runFrames(20, 1 / 60);
  assert.equal(h.game.G.sliding, true, 'setup failed: slide did not engage');
  return h;
}

check('focus loss clears the held slide input (slideHeld)', () => {
  const h = slidingSetup();
  h.dispatchWindow('blur'); // Alt+Tab; the X release is never delivered
  assert.equal(h.game.slideHeld, false, 'slideHeld still true after focus-loss recovery');
});

check('after focus loss + resume, the penguin does not slide with no input held', () => {
  const h = slidingSetup();
  h.dispatchWindow('blur');
  // No keyUp for X or S: both releases were missed while tabbed out.
  h.keyDown('KeyP'); // deliberate resume (P)
  h.runFrames(20, 1 / 60);
  assert.equal(h.game.G.sliding, false, 'penguin is belly-sliding after resume with no slide key held');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
