'use strict';
/* PP-16 — conflicting key bindings (WS-A pin: setBinding() has no
 * duplicate/reserved-key check; binding jump to KeyW makes W move AND
 * jump; binding jump to KeyR shadows fixed Restart).
 * Repair: setBinding() rejects reserved keys (the fixed C/T/R/O +
 * Enter) and resolves duplicates by moving the code off the other
 * action — unless that would leave the other action with no binding,
 * in which case the assignment is rejected. A restore-defaults control
 * returns every binding to the shipped defaults.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-16 conflicting key bindings');

/* Bindings arrays live inside the vm sandbox (different Array prototype),
   so compare host-realm JSON copies — the same trick test-m2g uses. */
function bindings(h) { return JSON.parse(JSON.stringify(h.game.settings.bindings)); }

check('binding jump to KeyW moves W off forward (forward keeps ArrowUp)', () => {
  const h = loadGame();
  assert.equal(h.game.setBinding('jump', 'KeyW'), true, 'valid reassignment rejected');
  assert.deepEqual(bindings(h).jump, ['KeyW']);
  assert.deepEqual(bindings(h).forward, ['ArrowUp']);
  // W now jumps and does NOT move forward.
  h.game.startGame();
  h.keyDown('KeyW');
  assert.equal(h.game.keys.forward, false, 'W still drives forward after being moved to jump');
  h.runFrames(3, 1 / 60);
  assert.ok(h.game.G.vy > 1 || h.game.G.pos.y > 0, 'W did not jump after being bound to jump');
});

check('binding jump to KeyR (fixed Restart) is rejected', () => {
  const h = loadGame();
  assert.equal(h.game.setBinding('jump', 'KeyR'), false, 'reserved key accepted');
  assert.deepEqual(bindings(h).jump, ['Space'], 'jump binding changed on a rejected assignment');
  // Restart still works.
  h.game.startGame();
  h.keyDown('KeyR');
  assert.equal(h.game.G.state, 'playing', 'R no longer restarts');
  assert.equal(h.game.G.fish, 0);
});

check('reserved fixed keys are all rejected', () => {
  const h = loadGame();
  for (const code of ['KeyC', 'KeyT', 'KeyO', 'Enter']) {
    assert.equal(h.game.setBinding('jump', code), false, code + ' was accepted as a binding');
  }
  assert.deepEqual(bindings(h).jump, ['Space']);
});

check('taking another action\'s ONLY binding is rejected (no action left unbound)', () => {
  const h = loadGame();
  // Slide's only binding is KeyX; jump taking it would leave slide unbound.
  assert.equal(h.game.setBinding('jump', 'KeyX'), false, 'assignment that would unbind slide accepted');
  assert.deepEqual(bindings(h).jump, ['Space']);
  assert.deepEqual(bindings(h).slide, ['KeyX']);
});

check('taking a shared binding works when the other action keeps one', () => {
  const h = loadGame();
  // Back is KeyS + ArrowDown; forward taking KeyS leaves back with ArrowDown.
  assert.equal(h.game.setBinding('forward', 'KeyS'), true);
  assert.deepEqual(bindings(h).forward, ['KeyS']);
  assert.deepEqual(bindings(h).back, ['ArrowDown']);
});

check('restore-defaults returns every binding to the shipped defaults', () => {
  const h = loadGame();
  h.game.setBinding('jump', 'KeyJ');
  h.game.setBinding('dash', 'KeyL');
  assert.deepEqual(bindings(h).jump, ['KeyJ']);
  h.game.restoreDefaultBindings();
  assert.deepEqual(bindings(h).jump, ['Space']);
  assert.deepEqual(bindings(h).dash, ['ShiftLeft', 'ShiftRight', 'KeyK']);
  assert.deepEqual(bindings(h).forward, ['KeyW', 'ArrowUp']);
  // And the keymap actually follows the restored bindings.
  h.game.startGame();
  h.keyDown('Space');
  h.runFrames(3, 1 / 60);
  assert.ok(h.game.G.pos.y > 0 || h.game.G.vy > 0, 'Space did not jump after restore');
});

check('the settings panel has a working restore-defaults button', () => {
  const h = loadGame();
  h.keyDown('KeyO');
  h.game.setBinding('jump', 'KeyJ');
  const btn = h.document.getElementById('restoreBindingsBtn');
  assert.ok(btn, 'no restore-defaults button in the settings panel');
  btn.click();
  assert.deepEqual(bindings(h).jump, ['Space'], 'restore button did not reset bindings');
});

if (failures) { console.log(`PP-16: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-16: ALL PASS');
