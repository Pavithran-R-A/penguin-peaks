'use strict';
/* PP-21 — touch/gamepad variable jump.
 * Only the keyboard keyup path cuts a rising jump (PP-20's
 * releaseJumpCut); the touch JUMP button has pointerdown only and
 * gamepad A is edge-only with no release handling, so a touch or
 * gamepad player always gets the full jump — no short hops, no
 * fine control over landing.
 * Repair: touch jumpBtn pointerup/leave/cancel and gamepad A release
 * both call the same releaseJumpCut() rule as the keyboard.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-21 touch/gamepad variable jump');

function touchJump(h) {
  h.game.startGame();
  h.elsById.jumpBtn.dispatch('pointerdown', { preventDefault() {} });
  h.runFrames(5, 1 / 60); // mid-rise
  assert.ok(h.game.G.vy > 3.5, 'setup failed: touch jump did not rise (vy=' + h.game.G.vy + ')');
  return h.game.G.vy;
}

function makePad() {
  return {
    connected: true, id: 'Test Pad',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  };
}

function padJump(h, pad) {
  h.setGamepad(pad);
  h.game.startGame();
  pad.buttons[0].pressed = true; // A
  h.runFrames(5, 1 / 60);
  assert.ok(h.game.G.vy > 3.5, 'setup failed: gamepad jump did not rise (vy=' + h.game.G.vy + ')');
  return h.game.G.vy;
}

check('touch JUMP release cuts the jump', () => {
  const h = loadGame();
  const vy = touchJump(h);
  h.elsById.jumpBtn.dispatch('pointerup', { preventDefault() {} });
  assert.ok(h.game.G.vy < vy * 0.6 && h.game.G.vy > vy * 0.4,
    'touch release did not cut vy by ~0.55: ' + vy.toFixed(2) + ' -> ' + h.game.G.vy.toFixed(2));
});

check('touch JUMP pointerleave also cuts the jump (finger slides off)', () => {
  const h = loadGame();
  const vy = touchJump(h);
  h.elsById.jumpBtn.dispatch('pointerleave', { preventDefault() {} });
  assert.ok(h.game.G.vy < vy * 0.6,
    'pointerleave did not cut vy: ' + vy.toFixed(2) + ' -> ' + h.game.G.vy.toFixed(2));
});

check('touch JUMP pointercancel also cuts the jump', () => {
  const h = loadGame();
  const vy = touchJump(h);
  h.elsById.jumpBtn.dispatch('pointercancel', { preventDefault() {} });
  assert.ok(h.game.G.vy < vy * 0.6,
    'pointercancel did not cut vy: ' + vy.toFixed(2) + ' -> ' + h.game.G.vy.toFixed(2));
});

check('held touch JUMP still gives the full jump (control)', () => {
  const h = loadGame();
  const vy = touchJump(h);
  h.runFrames(1, 1 / 60); // one more frame, still held
  assert.ok(h.game.G.vy > vy * 0.9,
    'held touch jump was cut without a release: ' + vy.toFixed(2) + ' -> ' + h.game.G.vy.toFixed(2));
});

check('gamepad A release cuts the jump', () => {
  const h = loadGame();
  const pad = makePad();
  const vy = padJump(h, pad);
  pad.buttons[0].pressed = false; // release A
  h.runFrames(1, 1 / 60); // pollGamepad sees the falling edge
  assert.ok(h.game.G.vy < vy * 0.6 && h.game.G.vy > vy * 0.4,
    'gamepad A release did not cut vy by ~0.55: ' + vy.toFixed(2) + ' -> ' + h.game.G.vy.toFixed(2));
});

check('held gamepad A still gives the full jump (control)', () => {
  const h = loadGame();
  const pad = makePad();
  const vy = padJump(h, pad);
  h.runFrames(1, 1 / 60); // A still held
  assert.ok(h.game.G.vy > vy * 0.9,
    'held gamepad A jump was cut without a release: ' + vy.toFixed(2) + ' -> ' + h.game.G.vy.toFixed(2));
});

if (failures) { console.log(`PP-21: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-21: ALL PASS');
