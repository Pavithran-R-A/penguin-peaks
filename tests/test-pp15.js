'use strict';
/* PP-15 — stuck slide input across focus loss (WS-A pin: clearAllInput()
 * clears padSlideHeld but NOT the keyboard/touch level variable
 * slideHeld, so a slide held across Alt+Tab survives recovery and
 * re-engages on resume with no key held).
 * Repair: clearAllInput() clears slideHeld AND the sliding state, so
 * focus recovery requires fresh slide input.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-15 stuck slide input');

function startSliding(h) {
  h.game.startGame();
  h.keyDown('KeyW');
  h.runSeconds(0.4, 60); // build speed on the start island
  h.keyDown('KeyX');
  h.runFrames(10, 1 / 60);
  assert.ok(h.game.G.sliding, 'setup failed: slide did not engage (speed=' +
    Math.hypot(h.game.G.vel.x, h.game.G.vel.z).toFixed(1) + ')');
}

check('keyboard slide held across blur is cleared', () => {
  const h = loadGame();
  startSliding(h);
  assert.equal(h.game.slideHeld, true, 'setup failed: slideHeld not true while X held');
  h.dispatchWindow('blur', {});
  assert.equal(h.game.slideHeld, false, 'slideHeld survived the blur');
  assert.equal(h.game.G.sliding, false, 'sliding state survived the blur');
  assert.equal(h.game.G.state, 'paused', 'game did not auto-pause on blur');
});

check('no slide re-engages after resume without fresh input', () => {
  const h = loadGame();
  startSliding(h);
  h.dispatchWindow('blur', {});
  h.keyDown('KeyP'); // deliberate resume
  assert.equal(h.game.G.state, 'playing');
  h.runSeconds(0.5, 60); // still moving, X still "held" from before the blur
  assert.equal(h.game.G.sliding, false, 'slide re-engaged after resume with no fresh X press');
  // Fresh input works again (rebuild speed first — the blur cleared W too;
  // reposition onto the start island, the resume coast carried it north).
  h.game.G.pos.set(0, 0, 2);
  h.game.G.vel.set(0, 0, 0);
  h.keyDown('KeyW');
  h.runSeconds(0.4, 60);
  h.keyDown('KeyX');
  h.runFrames(10, 1 / 60);
  assert.equal(h.game.G.sliding, true, 'fresh X after resume did not re-engage the slide');
});

check('touch slide button held across blur is cleared', () => {
  const h = loadGame();
  h.game.startGame();
  const sb = h.document.getElementById('slideBtn');
  sb.dispatch('pointerdown', { preventDefault() {} });
  assert.equal(h.game.slideHeld, true, 'setup failed: touch slide did not set slideHeld');
  h.dispatchWindow('blur', {});
  assert.equal(h.game.slideHeld, false, 'touch slideHeld survived the blur');
});

check('gamepad slide (Y) held across disconnect is cleared', () => {
  const h = loadGame();
  h.game.startGame();
  const pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
  pad.buttons[3].pressed = true; // Y = slide
  h.setGamepad(pad);
  h.runFrames(2, 1 / 60);
  assert.equal(h.game.padSlideHeld, true, 'setup failed: gamepad slide not held');
  h.dispatchWindow('gamepaddisconnected', { gamepad: { index: 0 } });
  assert.equal(h.game.padSlideHeld, false, 'gamepad slide survived the disconnect');
});

check('visibility loss also clears slide input', () => {
  const h = loadGame();
  h.game.startGame();
  h.keyDown('KeyX');
  assert.equal(h.game.slideHeld, true);
  h.document.hidden = true;
  h.dispatchDocument('visibilitychange', {});
  assert.equal(h.game.slideHeld, false, 'slideHeld survived visibility loss');
});

if (failures) { console.log(`PP-15: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-15: ALL PASS');
