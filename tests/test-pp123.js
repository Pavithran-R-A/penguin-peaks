'use strict';
/* PP-123 (WS-PROD, High) — flipping GrantFileProtocolExtraPrivileges
 * breaks the shipped game: the file:// asar page never loads.
 *
 * Reproduction (WS-PROD 2026-12-07, Linux probe pack, Electron
 * 45.6.1): the production fuse flip (all five fuses, as WS-F93
 * documented) makes the packed binary fail to load its own game page
 * — `Failed to load URL: file://.../resources/app.asar/app/index.html
 * with error: ERR_FILE_NOT_FOUND` — and the window sits on an error
 * page. Single-fuse isolation matrix (each fuse alone to its
 * production value, all others at defaults, fresh launch each):
 * RunAsNode off LOADS OK; NodeOptions off LOADS OK; Inspect off
 * LOADS OK; AsarIntegrity on LOADS OK; FileProtocol off BROKEN
 * (reproduced 3/3: matrix + 2 retests). Restoring FileProtocol to
 * Enabled on the fully-flipped binary (other four still production)
 * makes the same pack LOAD OK. The fuse is therefore incompatible
 * with a file://-loaded asar app: the asar URL form needs the extra
 * file-protocol privileges to resolve. (WS-F93's 2026-12-06 note said
 * the all-five combination loaded twice; that observation conflicts
 * with this controlled matrix and is superseded for the policy —
 * recorded in PACKAGING_POLICY.md, not deleted.)
 *
 * Fix: GrantFileProtocolExtraPrivileges is NOT flipped (left at its
 * Electron default Enabled). The other four production fuses still
 * flip. The residual SEC-04 risk (file:// keeps extra privileges) is
 * bounded by the sandboxed renderer, no Node, no remote content, CSP
 * connect-src 'none' and the SEC-01 fix — see SECURITY_REPORT.md
 * SEC-04 disposition. Windows re-check is owed on the first real
 * Windows run (CI package-win): the asar-URL mechanism is
 * platform-independent in Electron, so Windows is expected to break
 * the same way — do NOT re-add this fuse without a Windows boot test.
 *
 * Regression: this test pins the four-fuse policy in
 * scripts/flip-fuses.mjs (the exact EXPECTED set) and in the policy
 * doc; the live probe (tests/prod-pack-probe.cjs) runs the --check
 * read-back and boots the packed binary, so a re-added fifth flip
 * fails in both places.
 * Run: node tests/test-pp123.js — EXPECTED: PASS on fixed source.
 * Wired into tests/run-all.js (WS-PROD).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

const repo = path.join(__dirname, '..');
const flipSrc = fs.readFileSync(path.join(repo, 'scripts', 'flip-fuses.mjs'), 'utf8');
const policy = fs.readFileSync(path.join(repo, 'docs', 'release', 'PACKAGING_POLICY.md'), 'utf8');

console.log('PP-123 — GrantFileProtocolExtraPrivileges must not be flipped');

check('flip-fuses flips exactly the four safe production fuses', () => {
  const m = flipSrc.match(/const EXPECTED = new Map\(\[([\s\S]*?)\]\);/);
  assert.ok(m, 'could not find the EXPECTED map in flip-fuses.mjs');
  /* The map carries a PP-123 comment naming the excluded fuse — strip
     comments so the check tests the flipped set, not the prose. */
  const expected = m[1].replace(/\/\*[\s\S]*?\*\//g, '');
  for (const fuse of ['RunAsNode', 'EnableNodeOptionsEnvironmentVariable',
    'EnableNodeCliInspectArguments', 'EnableEmbeddedAsarIntegrityValidation']) {
    assert.ok(expected.includes('FuseV1Options.' + fuse),
      'EXPECTED is missing ' + fuse);
  }
  assert.ok(!expected.includes('GrantFileProtocolExtraPrivileges'),
    'EXPECTED still flips GrantFileProtocolExtraPrivileges — PP-123: that fuse breaks file:// asar loading and the shipped game never boots');
  assert.equal((expected.match(/FuseV1Options\./g) || []).length, 4,
    'EXPECTED must list exactly 4 fuses, found ' + (expected.match(/FuseV1Options\./g) || []).length);
});

check('the four flipped fuses have the right production values', () => {
  const m = flipSrc.match(/const EXPECTED = new Map\(\[([\s\S]*?)\]\);/);
  const expected = m[1];
  assert.match(expected, /RunAsNode, \{ want: false/,
    'RunAsNode must flip OFF');
  assert.match(expected, /EnableNodeOptionsEnvironmentVariable, \{ want: false/,
    'EnableNodeOptionsEnvironmentVariable must flip OFF');
  assert.match(expected, /EnableNodeCliInspectArguments, \{ want: false/,
    'EnableNodeCliInspectArguments must flip OFF');
  assert.match(expected, /EnableEmbeddedAsarIntegrityValidation, \{ want: true/,
    'EnableEmbeddedAsarIntegrityValidation must flip ON');
});

check('the policy doc records the four-fuse policy and the PP-123 reason', () => {
  assert.ok(policy.includes('PP-123'),
    'PACKAGING_POLICY.md does not mention PP-123');
  assert.ok(/GrantFileProtocolExtraPrivileges.*NOT flipped|NOT flipped.*GrantFileProtocolExtraPrivileges/s.test(policy),
    'PACKAGING_POLICY.md does not state that GrantFileProtocolExtraPrivileges is not flipped');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
