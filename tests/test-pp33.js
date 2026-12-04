'use strict';
/* PP-33 (WS-A, Low) — No Content-Security-Policy on the game page.
 * app/index.html ships no CSP meta tag, and main.js sets no CSP via
 * session/webPreferences, although the mission (§17) requires following
 * the Electron security checklist (restrictive CSP). The page loads
 * only local files and the renderer is sandboxed with contextIsolation
 * and no nodeIntegration, so the immediate exposure is low — but the
 * PP-25 stored-HTML vector shows why a CSP (e.g. script-src 'self',
 * object-src 'none') is the right defence-in-depth here: it would
 * neutralise injected markup even if a rendering sink is missed.
 * main.js also registers no window-open/navigation guard; there is
 * currently no window.open/navigation surface in the game, so that part
 * is noted, not asserted.
 * Run: node tests/test-pp33.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-33 — missing Content-Security-Policy');

check('app/index.html declares a Content-Security-Policy', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  assert.ok(/Content-Security-Policy/i.test(src), 'no CSP meta tag in app/index.html');
});

check('the root web demo carries the same CSP (single canonical source)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(/Content-Security-Policy/i.test(src), 'no CSP meta tag in index.html');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
