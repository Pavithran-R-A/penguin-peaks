'use strict';
/* PP-37 (WS-A, Low) — Pinned Electron is one patch behind current stable.
 * package-lock.json pins electron 45.5.0, but Electron 45.6.1 stable
 * was released 2026-12-03 (one day before this audit) and "also updates
 * Chromium" — i.e. the pinned runtime is missing the latest Chromium
 * fixes. The caret range in package.json (^45.5.0) would allow 45.6.1
 * on a fresh install, but the lockfile pins 45.5.0, so every build from
 * this tree ships the older runtime. No advisory listed 45.5.0 itself
 * as affected as of 2026-12-04 (newest fix named was 45.0.0-beta.6),
 * so this is a currency gap, not a known exploited CVE: bump the
 * lockfile and re-run the regression + live checks.
 * Run: node tests/test-pp37.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-37 — pinned Electron behind current stable');

function cmp(a, b) {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) { if (pa[i] !== pb[i]) return pa[i] - pb[i]; }
  return 0;
}

check('lockfile Electron is at least 45.6.1 (stable, 2026-12-03, Chromium update)', () => {
  const lock = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package-lock.json'), 'utf8'));
  const v = lock.packages['node_modules/electron'].version;
  assert.ok(cmp(v, '45.6.1') >= 0, 'pinned Electron is ' + v + ', behind current stable 45.6.1 (2026-12-03)');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
