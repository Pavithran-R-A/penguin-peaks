'use strict';
/* PP-17 — rebinding interface inconsistency (WS-A pin: the keydown
 * handler calls setBinding() — which itself calls
 * renderSettingsPanel() — BEFORE clearing rebindingAction, so the row
 * renders "Press a key…" instead of the new key, and nothing re-renders
 * after. The stale label also survives close+reopen).
 * Repair: clear rebindingAction BEFORE setBinding() so the re-render
 * shows the new key immediately and capture mode exits; re-render the
 * settings panel on open so labels are never stale.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-17 rebinding interface');

function settingsBody(h) { return h.document.getElementById('settingsBody').innerHTML; }

check('assigning a key shows it immediately and exits capture mode', () => {
  const h = loadGame();
  h.keyDown('KeyO');
  h.document.getElementById('rebind-jump').click();
  assert.equal(h.game.rebinding, 'jump', 'setup failed: capture did not start');
  assert.ok(settingsBody(h).includes('Press a key'), 'capture prompt not shown while capturing');
  h.keyDown('KeyJ');
  assert.equal(h.game.rebinding, null, 'still in capture mode after assigning');
  assert.deepEqual(JSON.parse(JSON.stringify(h.game.settings.bindings.jump)), ['KeyJ']);
  const body = settingsBody(h);
  assert.ok(!body.includes('Press a key'), 'panel still shows "Press a key…" after assigning: ' + body.slice(0, 200));
  assert.ok(body.includes('>J<'), 'panel does not show the new key J: ' + body.slice(0, 300));
});

check('Escape cancels the capture and keeps the old binding', () => {
  const h = loadGame();
  h.keyDown('KeyO');
  h.document.getElementById('rebind-jump').click();
  h.keyDown('Escape');
  assert.equal(h.game.rebinding, null, 'Escape did not cancel the capture');
  assert.deepEqual(JSON.parse(JSON.stringify(h.game.settings.bindings.jump)), ['Space']);
  assert.ok(settingsBody(h).includes('>Space<'), 'panel does not show the kept binding after cancel');
});

check('the label survives close + reopen of Settings', () => {
  const h = loadGame();
  h.keyDown('KeyO');
  h.document.getElementById('rebind-jump').click();
  h.keyDown('KeyJ');
  h.keyDown('KeyO'); // close (O toggles)
  assert.ok(h.document.getElementById('settingsScreen').classList.contains('hidden'), 'settings did not close');
  h.keyDown('KeyO'); // reopen
  const body = settingsBody(h);
  assert.ok(body.includes('>J<'), 'reopened panel lost the new key: ' + body.slice(0, 300));
  assert.ok(!body.includes('Press a key'), 'reopened panel shows a stale capture prompt');
});

check('a held-key auto-repeat does not assign during capture', () => {
  const h = loadGame();
  h.keyDown('KeyO');
  h.document.getElementById('rebind-jump').click();
  h.keyDown('KeyJ', { repeat: true });
  assert.equal(h.game.rebinding, 'jump', 'auto-repeat assigned the key mid-capture');
  assert.deepEqual(JSON.parse(JSON.stringify(h.game.settings.bindings.jump)), ['Space']);
  h.keyDown('KeyJ');
  assert.deepEqual(JSON.parse(JSON.stringify(h.game.settings.bindings.jump)), ['KeyJ']);
});

check('the newly bound key works in the game', () => {
  const h = loadGame();
  h.keyDown('KeyO');
  h.document.getElementById('rebind-jump').click();
  h.keyDown('KeyJ');
  h.keyDown('KeyO'); // close settings
  h.game.startGame();
  h.keyDown('KeyJ');
  h.runFrames(3, 1 / 60);
  assert.ok(h.game.G.pos.y > 0 || h.game.G.vy > 0, 'newly bound J did not jump');
});

if (failures) { console.log(`PP-17: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-17: ALL PASS');
