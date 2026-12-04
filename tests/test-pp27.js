'use strict';
/* PP-27 (WS-A, Medium) — Jump input is consumed without effect during
 * a dash, with misleading feedback.
 * In step(), the jump branch sets vy=JUMP, but later in the SAME step
 * `if (G.dashT>0) G.vy=0` (app/index.html:1493) zeroes it again — and
 * the jump buffer + coyote time were already spent, the jump sound
 * played and the burst spawned. So dash-then-jump (the natural combo
 * for crossing a gap) does nothing, while jump-then-dash works: the
 * combination is asymmetric and the eaten input is never reported.
 * The vy=0 on dash also means a mid-air dash kills all upward velocity
 * (the comment says only "gravity is suspended", which understates it).
 * Run: node tests/test-pp27.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-27 — jump consumed without effect during dash');

check('pressing jump mid-dash produces a jump (or preserves the buffered jump)', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.hasDash = true;
  h.runFrames(5, 1 / 60);
  h.keyDown('ShiftLeft'); // dash
  h.runFrames(1, 1 / 60);
  assert.ok(h.game.G.dashT > 0, 'setup failed: dash did not engage');
  const toneBefore = h.game.toneCalls;
  h.keyDown('Space'); // jump during the dash
  h.runFrames(1, 1 / 60);
  assert.ok(h.game.G.vy > 1, 'jump was eaten by the dash: vy=' + h.game.G.vy + ' (buffer spent, jump sfx played: toneCalls ' + toneBefore + ' -> ' + h.game.toneCalls + ')');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
