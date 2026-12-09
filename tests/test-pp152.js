'use strict';
/* PP-152 (Medium) — Pending settings durability (WS-NEW6).
 *
 * Settings changes are debounced (scheduleSettingsPersist, 250 ms
 * trailing write). The panel-close / restart / title-return paths
 * already flushed a pending write (closePanels, closeAllOverlays),
 * but APP CLOSE had no flush: closing the window killed the
 * renderer before the timer fired, so a setting changed <250 ms
 * before closing was silently lost (reproduced 2026-12-08 on base
 * c73396a: zero beforeunload/pagehide listeners in the harness).
 *
 * FIX: beforeunload + pagehide listeners call persistSettingsNow()
 * (a synchronous localStorage write, so it completes inside the
 * unload handler). A normal close with nothing pending is a no-op;
 * a failed write surfaces via G.saveError + the error box, never
 * silently.
 * Run: node tests/test-pp152.js
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function openSettings(h) {
  h.game.openPanel('settingsScreen');
  return h.document.getElementById('setMusic');
}
function dragMusic(h, value) {
  const el = openSettings(h);
  el.value = String(value);
  el.dispatch('input', { target: el });
  return el;
}

console.log('PP-152 — pending settings durability: lifecycle flushing');

check('beforeunload and pagehide listeners exist', () => {
  const h = loadGame();
  assert.ok(h.winListenerCount('beforeunload') >= 1, 'no beforeunload listener registered');
  assert.ok(h.winListenerCount('pagehide') >= 1, 'no pagehide listener registered');
});

check('immediate closure while a settings write is pending still saves the change (beforeunload)', () => {
  const h = loadGame();
  dragMusic(h, 30); // musicVol 0.3 applied live, write debounced (not yet stored)
  assert.equal(h.game.settings.musicVol, 0.3, 'the drag did not apply live');
  let raw = h.ls.getItem('penguinPeaksSaveV1');
  assert.ok(!raw || JSON.parse(raw).settings.musicVol !== 0.3, 'the write was not actually pending (control broken)');
  h.dispatchWindow('beforeunload'); // immediate app closure
  raw = h.ls.getItem('penguinPeaksSaveV1');
  assert.ok(raw, 'no save exists after the beforeunload flush');
  assert.equal(JSON.parse(raw).settings.musicVol, 0.3, 'the pending settings change was lost on close');
  const h2 = loadGame({ save: raw }); // restart reads it back
  assert.equal(h2.game.settings.musicVol, 0.3, 'the flushed setting did not survive a restart');
});

check('pagehide flushes a pending write too', () => {
  const h = loadGame();
  const el = openSettings(h);
  el.value = '55';
  el.dispatch('input', { target: el }); // sfxVol? no — setMusic is musicVol; use setSfx for variety
  const sfx = h.document.getElementById('setSfx');
  sfx.value = '55';
  sfx.dispatch('input', { target: sfx });
  assert.equal(h.game.settings.sfxVol, 0.55, 'the sfx drag did not apply live');
  h.dispatchWindow('pagehide');
  const raw = h.ls.getItem('penguinPeaksSaveV1');
  assert.ok(raw, 'no save exists after the pagehide flush');
  assert.equal(JSON.parse(raw).settings.sfxVol, 0.55, 'the pending sfx change was lost on close');
});

check('normal closure (change event) still persists immediately, and a no-op close writes nothing new', () => {
  const h = loadGame();
  const el = openSettings(h);
  el.value = '40';
  el.dispatch('input', { target: el });
  el.dispatch('change', { target: el }); // drag released: immediate persist
  const raw = h.ls.getItem('penguinPeaksSaveV1');
  assert.equal(JSON.parse(raw).settings.musicVol, 0.4, 'change-event persist did not write');
  h.dispatchWindow('beforeunload'); // nothing pending: must not throw or rewrite
  assert.equal(JSON.parse(h.ls.getItem('penguinPeaksSaveV1')).settings.musicVol, 0.4, 'no-op close changed the save');
});

check('storage failure on flush is visible (saveError), not silent', () => {
  const h = loadGame({ failWrites: true });
  dragMusic(h, 20);
  h.dispatchWindow('beforeunload'); // persist() throws inside the store; must not throw out of the handler
  assert.equal(h.game.G.saveError, true, 'a failed settings flush left no saveError');
  assert.equal(h.ls.getItem('penguinPeaksSaveV1'), null, 'a failing store must not gain a save');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-152 CHECKS PASSED');
