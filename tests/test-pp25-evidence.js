'use strict';
/* WS-A Phase A evidence for PP-25 (unsafe HTML interpolation).
 * loadSave() accepts any string as a binding code (only typeof checks),
 * and bindingLabel() output flows unescaped into innerHTML in
 * renderControlsHelp() (app/index.html:945) and renderSettingsPanel()
 * (app/index.html:958). A crafted save file therefore injects live HTML
 * on load — a stored-HTML-injection vector via persisted data.
 * Caveat: exploiting it needs write access to the local save; the
 * Electron renderer is sandboxed (contextIsolation, no nodeIntegration),
 * which bounds the impact — the injection itself is real either way.
 * Run: node tests/test-pp25-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-25 evidence — unsafe HTML interpolation from saved bindings');

check('a saved binding containing markup is escaped, not injected into innerHTML', () => {
  const payload = '<img src=x onerror=alert(1)>';
  const save = JSON.stringify({ settings: { bindings: { forward: [payload] } } });
  const h = loadGame({ save });
  const help = h.document.getElementById('controlsHelp').innerHTML;
  const settings = h.document.getElementById('settingsBody').innerHTML;
  assert.ok(help.indexOf('<img') < 0, 'controls help innerHTML contains raw injected markup: ' + help.slice(0, 160));
  assert.ok(settings.indexOf('<img') < 0, 'settings panel innerHTML contains raw injected markup');
});

check('loadSave rejects binding codes that are not plausible key codes', () => {
  const payload = '<img src=x onerror=alert(1)>';
  const save = JSON.stringify({ settings: { bindings: { forward: [payload] } } });
  const h = loadGame({ save });
  const stored = h.game.save.settings.bindings.forward;
  assert.ok(stored.indexOf(payload) < 0, 'implausible binding code was accepted into the live bindings: ' + JSON.stringify(stored));
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
