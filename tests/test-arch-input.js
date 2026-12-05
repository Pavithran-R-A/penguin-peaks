'use strict';
/* Phase C prototype tests: input abstraction (src/input.js).
 * Standalone: node tests/test-arch-input.js — exit 0 iff all pass.
 */
const assert = require('node:assert');
const { InputState, defaultBindings, RESERVED_CODES } = require('../src/input');

let n = 0;
function check(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

check('PP-03: releasing W keeps forward while ArrowUp is still held', () => {
  const input = new InputState();
  input.keyDown('KeyW'); input.keyDown('ArrowUp');
  assert.strictEqual(input.actions().forward, true);
  input.keyUp('KeyW');
  assert.strictEqual(input.actions().forward, true, 'ArrowUp still held — forward must stay true');
  input.keyUp('ArrowUp');
  assert.strictEqual(input.actions().forward, false);
});

check('directions merge keyboard + touch + gamepad sources', () => {
  const input = new InputState();
  input.setTouch('left', true);
  assert.strictEqual(input.actions().left, true);
  input.setGamepad('right', true);
  assert.strictEqual(input.actions().right, true);
  input.setTouch('left', false);
  assert.strictEqual(input.actions().left, false);
  assert.strictEqual(input.actions().right, true);
});

check('jump is an edge action: one press queues once, consume clears', () => {
  const input = new InputState();
  assert.strictEqual(input.consumeJump(), false);
  input.keyDown('Space');
  assert.strictEqual(input.consumeJump(), true);
  assert.strictEqual(input.consumeJump(), false, 'second consume must be false');
  assert.strictEqual(input.actions().jumpHeld, true);
  input.keyUp('Space');
  assert.strictEqual(input.actions().jumpHeld, false);
});

check('PP-21: touch jump queues and holds like keyboard jump', () => {
  const input = new InputState();
  input.setTouch('jump', true);
  assert.strictEqual(input.consumeJump(), true);
  assert.strictEqual(input.actions().jumpHeld, true);
  input.setTouch('jump', false);
  assert.strictEqual(input.actions().jumpHeld, false);
  // Touch + keyboard jump together: releasing touch must not drop the hold.
  input.setTouch('jump', true);
  input.keyDown('Space');
  input.setTouch('jump', false);
  assert.strictEqual(input.actions().jumpHeld, true, 'Space still held');
  input.keyUp('Space');
  assert.strictEqual(input.actions().jumpHeld, false);
});

check('key repeat does not re-queue jump', () => {
  const input = new InputState();
  input.keyDown('Space');
  input.consumeJump();
  input.keyDown('Space'); // OS repeat of the same physical press
  assert.strictEqual(input.consumeJump(), false);
});

check('dash queues once per press on keyboard and touch', () => {
  const input = new InputState();
  input.keyDown('KeyK');
  assert.strictEqual(input.consumeDash(), true);
  assert.strictEqual(input.consumeDash(), false);
  input.setTouch('dash', true);
  assert.strictEqual(input.consumeDash(), true);
});

check('slide is a level action across sources', () => {
  const input = new InputState();
  assert.strictEqual(input.actions().slide, false);
  input.keyDown('KeyX');
  assert.strictEqual(input.actions().slide, true);
  input.keyUp('KeyX');
  input.setGamepad('slide', true);
  assert.strictEqual(input.actions().slide, true);
});

check('PP-15: clearAll drops every held source and queued edge', () => {
  const input = new InputState();
  input.keyDown('KeyW'); input.keyDown('Space');
  input.setTouch('left', true); input.setGamepad('right', true);
  input.clearAll();
  const a = input.actions();
  assert.deepStrictEqual(
    [a.forward, a.back, a.left, a.right, a.slide, a.jumpHeld],
    [false, false, false, false, false, false]);
  assert.strictEqual(input.consumeJump(), false);
  assert.strictEqual(input.consumeDash(), false);
});

check('PP-16: rebind rejects duplicates and reserved keys, keeps old binding', () => {
  const input = new InputState();
  const dup = input.rebind('jump', 'KeyW');
  assert.strictEqual(dup.ok, false);
  assert.match(dup.reason, /already bound to forward/);
  assert.deepStrictEqual(input.bindings.jump, ['Space'], 'failed rebind must not change anything');
  const reserved = input.rebind('jump', RESERVED_CODES[0]);
  assert.strictEqual(reserved.ok, false);
  assert.match(reserved.reason, /reserved/);
  const good = input.rebind('jump', 'KeyJ');
  assert.strictEqual(good.ok, true);
  assert.deepStrictEqual(input.bindings.jump, ['KeyJ']);
  input.keyDown('KeyJ');
  assert.strictEqual(input.consumeJump(), true);
  input.keyDown('Space');
  assert.strictEqual(input.consumeJump(), false, 'old binding must no longer fire');
});

check('restoreDefaults brings back the shipped bindings', () => {
  const input = new InputState();
  input.rebind('jump', 'KeyJ');
  input.restoreDefaults();
  assert.deepStrictEqual(input.bindings, defaultBindings());
});

check('unknown actions throw on setTouch/setGamepad', () => {
  const input = new InputState();
  assert.throws(() => input.setTouch('fly', true), /unknown action/);
  assert.throws(() => input.setGamepad('fly', true), /unknown action/);
});

check('serializeBindings round-trips without aliasing', () => {
  const input = new InputState();
  const copy = input.serializeBindings();
  copy.jump.push('KeyJ');
  assert.deepStrictEqual(input.bindings.jump, ['Space'], 'serializing must not alias live bindings');
});

check('setBindings swaps the whole table (M4 Step 2: settings sync)', () => {
  const input = new InputState();
  const b = defaultBindings();
  b.jump = ['KeyJ']; b.forward = ['KeyW']; // game bindings incl. pause are accepted as-is
  b.pause = ['KeyP', 'Escape'];
  input.setBindings(b);
  input.keyDown('KeyJ');
  assert.strictEqual(input.consumeJump(), true, 'new jump binding must fire');
  input.keyDown('Space');
  assert.strictEqual(input.consumeJump(), false, 'old jump binding must stop firing');
  input.keyDown('KeyP');
  assert.strictEqual(input.consumeJump(), false, 'pause code must never queue a jump');
  const held = JSON.parse(JSON.stringify(b));
  held.jump.push('KeyK');
  assert.deepStrictEqual(input.bindings.jump, ['KeyJ'], 'setBindings must deep-copy');
});

console.log(`\nPASS: ${n} input-abstraction checks`);
