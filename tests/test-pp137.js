'use strict';
/* PP-137 (WS-REPRO125; fix wave owns the doc fixes) — Stale release documentation.
 *
 * Catalog: docs/release/PP137_STALE_DOCS_CATALOG.md (file + line for
 * every item). This test pins the STALE-LIVE claims — present-tense
 * statements contradicted by current evidence — and fails while any
 * remains. Dated historical records (CHANGELOG entries, TEST_MATRIX
 * dated run records, DEFECT_REGISTER reproductions, dated currency
 * notes) are legitimate history and are NOT asserted on here; the
 * catalog lists them under "Checked, not stale".
 *
 * Current evidence the claims contradict (base 16adaea; the catalog
 * was written at ef33348, suite 114/114):
 *   - GitHub Actions run 47818765855 HAS executed (owner brief §2):
 *     regression + architecture + Windows packaging passed, CI fails
 *     on the security audit (PP-130), not on billing.
 *   - Electron is 45.6.1 (`package.json` ^45.6.1; PP-37 closed).
 *   - Campaign is 8 worlds / 24 levels / 207 fish; suite 116/116 at
 *     base, 123/123 after the PP-132..138 wave; Worlds 7–8 built
 *     (WS-CAMP78/78B).
 *   - Windows CI (`windows-latest`) runs pack:win32 natively, so
 *     exe version stamping needs no Wine install.
 *
 * EXPECTED (after the fix wave): all checks PASS — each stale claim
 * replaced by current evidence (old wording kept only inside an
 * explicitly dated "History" note where the audit trail needs it,
 * paraphrased so the stale patterns do not match).
 * Run: node tests/test-pp137.js
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-137 — stale release documentation (see PP137_STALE_DOCS_CATALOG.md)');

const docs = path.join(__dirname, '..', 'docs', 'release');
function read(f) { return fs.readFileSync(path.join(docs, f), 'utf8'); }

// [file, pattern, catalog id, what the current evidence is]
const STALE = [
  ['RELEASE_CHECKLIST.md', /no GitHub Actions run has ever executed/, 'A1', 'run 47818765855 executed; CI fails on the security audit, not billing'],
  ['RELEASE_CHECKLIST.md', /allowance is exhausted \(billing block/, 'A2', 'no exhausted-allowance block: Actions ran'],
  ['RELEASE_CHECKLIST.md', /billing block pending\) must confirm the win32/, 'A3', 'package-win HAS run (run 47818765855)'],
  ['RELEASE_CHECKLIST.md', /Wine install approval \(exe version stamping\)/, 'C2', 'Windows CI stamps natively; no Wine install route'],
  ['RELEASE_CHECKLIST.md', /Worlds 7–8 pending with WS-CAMP78/, 'D3', 'Worlds 7–8 landed; campaign complete'],
  ['RELEASE_VERIFICATION.md', /no GitHub Actions run has ever[\s\S]{0,40}executed/, 'A4', 'run 47818765855 executed'],
  ['RELEASE_VERIFICATION.md', /No Actions run has executed \(allowance exhausted/, 'A5', 'run 47818765855 executed'],
  ['RELEASE_VERIFICATION.md', /no Actions run has ever executed \(BLOCKED\)/, 'A6', 'the CI packaging step HAS run'],
  ['SECURITY_REPORT.md', /No CI pipeline exists in the repo \(no GitHub Actions\)/, 'A7', '.github/workflows/ci.yml exists and has executed'],
  ['SECURITY_REPORT.md', /billing[\s\S]block pending\)/, 'A8', 'package-win HAS run; no billing block pending'],
  ['PACKAGING_POLICY.md', /\(billing block pending\)/, 'A9', 'package-win HAS run (run 47818765855)'],
  ['PACKAGING_POLICY.md', /that needs Wine/, 'C3', 'Windows CI stamps natively; no Wine needed'],
  ['OWNER_ACTIONS.md', /Wine install approval/, 'C1', 'owner action is now verifying CI stamping, not approving Wine'],
  ['ASSET_LICENSES.md', /Electron 45\.5\.0/, 'B1/B2', 'Electron is 45.6.1 (PP-37 closed)'],
  ['ASSET_LICENSES.md', /Worlds 7–8 NOT yet built|Worlds 7–8 are designed only/, 'D5/D6', 'Worlds 7–8 built (WS-CAMP78/78B)'],
  ['ASSET_LICENSES.md', /Worlds 6–8 art is designed but NOT yet built/, 'D5', 'Worlds 6–8 art built'],
  ['REQUIREMENTS_TRACEABILITY.md', /No Actions run has ever executed/, 'A10', 'run 47818765855 executed'],
];

for (const [file, pattern, id, current] of STALE) {
  check(id + ': ' + file + ' no longer states the stale claim', () => {
    const text = read(file);
    assert.ok(!pattern.test(text),
      'STALE CLAIM STILL PRESENT (' + id + '): ' + file + ' matches ' + pattern + ' — current evidence: ' + current);
  });
}

check('the catalog itself exists and lists every stale claim with file + line', () => {
  const catalog = read('PP137_STALE_DOCS_CATALOG.md');
  for (const id of ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'B1', 'B2', 'B3', 'B4', 'C1', 'C2', 'C3', 'C4', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'E1', 'E2', 'E3']) {
    assert.ok(catalog.includes(id), 'catalog is missing entry ' + id);
  }
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
