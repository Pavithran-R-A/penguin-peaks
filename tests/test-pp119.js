'use strict';
/* PP-119 (WS-CX, Low) — Keyboard Tab focus is invisible in the menus.
 *
 * The stylesheet's only focus ring is `.pad-focus` — the class the
 * gamepad D-pad navigation adds (PP-22). There is no `:focus` or
 * `:focus-visible` rule anywhere, so a keyboard-only player pressing
 * Tab through the title / settings / pause menus gets NO visible
 * indication of which button is focused. Gamepad players see a gold
 * ring; keyboard players see nothing. (Verified live: after two Tabs
 * on the title screen the focused button's computed outline-style was
 * "none".)
 *
 * Fix: a `:focus-visible` rule next to `.pad-focus`, same gold ring,
 * for buttons and inputs (settings sliders/checkboxes included).
 * The gamepad path is untouched.
 *
 * The computed-style half of this is verified by the live Electron
 * probe in the WS-CX review note (harness DOM has no computed style);
 * this file pins the rule in the shipped stylesheet and that the
 * gamepad ring still exists.
 * Run: node tests/test-pp118.js — EXPECTED: PASS on fixed source.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-119 — keyboard focus is visible');
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
const style = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
assert.ok(style, 'no <style> block found in app/index.html');

check(':focus-visible rule exists and draws a gold outline', () => {
  const m = style.match(/:focus-visible\s*\{([^}]*)\}/);
  assert.ok(m, 'no :focus-visible rule in the stylesheet');
  assert.match(m[1], /outline\s*:\s*3px\s+solid\s+#ffd166/, 'focus-visible rule has no 3px solid #ffd166 outline: ' + m[1].trim());
  assert.match(m[1], /outline-offset\s*:\s*2px/, 'focus-visible rule has no 2px outline-offset');
});

check(':focus-visible covers buttons and inputs (menus + settings)', () => {
  const m = style.match(/([^{}]*:focus-visible[^{}]*)\{/);
  assert.ok(m, 'no :focus-visible selector found');
  assert.match(m[1], /button/, 'focus-visible does not cover buttons');
  assert.match(m[1], /input/, 'focus-visible does not cover inputs (settings sliders/checkboxes)');
});

check('gamepad .pad-focus ring is untouched', () => {
  assert.match(style, /\.pad-focus\s*\{[^}]*outline\s*:\s*3px\s+solid\s+#ffd166/, '.pad-focus ring changed or missing');
});

console.log(failures === 0 ? 'PP-119 PASS' : 'PP-119 FAIL (' + failures + ' failures)');
process.exitCode = failures ? 1 : 0;
