'use strict';
/* WS-PPREPRO — PP-60 (brief PP-56): expand CI beyond harness tests.
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp60-repro.js   (expect FAILs on d310b59)
 *
 * Evidence: .github/workflows/ci.yml (single job `test`, ubuntu-latest)
 * covers exactly: checkout, setup-node 20, `npm ci`, validate-levels.js,
 * run-all.js, run-arch.js. Missing, against the brief's list:
 *  - security checks: no `npm audit` (or audit-ci) step — the
 *    RELEASE_VERIFICATION §4 row records "`npm audit` clean — NOT
 *    VERIFIED — never ran (PP-37)".
 *  - production build: no `npm run build:info`, no `pack:win32`
 *    (electron-packager) step — test-pp34 only asserts pack:win32
 *    *would* run build:info; no CI step ever runs it.
 *  - packaging: no asar/fuse/dist verification step.
 *  - application smoke test: no Electron launch (proof-live-smoke /
 *    live-electron-check are on-demand scripts, TEST_MATRIX.md:297
 *    "Run on demand, not in CI").
 *  - dependency installation IS covered (npm ci — PP-45, fixed).
 * Billing block (context, not a code defect): the workflow header +
 * DEFECT_REGISTER PP-38 record that the Actions allowance is
 * exhausted, so NO run has ever executed — even the covered steps
 * have only ever run locally (verified-local step). Expanding the
 * workflow while the allowance is exhausted changes nothing until
 * it returns; the expansion must still land so it runs then.
 * Fix acceptance: ci.yml gains audit + build/pack + smoke steps
 * (or a documented reason each is out of scope), each verified
 * locally first; the billing-block status stays stated, never
 * presented as green.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
const CI = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'ci.yml'), 'utf8');

console.log('PP-60 (brief PP-56) repro — CI coverage vs the brief\'s list');

check('CONTROL: dependency installation is covered (npm ci)', () => {
  assert.ok(/npm ci/.test(CI), 'ci.yml has no npm ci step');
});

check('CI runs a security check (npm audit)', () => {
  assert.ok(/npm audit/.test(CI), 'ci.yml has no npm audit step (RELEASE_VERIFICATION §4: npm audit never ran)');
});

check('CI runs a production build (build:info / pack:win32)', () => {
  assert.ok(/build:info|pack:win32|electron-packager/.test(CI),
    'ci.yml has no production-build step — no CI run ever builds the Windows package');
});

check('CI verifies packaging output (asar / dist / fuses)', () => {
  assert.ok(/asar|dist\/|fuses/.test(CI), 'ci.yml has no packaging-verification step');
});

check('CI runs an application smoke test (Electron launch)', () => {
  assert.ok(/proof-live-smoke|live-electron|electron \./.test(CI),
    'ci.yml has no Electron smoke-test step (live provers are on-demand only, TEST_MATRIX.md:297)');
});

check('CI does not present itself as green while the billing block stands', () => {
  assert.ok(/allowance|billing/i.test(CI),
    'ci.yml no longer states the billing block — a reader could mistake the workflow for a green CI');
});

console.log(failures ? ('PP-60 REPRODUCED: ' + failures + ' check(s) failing — CI covers harness tests only') : 'PP-60 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
