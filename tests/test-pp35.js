'use strict';
/* PP-35 (WS-A, Low) — Test-only window-size env vars are unvalidated.
 * main.js:68-69 passes PP_WIDTH/PP_HEIGHT straight through parseInt
 * into new BrowserWindow({width, height}) with no finite/range check:
 * PP_WIDTH=abc yields NaN, PP_WIDTH=-5 / 0 yield a non-positive size,
 * PP_WIDTH=100000 yields an absurd window. These vars are test-driver
 * only (not a player-facing path), so this is robustness, not a
 * gameplay defect — but a garbage value can crash window creation
 * instead of falling back to the 1280x720 default.
 * Live Electron confirmation is still needed (this test proves the
 * code path, not the BrowserWindow reaction).
 * Run: node tests/test-pp35.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-35 — PP_WIDTH/PP_HEIGHT unvalidated');

/* WS-B correction (2026-12-04): the original check 1 asserted
 * Number.isFinite(parseInt('abc', 10)), which is false BY CONSTRUCTION
 * — parseInt('abc') is always NaN, so no main.js change could ever
 * make it pass. Replaced with a behavioural check: extract main.js's
 * parseWindowSize helper and prove it falls back / clamps instead of
 * passing NaN through. */
check('a non-numeric PP_WIDTH falls back to the default instead of reaching BrowserWindow as NaN', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const m = src.match(/function parseWindowSize\([\s\S]*?\n}/);
  assert.ok(m, 'setup failed: no parseWindowSize helper in main.js');
  const parseWindowSize = eval('(' + m[0].replace('function parseWindowSize', 'function') + ')');
  assert.equal(parseWindowSize('abc', 1280), 1280, 'non-numeric width did not fall back to 1280');
  assert.equal(parseWindowSize(undefined, 1280), 1280, 'unset width did not fall back to 1280');
  assert.equal(parseWindowSize('-5', 1280), 320, 'negative width was not clamped to 320');
  assert.equal(parseWindowSize('0', 720), 320, 'zero height was not clamped to 320');
  assert.equal(parseWindowSize('100000', 1280), 7680, 'absurd width was not clamped to 7680');
  assert.equal(parseWindowSize('900', 1280), 900, 'valid width was changed');
  assert.equal(parseWindowSize('720', 720), 720, 'valid height was changed');
});

check('main.js validates PP_WIDTH/PP_HEIGHT before window creation', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const block = src.slice(src.indexOf('PP_WIDTH'), src.indexOf('function createWindow'));
  assert.ok(/isFinite|isNaN|Math\.max|Math\.min|clamp/.test(block),
    'no finite/range validation between parsing PP_WIDTH/PP_HEIGHT and using them');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
