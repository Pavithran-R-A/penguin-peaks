'use strict';
/* PP-20 — physics mutations during pause (WS-A pin: the keyup handler
 * has no state check; pausing mid-jump then releasing Space cuts vy
 * while paused).
 * Repair: one releaseJumpCut() rule shared by all jump sources, gated
 * on state==='playing' — a release during pause (or on a menu) must
 * never mutate frozen simulation state.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-20 physics mutations during pause');

function jumpRising(h) {
  h.game.startGame();
  h.keyDown('Space');
  h.runFrames(5, 1 / 60); // mid-rise: vy still > 3.5
  assert.ok(h.game.G.vy > 3.5, 'setup failed: jump did not rise (vy=' + h.game.G.vy + ')');
  return h.game.G.vy;
}

check('releasing jump while paused does NOT cut the velocity', () => {
  const h = loadGame();
  const vy = jumpRising(h);
  h.keyDown('KeyP'); // pause mid-jump
  assert.equal(h.game.G.state, 'paused');
  h.keyUp('Space');
  assert.ok(Math.abs(h.game.G.vy - vy) < 1e-9,
    'vy changed while paused: ' + vy.toFixed(2) + ' -> ' + h.game.G.vy.toFixed(2));
  // The frozen jump resumes exactly where it was.
  h.keyDown('KeyP'); // resume
  assert.equal(h.game.G.state, 'playing');
  h.runFrames(1, 1 / 60);
  assert.ok(h.game.G.vy < vy, 'jump did not continue falling after resume');
});

check('releasing jump while playing still cuts the jump (control)', () => {
  const h = loadGame();
  const vy = jumpRising(h);
  h.keyUp('Space');
  assert.ok(Math.abs(h.game.G.vy - vy * 0.55) < 1e-9,
    'playing release did not cut vy by 0.55: ' + vy.toFixed(2) + ' -> ' + h.game.G.vy.toFixed(2));
});

check('releasing jump on the game-over screen does not mutate the frozen state', () => {
  const h = loadGame();
  h.game.startGame();
  h.game.G.hearts = 1;
  h.game.G.invuln = 0;
  h.game.hurtPlayer(0, 0, true); // fatal hit: hearts 0, game over, knockback vy=5.5
  assert.equal(h.game.G.state, 'over');
  assert.ok(Math.abs(h.game.G.vy - 5.5) < 1e-9, 'setup failed: knockback vy is ' + h.game.G.vy);
  h.keyDown('Space'); // jump key on the end screen
  h.keyUp('Space');
  assert.ok(Math.abs(h.game.G.vy - 5.5) < 1e-9,
    'vy changed on the game-over screen: 5.5 -> ' + h.game.G.vy.toFixed(2));
});

check('releasing jump while a panel is open does not mutate the sim', () => {
  const h = loadGame();
  const vy = jumpRising(h);
  h.keyDown('KeyO'); // settings panel pauses the game
  assert.equal(h.game.G.state, 'paused');
  h.keyUp('Space');
  assert.ok(Math.abs(h.game.G.vy - vy) < 1e-9,
    'vy changed while a panel was open: ' + vy.toFixed(2) + ' -> ' + h.game.G.vy.toFixed(2));
});

if (failures) { console.log(`PP-20: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-20: ALL PASS');
