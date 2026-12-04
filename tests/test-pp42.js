'use strict';
/* PP-42 (WS-A, Medium) — Settings sliders rebuild the panel on every
 * input event, breaking drag.
 * The range inputs wire 'input' -> persist() -> applySettings()
 * (app/index.html: renderSettingsPanel), and applySettings() always
 * calls renderSettingsPanel(), which replaces #settingsBody.innerHTML
 * wholesale. Dragging a slider (render scale, music volume, SFX volume)
 * therefore detaches the very element being dragged after the first
 * tick: the drag ends, the thumb freezes, and the user must click again
 * for every increment. Clicking still works (one tick per click), so
 * the controls are usable but not draggable — the primary way anyone
 * adjusts a volume slider.
 * The node harness stubs innerHTML as a plain property and does not
 * model element detachment, so this test asserts the defective code
 * shape directly; a one-drag check in a real browser is the live
 * confirmation (WS-D / owner).
 * Run: node tests/test-pp42.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-42 — settings sliders rebuild the panel on every input event');

function applySettingsBody() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  const start = src.indexOf('function applySettings()');
  return src.slice(start, src.indexOf('document.addEventListener', start));
}

check('applySettings does not rebuild the settings panel (slider drag safety)', () => {
  const body = applySettingsBody();
  assert.ok(body.indexOf('renderSettingsPanel') < 0,
    'applySettings() calls renderSettingsPanel(), which replaces #settingsBody.innerHTML — every slider input event detaches the dragged slider');
});

check('slider input handlers do not trigger a full panel re-render', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  for (const id of ['setScale', 'setMusic', 'setSfx']) {
    const at = src.indexOf("wire('" + id + "','input'");
    assert.ok(at >= 0, 'setup failed: no input handler for ' + id);
    const handler = src.slice(at, src.indexOf('});', at));
    assert.ok(handler.indexOf('applySettings') < 0,
      id + ' input handler calls applySettings(), which rebuilds the whole settings panel mid-drag');
  }
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
