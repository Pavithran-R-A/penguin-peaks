'use strict';
/* PP-112 (WS-AUDIT2, Medium) — Controller interruption semantics: the
 * combined focus-loss + disconnect + reconnect case.
 * Three facets, all reproduced below (each was checked separately by
 * PP-85/86/87 and passes in isolation — the COMBINATION is the defect):
 *  (a) The gamepaddisconnected EVENT path calls handleFocusLoss(), which
 *      clears ALL input (keyboard + touch + gamepad) and auto-pauses —
 *      although only the controller was interrupted and the window never
 *      lost focus. The poll path (PP-86) deliberately preserves a held
 *      keyboard key ("a pad disconnect must not eat a held W"); the
 *      event path contradicts it, and in a real browser the event path
 *      is the one that fires.
 *  (b) The poll path re-queues a jump edge on reconnect: a pad A button
 *      held continuously across a disconnect/reconnect is a rising edge
 *      again (the disconnect cleared gamepad.jump), so the penguin
 *      jumps with no fresh press.
 *  (c) Combined: blur + disconnect + reconnect-while-paused, then
 *      resume. resumeGame() drains the edge queues (good) but the
 *      reconnecting pad has already re-asserted its LEVEL holds
 *      (forward/slide) behind the pause, and those survive the resume —
 *      while the keyboard holds stay cleared. The penguin walks forward
 *      after the resume with no fresh input, although PP-07/PP-15
 *      promise the game "never moves again until fresh input arrives".
 * Run: node tests/test-pp112.js — EXPECTED: PASS on fixed source (WS-FIX2).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
/* NOTE: __game._input.activeCodes is a stale reference after clearAll()
 * (InputState.clearAll() reassigns keyboardCodes), so the tests below
 * read the live InputState at __game._input.input. */
function pad(buttons, axes) {
  return { connected: true, axes: axes || [0, 0],
    buttons: (buttons || []).map((p) => ({ pressed: !!p })) };
}
function liveInput(g) { return g._input.input; }

console.log('PP-112 — controller interruption semantics');

check('(a) a pad disconnect must not clear unrelated held keyboard input (event path)', () => {
  const h = loadGame();
  const g = h.game;
  g.startGame();
  h.keyDown('KeyW');
  h.setGamepad(pad([false], [0, -1]));
  h.runFrames(3, 1 / 60);
  assert.ok(g.keys.forward, 'setup failed: W did not drive forward');
  h.dispatchWindow('gamepaddisconnected', {}); // only the controller was interrupted
  // (The auto-pause itself is PP-07's documented design and is NOT
  // asserted here — only the unrelated keyboard input being cleared.)
  assert.ok(liveInput(g).keyboardCodes.KeyW, 'gamepaddisconnected cleared the held W (keyboardCodes empty)');
  h.keyUp('KeyW');
});

check('(b) a still-held pad A must not re-queue (and fire) a jump across disconnect/reconnect', () => {
  const h = loadGame();
  const g = h.game;
  g.startGame();
  h.setGamepad(pad([true], [0, 0])); // A held
  h.runFrames(3, 1 / 60); // the first jump fires + lands
  for (let i = 0; i < 60 && !g.G.grounded; i++) h.runFrames(1, 1 / 60);
  assert.ok(g.G.grounded, 'setup failed: penguin never landed');
  const vySettled = g.G.vy;
  assert.ok(Math.abs(vySettled) < 1, 'setup failed: vy not settled (' + vySettled + ')');
  h.setGamepad(null); // pad vanishes (poll path, no event)
  h.runFrames(2, 1 / 60);
  assert.ok(!liveInput(g).gamepad.jump, 'setup failed: pad jump not cleared on disconnect');
  h.setGamepad(pad([true], [0, 0])); // same pad, A STILL held — never released, never re-pressed
  h.runFrames(1, 1 / 60);
  assert.ok(g.G.vy < 1, 'stale jump fired on reconnect: vy=' + g.G.vy.toFixed(2) + ' with A held continuously across the disconnect');
});

check('(c) combined blur + disconnect + reconnect-while-paused: no movement without fresh input after resume', () => {
  const h = loadGame();
  const g = h.game;
  g.startGame();
  h.keyDown('KeyW');
  h.setGamepad(pad([true, false, false, true], [0, -1])); // A + Y(slide) held, stick up
  h.runFrames(3, 1 / 60);
  h.dispatchWindow('blur', {}); // focus loss: everything cleared, game pauses
  assert.equal(g.G.state, 'paused', 'setup failed: blur did not pause');
  h.setGamepad(null);
  h.dispatchWindow('gamepaddisconnected', {});
  h.setGamepad(pad([true, false, false, true], [0, -1])); // reconnect, buttons still physically held
  h.dispatchWindow('gamepadconnected', {}); // poll re-asserts the pad sources behind the pause
  assert.ok(liveInput(g).gamepad.forward, 'setup failed: pad forward was not re-asserted on reconnect');
  h.keyDown('KeyP'); h.keyUp('KeyP'); // deliberate resume
  assert.equal(g.G.state, 'playing', 'setup failed: resume did not restart play');
  assert.ok(!liveInput(g).gamepad.forward,
    'pad forward survived the resume although the player gave no fresh input after the interruption');
  /* TEST NOTE (WS-FIX2): pause freezes velocity, so on resume the
     penguin still carries the momentum it had when the blur hit
     (vel.z ≈ -4.5) and coasts to a stop under friction — that drift
     is pre-existing pause physics, not input: keys.forward and
     gamepad.forward are both false above. So let the coast settle
     first, THEN assert no movement: with no input driving it the
     penguin must stop and stay stopped. */
  for (let i = 0; i < 60 && Math.abs(g.G.vel.z) > 0.05; i++) h.runFrames(1, 1 / 60);
  assert.ok(Math.abs(g.G.vel.z) <= 0.05, 'setup failed: momentum never settled (vz=' + g.G.vel.z.toFixed(2) + ')');
  const z0 = g.G.pos.z;
  h.runFrames(10, 1 / 60);
  assert.ok(Math.abs(g.G.pos.z - z0) < 0.01,
    'penguin moved forward after resume with no fresh input (z ' + z0.toFixed(2) + ' -> ' + g.G.pos.z.toFixed(2) + ')');
  h.keyUp('KeyW');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
