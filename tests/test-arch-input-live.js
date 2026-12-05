'use strict';
/* M4 Step 2 live tests: InputState adopted in app/index.html.
 *
 * The prototype module is covered by tests/test-arch-input.js; this file
 * proves the GAME actually uses it: the derived `keys` view, the
 * window.__game._input surface, queue/level semantics through the real
 * event handlers, binding sync after a rebind, and the drain points that
 * keep a menu-pressed jump/dash from firing in gameplay.
 *
 * Run: node tests/test-arch-input-live.js (wired into run-all.js as arch6).
 */
const assert = require('node:assert');
const { loadGame } = require('./harness');

let n = 0;
function check(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

function makePad() {
  return {
    connected: true, id: 'Test Pad',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  };
}

check('keys is a derived 4-direction view with the same shape', () => {
  const h = loadGame();
  assert.deepStrictEqual(Object.keys(h.game.keys).sort(), ['back', 'forward', 'left', 'right']);
  h.game.startGame();
  h.keyDown('KeyW');
  assert.strictEqual(h.game.keys.forward, true);
  h.keyUp('KeyW');
  assert.strictEqual(h.game.keys.forward, false);
});

check('_input surface preserved: activeCodes/touchHeld/gamepadHeld/recomputeKeys + input', () => {
  const h = loadGame();
  const inp = h.game._input;
  assert.ok(inp, '_input missing');
  assert.strictEqual(typeof inp.recomputeKeys, 'function');
  assert.ok(inp.input, '_input.input (the InputState) missing');
  assert.strictEqual(inp.activeCodes, inp.input.keyboardCodes, 'activeCodes must be the InputState keyboard state');
  assert.strictEqual(inp.touchHeld, inp.input.touch, 'touchHeld must be the InputState touch state');
  assert.strictEqual(inp.gamepadHeld, inp.input.gamepad, 'gamepadHeld must be the InputState gamepad state');
});

check('Space queues exactly one jump; the step consumes it', () => {
  const h = loadGame();
  h.game.startGame();
  h.keyDown('Space');
  assert.strictEqual(h.game._input.input.hasQueuedJump(), true);
  h.runFrames(1, 1 / 60);
  assert.strictEqual(h.game._input.input.hasQueuedJump(), false, 'step must consume the queued jump');
  assert.ok(h.game.G.jumpBuffer > 0, 'consumed jump must land in the jump buffer (buffer=' + h.game.G.jumpBuffer + ')');
  /* A fresh start needs a frame to ground before the buffered jump can
     fire (coyote time); the old code behaved identically. */
  h.runFrames(2, 1 / 60);
  assert.ok(h.game.G.vy > 0, 'the queued jump never fired (vy=' + h.game.G.vy + ')');
  assert.strictEqual(h.game.G.jumpBuffer, 0, 'jumpBuffer must be spent by the jump');
  h.keyUp('Space');
});

check('held Space does not re-queue (OS auto-repeat ignored)', () => {
  const h = loadGame();
  h.game.startGame();
  h.keyDown('Space');
  h.runFrames(1, 1 / 60); // consumed
  h.keyDown('Space', { repeat: true });
  assert.strictEqual(h.game._input.input.hasQueuedJump(), false, 'repeat keydown re-queued a jump');
  h.keyUp('Space');
});

check('slide level merges keyboard X, touch slide and gamepad Y', () => {
  const h = loadGame();
  h.game.startGame();
  assert.strictEqual(h.game._input.input.actions().slide, false);
  h.keyDown('KeyX');
  assert.strictEqual(h.game._input.input.actions().slide, true);
  assert.strictEqual(h.game.slideHeld, true, 'keyboard X must drive the slideHeld getter');
  assert.strictEqual(h.game.padSlideHeld, false, 'keyboard X must not drive padSlideHeld');
  h.keyUp('KeyX');
  assert.strictEqual(h.game._input.input.actions().slide, false);
  h.elsById.slideBtn.dispatch('pointerdown', { preventDefault() {} });
  assert.strictEqual(h.game.slideHeld, true, 'touch slide must drive the slideHeld getter');
  h.elsById.slideBtn.dispatch('pointerup', { preventDefault() {} });
  assert.strictEqual(h.game.slideHeld, false);
  const pad = makePad();
  h.setGamepad(pad);
  pad.buttons[3].pressed = true; // Y
  h.runFrames(1, 1 / 60);
  assert.strictEqual(h.game.padSlideHeld, true, 'gamepad Y must drive padSlideHeld');
  assert.strictEqual(h.game.slideHeld, false, 'gamepad Y must not drive the keyboard/touch slideHeld getter');
  assert.strictEqual(h.game._input.input.actions().slide, true, 'merged slide level must include gamepad Y');
  pad.buttons[3].pressed = false;
  h.runFrames(1, 1 / 60);
  assert.strictEqual(h.game._input.input.actions().slide, false);
});

check('clearAllInput drops held keys, touch, gamepad, queues and slide (PP-15)', () => {
  const h = loadGame();
  h.game.startGame();
  h.keyDown('KeyW');
  h.keyDown('KeyX');
  h.keyDown('Space');
  assert.strictEqual(h.game.keys.forward, true);
  assert.strictEqual(h.game.slideHeld, true);
  assert.strictEqual(h.game._input.input.hasQueuedJump(), true);
  h.dispatchWindow('blur', {});
  assert.strictEqual(h.game.keys.forward, false);
  assert.strictEqual(h.game.slideHeld, false);
  assert.strictEqual(h.game._input.input.hasQueuedJump(), false);
  assert.strictEqual(h.game.G.state, 'paused', 'focus loss must still auto-pause');
});

check('gamepad A on the start screen starts the game WITHOUT a queued jump', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  pad.buttons[0].pressed = true; // A
  h.runFrames(1, 1 / 60); // pollGamepad: edge(0) -> startGame()
  assert.strictEqual(h.game.G.state, 'playing');
  assert.strictEqual(h.game._input.input.hasQueuedJump(), false,
    'the A press that started the game must not leave a jump queued');
  assert.strictEqual(h.game.G.jumpBuffer, 0);
  h.runFrames(5, 1 / 60);
  assert.strictEqual(h.game.G.vy, 0, 'a jump fired on the first steps after starting (vy=' + h.game.G.vy + ')');
});

check('gamepad A while playing queues one jump via the InputState edge', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  h.game.startGame();
  pad.buttons[0].pressed = true;
  h.runFrames(3, 1 / 60); // ground, then the buffered jump fires
  assert.ok(h.game.G.vy > 0, 'gamepad A jump never fired (vy=' + h.game.G.vy + ')');
  pad.buttons[0].pressed = false;
  h.runFrames(1, 1 / 60);
});

check('rebinding jump to KeyJ syncs the InputState (KeyJ fires, Space stops)', () => {
  const h = loadGame();
  h.game.startGame();
  assert.strictEqual(h.game.setBinding('jump', 'KeyJ'), true);
  /* Cross-realm note: the bindings arrays live in the vm context, so
     compare element-wise (deepStrictEqual rejects the foreign Array
     prototype), not against a host literal. */
  assert.strictEqual(h.game._input.input.bindings.jump.length, 1);
  assert.strictEqual(h.game._input.input.bindings.jump[0], 'KeyJ');
  h.keyDown('Space');
  assert.strictEqual(h.game._input.input.hasQueuedJump(), false, 'old binding still queues after rebind');
  h.keyUp('Space');
  h.keyDown('KeyJ');
  assert.strictEqual(h.game._input.input.hasQueuedJump(), true, 'new binding does not queue');
  h.keyUp('KeyJ');
  h.game.restoreDefaultBindings();
  assert.strictEqual(h.game._input.input.bindings.jump.length, 1);
  assert.strictEqual(h.game._input.input.bindings.jump[0], 'Space');
  h.keyDown('Space');
  assert.strictEqual(h.game._input.input.hasQueuedJump(), true, 'restore-defaults did not re-sync the InputState');
  h.keyUp('Space');
});

check('rebinding forward to KeyU moves with KeyU, not KeyW', () => {
  const h = loadGame();
  h.game.startGame();
  assert.strictEqual(h.game.setBinding('forward', 'KeyU'), true);
  h.keyDown('KeyW');
  assert.strictEqual(h.game.keys.forward, false, 'old forward binding still drives movement');
  h.keyUp('KeyW');
  h.keyDown('KeyU');
  assert.strictEqual(h.game.keys.forward, true, 'new forward binding does not drive movement');
  h.keyUp('KeyU');
});

console.log('\n' + n + ' InputState live-adoption checks passed.');
