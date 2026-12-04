'use strict';
/* WS-A Phase A evidence for PP-20 (physics mutations during pause).
 * The keyup handler (app/index.html:1062-1069) has no state check: the
 * variable-jump cut `if (isBinding('jump', e.code) && G.vy > 3.5)
 * G.vy *= 0.55` runs even while paused. Pause mid-jump, release Space,
 * and the frozen jump is silently shortened — the pause did not freeze
 * the simulation state it promises to freeze.
 * Run: node tests/test-pp20-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-20 evidence — physics mutation during pause');

check('releasing jump while paused does not change vertical velocity', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.keyDown('Space'); // jump
  h.runFrames(1, 1 / 60);
  const vyAtPause = h.game.G.vy;
  assert.ok(vyAtPause > 3.5, 'setup failed: jump did not leave vy rising (vy=' + vyAtPause + ')');
  h.keyDown('KeyP'); // pause mid-jump
  assert.equal(h.game.G.state, 'paused', 'setup failed: not paused');
  h.keyUp('Space'); // release jump while paused
  assert.equal(h.game.G.vy, vyAtPause, 'vy changed while paused: ' + vyAtPause + ' -> ' + h.game.G.vy);
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
