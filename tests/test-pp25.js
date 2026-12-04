'use strict';
/* PP-25 / SEC-01 — stored XSS via saved key bindings.
 * loadSave() accepted ANY array of strings as bindings and prettyKey()
 * did no escaping, so a hand-edited save carrying
 *   </b><img src=x onerror=alert(document.domain)>
 * as a binding passed validation unchanged and landed in innerHTML in
 * renderControlsHelp() and the settings panel — script execution in
 * the file:// / Electron origin, which can read local files.
 * Repair: bindings are validated against an allowlist of real
 * KeyboardEvent.code values (plus a 4-code cap) on load AND in
 * setBinding(); prettyKey() HTML-escapes its output, so even a string
 * that somehow reaches a label renders as text, never markup.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-25 stored XSS via saved key bindings');

const PAYLOAD = '</b><img src=x onerror=alert(document.domain)>';

function bindings(h) { return JSON.parse(JSON.stringify(h.game.settings.bindings)); }

function saveWithBindings(b) {
  return JSON.stringify({ settings: { bindings: b } });
}

check('SEC-01 payload binding is dropped to the default on load', () => {
  const h = loadGame({ save: saveWithBindings({ jump: [PAYLOAD] }) });
  assert.deepEqual(bindings(h).jump, ['Space'], 'payload survived load: ' + JSON.stringify(bindings(h).jump));
  h.game.openPanel('settingsScreen');
  const body = h.elsById.settingsBody.innerHTML;
  assert.ok(!/<img|onerror|alert\(/.test(body), 'payload markup reached the settings panel: ' + body.slice(0, 200));
  h.game.startGame(); // renders the controls help line
  const help = h.elsById.controlsHelp.innerHTML;
  assert.ok(!/<img|onerror|alert\(/.test(help), 'payload markup reached the controls help');
});

check('mixed valid + hostile array keeps only the valid codes', () => {
  const h = loadGame({ save: saveWithBindings({ jump: ['Space', '<script>alert(1)</script>', 'KeyJ'] }) });
  assert.deepEqual(bindings(h).jump, ['Space', 'KeyJ'], 'filtering wrong: ' + JSON.stringify(bindings(h).jump));
  h.game.openPanel('settingsScreen');
  assert.ok(!/<script|alert\(/.test(h.elsById.settingsBody.innerHTML), 'hostile string reached the settings panel');
});

check('binding arrays are capped at 4 codes', () => {
  const h = loadGame({ save: saveWithBindings({ jump: ['Space', 'KeyJ', 'KeyK', 'KeyL', 'KeyM', 'KeyN'] }) });
  assert.equal(bindings(h).jump.length, 4, 'cap not applied: ' + JSON.stringify(bindings(h).jump));
});

check('setBinding rejects hostile codes and accepts real ones', () => {
  const h = loadGame();
  assert.equal(h.game.setBinding('jump', PAYLOAD), false, 'setBinding accepted the payload');
  assert.deepEqual(bindings(h).jump, ['Space'], 'bindings changed after rejected setBinding');
  assert.equal(h.game.setBinding('jump', 'KeyJ'), true, 'setBinding rejected a real code');
  assert.deepEqual(bindings(h).jump, ['KeyJ'], 'valid rebind did not land');
  h.game.openPanel('settingsScreen');
  assert.ok(!/<img|onerror/.test(h.elsById.settingsBody.innerHTML), 'markup in settings after rebind');
});

check('valid custom bindings still load and render', () => {
  const h = loadGame({ save: saveWithBindings({ jump: ['KeyJ'], slide: ['KeyX', 'ShiftLeft'] }) });
  assert.deepEqual(bindings(h).jump, ['KeyJ']);
  assert.deepEqual(bindings(h).slide, ['KeyX', 'ShiftLeft']);
  h.game.openPanel('settingsScreen');
  const body = h.elsById.settingsBody.innerHTML;
  assert.ok(body.indexOf('J') >= 0, 'custom binding label missing from settings');
  // A real rebind through the UI still works end to end.
  h.game.startRebind('jump');
  h.keyDown('KeyK');
  assert.deepEqual(bindings(h).jump, ['KeyK'], 'keyboard rebind did not land');
});

if (failures) { console.log(`PP-25: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-25: ALL PASS');
