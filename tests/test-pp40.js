'use strict';
/* PP-40 (WS-A, Low) — Status changes are not announced to assistive tech.
 * The game has no aria-live region anywhere in app/index.html: the
 * toast (#toast), achievement toast (#achToast), teach banner (#teach),
 * HUD fish/hearts/timer and the win/game-over screens are all visual
 * only. A screen-reader user gets no announcement of fish pickups,
 * achievements, damage, checkpoints or the end of a run. (Keyboard
 * operation itself works — menus are native buttons and the CSS does
 * not remove the default focus outline — so this is about announcements,
 * not about operability.)
 * Run: node tests/test-pp40.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-40 — no aria-live announcements');

check('app/index.html has at least one aria-live region for status changes', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  assert.ok(/aria-live/i.test(src), 'no aria-live region in app/index.html (toast/achToast/teach/HUD/end screens are visual-only)');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
