'use strict';
/* WS-A Phase A evidence for PP-21 (touch jump inconsistency).
 * Variable-height jump exists ONLY for the keyboard: the keyup handler
 * (app/index.html:1068) cuts vy on Space release, but the touch jump
 * button (app/index.html:1149-1150) has a pointerdown handler only —
 * no pointerup/pointercancel — and the gamepad A button is edge-only
 * in pollGamepad() with no release handling. Touch and controller jumps
 * are therefore always full height: no short hops on either.
 * Run: node tests/test-pp21-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-21 evidence — touch/controller jump inconsistency');

function makePad(pressedA) {
  const buttons = [];
  for (let i = 0; i < 17; i++) buttons.push({ pressed: false });
  buttons[0].pressed = !!pressedA;
  return { connected: true, axes: [0, 0], buttons };
}

check('touch jump button has a release handler (variable height)', () => {
  const h = loadGame();
  const listeners = h.elsById.jumpBtn._listeners;
  assert.ok(listeners.pointerup || listeners.pointercancel,
    'jumpBtn has only pointerdown; there is no pointerup/pointercancel to cut a rising jump (touch jumps are always full height)');
});

check('releasing gamepad A early cuts the jump like releasing Space does', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  const pad = makePad(true);
  h.setGamepad(pad);
  h.runFrames(1, 1 / 60); // A edge -> jump
  assert.ok(h.game.G.vy > 3.5, 'setup failed: gamepad jump did not fire (vy=' + h.game.G.vy + ')');
  pad.buttons[0].pressed = false; // release A early
  h.runFrames(5, 1 / 60);
  // Keyboard release would cut vy to ~0.55*10 = 5.5, then gravity -> ~3.8.
  // Gravity alone leaves vy ~7.9 after the same 5 frames.
  assert.ok(h.game.G.vy < 5, 'gamepad jump was NOT cut on A release (vy=' + h.game.G.vy.toFixed(2) + ' — still a full-height jump)');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
