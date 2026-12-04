'use strict';
/* PP-38 (WS-A, Medium) — No CI pipeline exists.
 * There is no .github/workflows directory and no automation that runs
 * the regression suite on any commit. The mission (§6, §24) requires
 * GitHub Actions and the gate "CI passing on exact release commit" —
 * that gate cannot be satisfied at all until a pipeline exists, so
 * every "suite green" claim rests on a manual local run (which is how
 * this audit verified 17/17, rather than via CI).
 * Run: node tests/test-pp38.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-38 — no CI pipeline');

check('a CI workflow exists that runs the regression suite', () => {
  const dir = path.join(__dirname, '..', '.github', 'workflows');
  assert.ok(fs.existsSync(dir), 'no .github/workflows directory');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'));
  assert.ok(files.length > 0, '.github/workflows has no workflow files');
  const runsSuite = files.some((f) => {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    return /npm test|node tests\/run-all\.js/.test(src);
  });
  assert.ok(runsSuite, 'no workflow runs the regression suite (npm test)');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
