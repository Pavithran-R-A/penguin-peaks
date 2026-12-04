'use strict';
/* WS-A Phase A evidence for PP-19 (dash and belly-slide overlap).
 * There is no explicit movement-state model. Slide engagement refuses
 * to start while dashT>0, but dash engagement has NO sliding check, so
 * a dash fired mid-slide leaves BOTH states active at once: the dash
 * block writes vel=25 in the dash direction and the slide block in the
 * same step lerps vel back toward slideDir*11 — contradictory physics
 * from one input, with no defined winner.
 * Run: node tests/test-pp19-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-19 evidence — dash and belly-slide overlap');

check('dash and slide are mutually exclusive (dash fired mid-slide)', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.hasDash = true;
  h.runFrames(5, 1 / 60);
  h.keyDown('KeyW'); // run north
  h.runSeconds(1, 60);
  h.keyDown('KeyX'); // hold slide
  h.runFrames(20, 1 / 60);
  assert.equal(h.game.G.sliding, true, 'setup failed: slide did not engage');
  h.keyDown('ShiftLeft'); // dash while sliding
  h.runFrames(1, 1 / 60);
  assert.ok(h.game.G.dashT > 0, 'setup failed: dash did not engage');
  assert.equal(h.game.G.sliding, false, 'dash and slide are BOTH active at once (sliding=true, dashT=' + h.game.G.dashT.toFixed(3) + ')');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
