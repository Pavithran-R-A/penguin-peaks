'use strict';
/* PP-162 (Low) — A failed settings flush on a real close leaves no
 * persistent trace (REAUDIT-A F-04, WS-FIX9).
 *
 * REPRODUCTION (base 9904a5b): persistSettingsNow() → persist() sets
 * G.saveError and shows the error box on write failure — but on a
 * real window close that error box dies with the window, and nothing
 * persistent records the failure. The player discovers the lost
 * setting only at next launch, with no explanation.
 *
 * FIX: on a failed flush, the renderer emits a distinctive console
 * error ('[Penguin Peaks] settings-flush-failed: ...') and main.js
 * forwards exactly that marker into lifecycle.log (the PP-151
 * diagnostics channel) via a webContents console-message listener.
 * No new IPC/preload surface was added for one diagnostic line: the
 * renderer is sandboxed with no Node fs, and a preload file would
 * need a 7th entry in the 6-file asar allowlist. The marker text is
 * the contract between the renderer line and main.js — both ends are
 * pinned here.
 * Run: node tests/test-pp162.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

const repo = path.join(__dirname, '..');
const MARKER = '[Penguin Peaks] settings-flush-failed';

/* Capture console.error output around fn (the harness runs the game
   in a vm context whose console IS this process's console). */
function captureConsoleError(fn) {
  const seen = [];
  const orig = console.error;
  console.error = (...a) => { seen.push(a.map(String).join(' ')); };
  try { fn(); } finally { console.error = orig; }
  return seen;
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

console.log('PP-162 — a failed settings flush leaves a diagnosable trace in lifecycle.log');

check('a failed flush on close emits the settings-flush-failed marker (and still sets saveError)', () => {
  const h = loadGame({ failWrites: true });
  dragMusic(h, 20); // musicVol 0.2 applied live, write debounced (not yet stored)
  const seen = captureConsoleError(() => { h.dispatchWindow('beforeunload'); });
  assert.equal(h.game.G.saveError, true, 'a failed settings flush left no saveError');
  assert.ok(seen.some((m) => m.includes(MARKER)),
    'no settings-flush-failed marker was emitted on flush failure (saw: ' + JSON.stringify(seen) + ')');
});

check('a successful flush emits no marker', () => {
  const h = loadGame();
  dragMusic(h, 30);
  const seen = captureConsoleError(() => { h.dispatchWindow('beforeunload'); });
  assert.equal(h.game.G.saveError, false, 'a successful flush set saveError');
  assert.ok(!seen.some((m) => m.includes(MARKER)), 'a successful flush emitted the failure marker: ' + JSON.stringify(seen));
  const raw = h.ls.getItem('penguinPeaksSaveV1');
  assert.ok(raw && JSON.parse(raw).settings.musicVol === 0.3, 'the flushed setting was not saved');
});

check('a no-op close (nothing pending) emits no marker', () => {
  const h = loadGame();
  const seen = captureConsoleError(() => { h.dispatchWindow('beforeunload'); });
  assert.ok(!seen.some((m) => m.includes(MARKER)), 'a no-op close emitted the failure marker');
});

check('main.js forwards the marker into lifecycle.log (the PP-151 diagnostics channel)', () => {
  const mainJs = fs.readFileSync(path.join(repo, 'main.js'), 'utf8');
  assert.ok(/console-message/.test(mainJs), 'main.js has no console-message listener');
  assert.ok(mainJs.includes(MARKER), 'main.js does not recognise the settings-flush-failed marker');
  assert.ok(/logLifecycle\('settings-flush-failed'/.test(mainJs),
    'main.js does not log the marker to lifecycle.log under settings-flush-failed');
  const game = fs.readFileSync(path.join(repo, 'app', 'index.html'), 'utf8');
  assert.ok(game.includes(MARKER), 'app/index.html never emits the settings-flush-failed marker');
  assert.ok(/persistSettingsNow\(\)[\s\S]*?saveError[\s\S]*?settings-flush-failed/.test(game),
    'the marker is not emitted from the flush path (persistSettingsNow on saveError)');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-162 CHECKS PASSED');
