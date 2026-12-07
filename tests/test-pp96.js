'use strict';
/* PP-96 (WS-REVAL, Low) — Rejected key bindings leave stale capture
 * instructions visible.
 *
 * The keydown capture handler (app/index.html:3446-3460) clears
 * rebindingAction BEFORE calling setBinding() (the PP-17 fix), and on
 * rejection shows a toast ("That key is reserved…") — but setBinding()
 * only re-renders the settings panel on SUCCESS. On rejection nothing
 * re-renders, so the rebind row keeps showing "Press a key…
 * (Esc cancels)" while capture has already ended: the next key press
 * does nothing (rebindingAction is null), the toast says "try another
 * key" but the UI no longer captures, and the player must click the
 * rebind button again. Rejection paths: reserved keys (KeyR/KeyC/KeyT/
 * KeyO/Enter) and taking a code that is another action's ONLY binding
 * (e.g. KeyX is slide's sole binding).
 *
 * Wired into tests/run-all.js (WS-F93, 2026-12-06).
 * Run: node tests/test-pp96-repro.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-96 — rejected key bindings leave stale capture instructions');

function settingsBody(h) { return h.document.getElementById('settingsBody').innerHTML; }
function openRebind(h, action) {
  h.keyDown('KeyO'); // open Settings
  h.document.getElementById('rebind-' + action).click();
  assert.equal(h.game.rebinding, action, 'setup failed: capture did not start');
  assert.ok(settingsBody(h).includes('Press a key'), 'capture prompt not shown while capturing');
}

check('a RESERVED key (KeyR) rejection clears the capture prompt', () => {
  const h = loadGame();
  openRebind(h, 'jump');
  h.keyDown('KeyR'); // reserved (Restart) — setBinding returns false
  assert.equal(h.game.rebinding, null, 'capture still active after a rejected key');
  assert.deepEqual(JSON.parse(JSON.stringify(h.game.settings.bindings.jump)), ['Space'],
    'rejected key changed the binding');
  const body = settingsBody(h);
  assert.ok(!body.includes('Press a key'),
    'panel still shows "Press a key…" after the rejection: ' + body.slice(0, 200));
  assert.ok(body.includes('>Space<'), 'panel does not show the kept binding Space: ' + body.slice(0, 300));
});

check('a CONFLICT rejection (KeyX is slide\'s only binding) clears the capture prompt', () => {
  const h = loadGame();
  openRebind(h, 'jump');
  h.keyDown('KeyX'); // slide's sole binding — taking it would unbind slide
  assert.equal(h.game.rebinding, null, 'capture still active after a rejected key');
  assert.deepEqual(JSON.parse(JSON.stringify(h.game.settings.bindings.jump)), ['Space'],
    'rejected key changed the binding');
  const body = settingsBody(h);
  assert.ok(!body.includes('Press a key'),
    'panel still shows "Press a key…" after the conflict rejection: ' + body.slice(0, 200));
  assert.ok(body.includes('>Space<'), 'panel does not show the kept binding Space: ' + body.slice(0, 300));
});

check('CONTROL: a VALID key (KeyJ) clears the prompt and shows the new key (PP-17 behaviour)', () => {
  const h = loadGame();
  openRebind(h, 'jump');
  h.keyDown('KeyJ');
  assert.equal(h.game.rebinding, null, 'still in capture mode after assigning');
  assert.deepEqual(JSON.parse(JSON.stringify(h.game.settings.bindings.jump)), ['KeyJ']);
  const body = settingsBody(h);
  assert.ok(!body.includes('Press a key'), 'panel still shows "Press a key…" after assigning');
  assert.ok(body.includes('>J<'), 'panel does not show the new key J: ' + body.slice(0, 300));
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
