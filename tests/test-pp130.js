'use strict';
/* PP-130 (WS-SEC2, High) — Failed security CI: extract-zip 2.0.1 carries
 * two High advisories (GHSA-7pqw-9j4j-h8q3 / CVE-2026-19693 and
 * GHSA-jmr9-qjv8-65gv / CVE-2026-56876, both CVSS 8.1) with NO patched
 * version published (npm latest still 2.0.1 as of 2026-12-07; OSV
 * affected ranges end at last_affected 2.0.1, first_patched_version
 * null). CI run 47818765855 failed on `npm audit --audit-level=high`.
 *
 * Remediation (not a suppression): migrate the deprecated
 * electron-packager 17.1.2 to the maintained @electron/packager
 * 20.3.1, which extracts with @electron-internal/extract-zip 1.0.10
 * (no OSV advisories for 1.0.10/1.0.11) instead of extract-zip 2.0.1.
 * Verified in a scratch install AND in the regenerated lockfile:
 * no `node_modules/extract-zip` entry, `npm ls extract-zip` empty,
 * full OSV querybatch sweep of the new 66-package lockfile returns
 * exactly one applying advisory — glob 7.2.3 GHSA-c6wh-w8c3-cv3g,
 * Medium, below the --audit-level=high bar (fixable only in glob 14;
 * @electron/asar 3.4.1 requires glob 7.x).
 *
 * This test asserts the remediation structurally, so a future
 * dependency change cannot silently reintroduce the vulnerable
 * package. It does NOT claim green CI — only a real runner execution
 * of `npm audit` proves that (billing block pending).
 *
 * Run: node tests/test-pp130.js — EXPECTED: PASS on fixed source.
 * Wired into tests/run-all.js (WS-SEC2).
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-130 — failed security CI: extract-zip 2.0.1 High advisories must be gone from the tree');

const repo = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(repo, 'package-lock.json'), 'utf8'));
const lockText = fs.readFileSync(path.join(repo, 'package-lock.json'), 'utf8');
const pack = (pkg.scripts && pkg.scripts['pack:win32']) || '';

check('deprecated electron-packager 17.x is gone from package.json', () => {
  const dev = pkg.devDependencies || {};
  assert.ok(!('electron-packager' in dev), 'package.json still depends on deprecated electron-packager');
  assert.ok(!('electron-packager' in (pkg.dependencies || {})), 'package.json still depends on deprecated electron-packager');
});

check('maintained @electron/packager 20.x is the packaging dependency', () => {
  const v = (pkg.devDependencies || {})['@electron/packager'];
  assert.ok(v, 'package.json has no @electron/packager devDependency');
  assert.ok(/^20\./.test(v.replace(/^[^\d]*/, '')), '@electron/packager is not a 20.x range: ' + v);
  const locked = (lock.packages || {})['node_modules/@electron/packager'];
  assert.ok(locked && /^20\./.test(locked.version), 'lockfile does not pin @electron/packager 20.x: ' + JSON.stringify(locked && locked.version));
});

check('no extract-zip package anywhere in the lockfile tree', () => {
  const pkgs = lock.packages || {};
  const hits = Object.keys(pkgs).filter((k) => k.split('node_modules/').pop() === 'extract-zip');
  assert.deepEqual(hits, [], 'lockfile still contains extract-zip at: ' + hits.join(', '));
  assert.ok(!/extract-zip-2\.0\.1\.tgz/.test(lockText), 'lockfile still resolves extract-zip 2.0.1');
});

check('the replacement extractor has no known advisories pinned in the tree', () => {
  const entry = (lock.packages || {})['node_modules/@electron-internal/extract-zip'];
  assert.ok(entry, 'lockfile has no @electron-internal/extract-zip entry');
  assert.ok(/^1\.0\./.test(entry.version), 'unexpected @electron-internal/extract-zip version: ' + entry.version);
});

check('pack:win32 uses the @electron/packager 20 metadata flags (no --version-string)', () => {
  assert.ok(pack.includes('electron-packager'), 'pack:win32 does not invoke the electron-packager binary (bin name unchanged in v20)');
  assert.ok(!/--version-string/.test(pack), 'pack:win32 still uses removed --version-string.* flags (v20 uses --win32metadata.*)');
  assert.ok(/--win32metadata\.ProductName=/.test(pack), 'pack:win32 does not stamp ProductName via --win32metadata');
  assert.ok(/--win32metadata\.FileDescription=/.test(pack), 'pack:win32 does not stamp FileDescription via --win32metadata');
  assert.ok(/--win32metadata\.CompanyName=/.test(pack), 'pack:win32 does not stamp CompanyName via --win32metadata');
  assert.ok(/--app-copyright=/.test(pack), 'pack:win32 does not stamp LegalCopyright via --app-copyright');
});

check('@electron/asar stays a direct CJS-compatible 3.x dep (scripts/tests require() it)', () => {
  const v = (pkg.devDependencies || {})['@electron/asar'];
  assert.ok(v && /^3\./.test(v.replace(/^[^\d]*/, '')), '@electron/asar direct dep is not 3.x: ' + v +
    ' (v4 is ESM-only and would break require() in scripts/verify-package.cjs + tests/test-pp122.js)');
  const locked = (lock.packages || {})['node_modules/@electron/asar'];
  assert.ok(locked && /^3\./.test(locked.version), 'lockfile top-level @electron/asar is not 3.x: ' + JSON.stringify(locked && locked.version));
});

check('SECURITY_REPORT.md documents the PP-130 migration and the residual glob Medium', () => {
  const sec = fs.readFileSync(path.join(repo, 'docs', 'release', 'SECURITY_REPORT.md'), 'utf8');
  assert.ok(/PP-130/.test(sec), 'SECURITY_REPORT.md has no PP-130 section');
  assert.ok(/@electron\/packager`?\s*20\.3\.1/.test(sec), 'SECURITY_REPORT.md does not record the @electron/packager 20.3.1 migration');
  assert.ok(/GHSA-c6wh-w8c3-cv3g/.test(sec), 'SECURITY_REPORT.md does not record the residual glob Medium advisory');
});

check('DEFECT_REGISTER.md files PP-130 with the migration as its resolution', () => {
  const reg = fs.readFileSync(path.join(repo, 'docs', 'release', 'DEFECT_REGISTER.md'), 'utf8');
  assert.ok(/### PP-130/.test(reg), 'DEFECT_REGISTER.md has no PP-130 entry');
  assert.ok(/GHSA-7pqw-9j4j-h8q3/.test(reg) && /GHSA-jmr9-qjv8-65gv/.test(reg),
    'DEFECT_REGISTER.md PP-130 entry does not name both extract-zip advisories');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
