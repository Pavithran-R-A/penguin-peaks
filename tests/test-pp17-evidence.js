'use strict';
/* WS-A Phase A evidence for PP-17 (rebinding interface inconsistency).
 * Ordering bug in the keydown capture branch (app/index.html:1041):
 *   setBinding(action, code); rebindingAction = null;
 * setBinding() itself calls renderSettingsPanel(), which reads
 * rebindingAction — still set at that point — so the row renders
 * "Press a key… (Esc cancels)" instead of the newly assigned key, and
 * nothing re-renders after rebindingAction is cleared. The stale label
 * also survives closing + reopening the panel, because openPanel()
 * never re-renders the settings body.
 * Run: node tests/test-pp17-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-17 evidence — rebinding interface inconsistency');

check('after a successful rebind the row immediately shows the new key', () => {
  const h = loadGame();
  h.game.openPanel('settingsScreen');
  h.game.startRebind('forward');
  h.keyDown('KeyJ'); // assign J to Move forward
  assert.equal(h.game.rebinding, null, 'still in capture mode after assigning a key');
  const body = h.document.getElementById('settingsBody').innerHTML;
  assert.ok(body.indexOf('Press a key') < 0, 'row still says "Press a key…" after the rebind instead of showing J');
  assert.ok(body.indexOf('>J<') >= 0 || body.indexOf('J / ') >= 0, 'new key J is not displayed in the forward row');
});

check('closing + reopening Settings does not resurrect the stale capture label', () => {
  const h = loadGame();
  h.game.openPanel('settingsScreen');
  h.game.startRebind('forward');
  h.keyDown('KeyJ');
  h.game.closePanels();
  h.game.openPanel('settingsScreen');
  const body = h.document.getElementById('settingsBody').innerHTML;
  assert.ok(body.indexOf('Press a key') < 0, 'stale "Press a key…" label still shown after close + reopen');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
