'use strict';
/* PP-34 (WS-A, Low) — Build provenance is not wired into packaging.
 * scripts/build-info.js exists and M2g's test generates build-info.json
 * as a side effect — but the file is gitignored (.gitignore lists it),
 * no build/pack script runs build:info (package.json pack:win32 does
 * not invoke it), and it is not tracked in git. A packaged Windows
 * build therefore carries no build-info.json unless someone remembers
 * to run `npm run build:info` by hand first: the shipped tree has no
 * version+SHA+timestamp provenance to trace a build back to its source.
 * Run: node tests/test-pp34.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-34 — build provenance not wired into packaging');

check('pack:win32 generates build-info.json (runs build:info)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  assert.ok(pkg.scripts['pack:win32'].indexOf('build:info') >= 0,
    'pack:win32 does not run build:info: ' + pkg.scripts['pack:win32']);
});

check('build-info.json is tracked in git (not gitignored)', () => {
  const repo = path.join(__dirname, '..');
  const tracked = execSync('git ls-files build-info.json', { cwd: repo, encoding: 'utf8' }).trim();
  assert.ok(tracked.length > 0, 'build-info.json is not tracked in git (it is gitignored, so no provenance ships with the tree)');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
