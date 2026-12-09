'use strict';
/* PP-100 (WS-REVAL, Medium) — Production packaging lacks a verified
 * minimal-file distribution policy + hardening.
 *
 * package.json pack:win32 runs electron-packager with NO --asar, NO
 * --ignore and no fuse configuration, so the shipped resources/app is
 * a loose copy of the whole app directory: the first-party census
 * below (tests/ 21 MB, docs/, scripts/, .github/, root md files) all
 * ship to the customer, and the game source sits readable on disk.
 * CORRECTION (SECURITY_REPORT.md SEC-08, verified against the
 * installed @electron/packager 20.3.1 source — WS-SEC2, PP-130
 * migrated electron-packager 17.1.2 to the maintained
 * @electron/packager; `prune` still defaults to true): `prune`
 * defaults to true, so devDependencies ARE pruned — no --prune gap
 * exists; the gaps are asar, ignore, fuses and the policy itself. The CI packaging step asserts
 * only that the exe + game files exist (ci.yml header note 4: "It
 * does NOT assert asar / fuse flips / exclusion of tests+docs+
 * scripts: pack:win32 does not enable asar or exclusions yet (SEC-08,
 * OPEN — Phase Q packaging work)"), and no minimal-file distribution
 * policy is documented anywhere (brief §14/§16). A verified policy
 * must state exactly what ships, exclude everything else, enable
 * asar (+ integrity where supported) and the production fuses, and be
 * checked by inspecting the actual distribution contents.
 *
 * Wired into tests/run-all.js (WS-F93, 2026-12-06).
 * Run: node tests/test-pp100-repro.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-100 — production packaging lacks a verified minimal-file distribution policy + hardening');

const repo = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
const pack = (pkg.scripts && pkg.scripts['pack:win32']) || '';
console.log('  pack:win32 = ' + pack);

function census(dir) {
  let files = 0, bytes = 0;
  (function walk(d) {
    fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); }
      else { files++; bytes += fs.statSync(p).size; }
    });
  })(path.join(repo, dir));
  return { files, mb: (bytes / 1048576).toFixed(1) };
}
const nonShipping = ['tests', 'docs', 'scripts', '.github'];
const censusOut = nonShipping.map((d) => d + ': ' + JSON.stringify(census(d))).join('; ');
console.log('  non-shipping first-party material under the app root: ' + censusOut);

check('packaging enables asar (source not shipped as loose files)', () => {
  assert.ok(/--asar\b/.test(pack), 'pack:win32 has no --asar flag');
});

check('packaging excludes non-shipping material (tests/docs/scripts/.github)', () => {
  assert.ok(/--ignore\b/.test(pack) && /tests/.test(pack) && /docs/.test(pack),
    'pack:win32 has no --ignore excluding tests/docs/scripts');
});

check('packaging flips the production fuses (runAsNode / nodeOptions / inspect off)', () => {
  const all = fs.readFileSync(path.join(repo, 'package.json'), 'utf8') +
    fs.readFileSync(path.join(repo, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.ok(/@electron\/fuses/.test(all),
    'no @electron/fuses step exists anywhere (SEC-05 OPEN): runAsNode/nodeOptions/inspect ship enabled by default');
});

check('a minimal-file distribution policy is documented and enforced', () => {
  const policyFiles = ['docs/release/PACKAGING_POLICY.md', 'docs/release/DISTRIBUTION_POLICY.md'];
  const exists = policyFiles.some((f) => fs.existsSync(path.join(repo, f)));
  const sec = fs.readFileSync(path.join(repo, 'docs', 'release', 'SECURITY_REPORT.md'), 'utf8');
  /* TEST CORRECTION (WS-F93, PP-100 — PP-35 class): the old check used
     /SEC-08[^]*?OPEN/i on the whole report. That regex is unpassable
     by construction: the first "SEC-08" is inside SEC-05's row
     ("see SEC-08"), and the next case-insensitive "open" after it is
     "window.open" in the SEC-03 checklist row — so sec08Open was
     always true no matter what SEC-08's own status was. Closing
     SEC-08 alone could never pass it. Corrected: read the SEC-08
     row's own Status cell (the findings table now has one) and
     require it to be CLOSED. */
  const sec08Row = sec.split('\n').find((l) => /^\|\s*SEC-08\s*\|/.test(l));
  const sec08Closed = !!sec08Row && /\|\s*CLOSED\b/i.test(sec08Row);
  assert.ok(exists && sec08Closed,
    'no distribution-policy doc exists (' + policyFiles.join(', ') + '); SEC-08 is ' +
    (sec08Closed ? 'CLOSED in SECURITY_REPORT.md' : 'not marked CLOSED in its findings-table row'));
});

check('CONTROL: pack:win32 exists and stamps product metadata', () => {
  assert.ok(pack.includes('electron-packager'), 'pack:win32 does not run electron-packager');
  assert.ok(pack.includes('ProductName'), 'pack:win32 does not stamp ProductName');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
