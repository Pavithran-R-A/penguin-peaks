'use strict';
/* WS-PPREPRO — PP-59 (brief PP-55): reconcile outdated release
 * documentation with the recovered migration + successful CI.
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp59-repro.js   (expect FAILs on d310b59)
 *
 * Evidence (base d310b59, suite 66/66, 5 worlds / 9 levels / 75 fish):
 *  - docs/release/RELEASE_VERIFICATION.md header still says
 *    "Base commit: 07b7662" and its suite row expects "57/57 test
 *    files passed" (verified at 01811af) — two integrations and the
 *    W5 landing later, the suite is 66/66.
 *  - docs/release/RELEASE_CHECKLIST.md:27 still cites "57/57 green
 *    at 01811af"; :44 still says "24 fish, 3 worlds".
 *  - package.json description still says "reaches the flag across
 *    three levels of floating islands" / "collects 20 fish".
 *  - docs/release/M4_QUALIFICATION.md §2 still says the manifest
 *    "orders 6 levels" (it orders 9 now) and §5 counts "47 platforms
 *    / 49 fish / 8 checkpoints" (now 78/75/14).
 *  - The brief's premise "Latest GitHub CI is green" is itself
 *    WRONG and no doc may repeat it: no Actions run has ever
 *    executed (billing block — DEFECT_REGISTER PP-38, M3_REVALIDATION
 *    §PP-38, .github/workflows/ci.yml header). The docs are honest
 *    about this (RELEASE_VERIFICATION PP-38 row notes BLOCKED), so
 *    the premise error is the BRIEF's, not the docs' — recorded here
 *    so a fix does not "reconcile" the docs toward a false claim.
 *    (Checked: no doc in docs/release/ claims CI green / a green
 *    Actions run; the control below asserts that stays true.)
 * WS-M3REVAL's currency pass (M3_REVALIDATION.md) fixed PP-37/38/39
 * staleness at 01811af; the items above went stale AFTER it, at the
 * M4QUAL integration + W5 landing. Fix acceptance: verification +
 * checklist + package description + M4_QUALIFICATION counts re-based
 * to d310b59 / 66-66 / 9 levels / 75 fish, with the CI BLOCKED status
 * stated (never "green").
 *
 * RE-BASE (REVAL2, WS-FIX6): the tree has moved on — base 16adaea,
 * suite 116/116 (123 after the PP-132..138 wave), 8 worlds / 24
 * levels / 207 fish / 234 platforms / 40 checkpoints. The check
 * NAMES below are re-based to the current tree; the assertions
 * themselves (absence of the stale strings, and the CI-honesty
 * control) are unchanged. NOTE: the control's "no Actions run has
 * ever executed" wording is itself now stale in a different way —
 * Actions run 47818765855 HAS executed (CI fails on the security
 * audit, PP-130, not billing) — that staleness belongs to the
 * PP-137 catalog (items A1-A11), not to this test: this test pins
 * only that no doc claims CI is green. Do not "fix" the control
 * here; PP-137 owns the Actions/billing rewrite.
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
const REPO = path.join(__dirname, '..');
const HEAD = execSync('git rev-parse HEAD', { cwd: REPO, encoding: 'utf8' }).trim();
function read(p) { return fs.readFileSync(path.join(REPO, p), 'utf8'); }

console.log('PP-59 (brief PP-55) repro — outdated release documentation (HEAD ' + HEAD.slice(0, 7) + ')');

check('RELEASE_VERIFICATION.md is based on the current commit, not 07b7662', () => {
  const doc = read('docs/release/RELEASE_VERIFICATION.md');
  assert.ok(doc.indexOf('Base commit:** `07b7662`') < 0 && doc.indexOf('Base commit: `07b7662`') < 0,
    'RELEASE_VERIFICATION.md header still says Base commit 07b7662 (HEAD is ' + HEAD.slice(0, 7) + ')');
  assert.ok(doc.indexOf('57/57') < 0,
    'RELEASE_VERIFICATION.md still expects 57/57 (suite is 116/116 at 16adaea, 123 after the PP-132..138 wave)');
});

check('RELEASE_CHECKLIST.md cites the current suite count and world/fish totals', () => {
  const doc = read('docs/release/RELEASE_CHECKLIST.md');
  assert.ok(doc.indexOf('57/57') < 0, 'RELEASE_CHECKLIST.md still cites 57/57');
  assert.ok(doc.indexOf('24 fish, 3 worlds') < 0, 'RELEASE_CHECKLIST.md still says "24 fish, 3 worlds" (now 207 fish, 8 worlds)');
});

check('package.json description matches the shipped game (8 worlds, 24 levels)', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.description.indexOf('three levels') < 0,
    'package.json description still says "three levels": "' + pkg.description + '"');
});

check('M4_QUALIFICATION.md counts match the current tree (24 levels, 234 platforms, 207 fish)', () => {
  const doc = read('docs/release/M4_QUALIFICATION.md');
  assert.ok(doc.indexOf('orders 6 levels') < 0, 'M4_QUALIFICATION.md still says the manifest "orders 6 levels"');
  assert.ok(doc.indexOf('47 platforms / 49 fish') < 0, 'M4_QUALIFICATION.md still says "47 platforms / 49 fish"');
});

check('CONTROL (brief premise): the docs honestly state NO Actions run ever executed — the brief\'s "CI is green" must NOT be introduced', () => {
  // The phrases "CI green on the release commit" / "require it green"
  // in DEFECT_REGISTER.md:184-185 and M3_REVALIDATION.md:195 are gate
  // NAMES and aspirational wording ("the gate ... cannot pass until
  // the allowance returns"), not claims that CI is green. The control
  // asserts the honest statement survives and no present-tense
  // "CI is green" claim exists anywhere in docs/release/.
  const reg = read('docs/release/DEFECT_REGISTER.md');
  const m3r = read('docs/release/M3_REVALIDATION.md');
  assert.ok(/No Actions run has ever executed/i.test(reg) || /No Actions run has executed/i.test(reg),
    'DEFECT_REGISTER.md no longer states that no Actions run has executed');
  assert.ok(/No Actions run has ever executed/i.test(m3r),
    'M3_REVALIDATION.md no longer states that no Actions run has executed');
  const docs = fs.readdirSync(path.join(REPO, 'docs', 'release')).filter((f) => f.endsWith('.md'));
  // A line that QUOTES the brief's premise only to refute it ("is false",
  // "premise is wrong", "no doc may repeat it") is not a claim that CI is
  // green. PP47_61_REPRODUCTION.md quotes the premise 3x in order to refute
  // it — those lines must not count as offenders (coordinator fix 2026-12-05).
  const claimRe = /\bCI is green\b|\bCI has passed\b|\bActions run (passed|succeeded)\b/i;
  const refuteRe = /false|wrong|premise|must not|no doc may|refut|no present-tense/i;
  const offenders = docs.filter((f) => read('docs/release/' + f).split('\n')
    .some((line) => claimRe.test(line) && !refuteRe.test(line)));
  assert.deepStrictEqual(offenders, [],
    'docs claiming CI is/has passed green (false — no Actions run ever executed): ' + JSON.stringify(offenders));
});

console.log(failures ? ('PP-59 REPRODUCED: ' + failures + ' check(s) failing — docs stale vs 16adaea') : 'PP-59 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
