'use strict';
/* PP-39 (WS-A, Low) — Mission ledger docs required by §25 are missing.
 * The mission doc (§25) requires 12 ledger documents throughout
 * development. Only 3 exist (RELEASE_MISSION.md, DEFECT_REGISTER.md,
 * OWNER_ACTIONS.md); the other 9 are absent, so requirements
 * traceability, the design document, test matrix, performance and
 * security reports, asset licences, release checklist, release
 * verification and changelog have no home yet.
 * Run: node tests/test-pp39.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-39 — missing §25 ledger documents');

const REQUIRED = [
  'RELEASE_MISSION.md', 'DEFECT_REGISTER.md', 'REQUIREMENTS_TRACEABILITY.md',
  'GAME_DESIGN_DOCUMENT.md', 'TEST_MATRIX.md', 'PERFORMANCE_REPORT.md',
  'SECURITY_REPORT.md', 'ASSET_LICENSES.md', 'RELEASE_CHECKLIST.md',
  'OWNER_ACTIONS.md', 'RELEASE_VERIFICATION.md', 'CHANGELOG.md',
];

check('all 12 §25 ledger documents exist under docs/release/', () => {
  const dir = path.join(__dirname, '..', 'docs', 'release');
  const missing = REQUIRED.filter((f) => !fs.existsSync(path.join(dir, f)));
  assert.equal(missing.length, 0, 'missing ledger docs: ' + missing.join(', '));
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
