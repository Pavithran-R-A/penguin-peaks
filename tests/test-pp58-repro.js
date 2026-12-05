'use strict';
/* WS-PPREPRO — PP-58 (brief PP-54): regenerate build provenance from
 * the exact clean release commit.
 * REPRO ONLY. Standalone, NOT wired into tests/run-all.js.
 * Run: node tests/test-pp58-repro.js   (expect FAILs on d310b59)
 *
 * Evidence: build-info.json on disk at base d310b59 reads
 *   gitSha c13324a5806e3108921c80db43119b9e1303d8e0, gitBranch ws-w4,
 *   gitClean false, builtAt 2026-12-04T20:14:16.812Z
 * — c13324a is an ANCESTOR of d310b59 (dozens of commits behind: the
 * W4/W5 landings, the M4QUAL/M3REVAL integration and the W5 prover
 * regeneration all came after it), and ws-w4 is not the current
 * branch. The committed file is therefore a STALE snapshot, not
 * provenance for this tree. The generator exists and is correct —
 * scripts/build-info.js records rev-parse HEAD + branch + clean +
 * timestamp — but it only runs via `npm run build:info` / pack:win32
 * (:package.json) or as a SIDE EFFECT of tests/test-m2g-save.js (:53-61,
 * which regenerates it on every suite run, dirtying the tree — the
 * DEFECT_REGISTER PP-34 caveat calls this "by design"). Nothing
 * regenerates it at commit time, so the tracked file lags HEAD after
 * every commit by construction. A packaged build made from this tree
 * without a fresh build:info run would ship c13324a provenance.
 * Fix acceptance: provenance is regenerated from the exact clean
 * release commit at packaging time (and the committed snapshot is
 * either regenerated on release commits or documented as
 * intentionally stale / removed from the tracked tree).
 */
const assert = require('node:assert/strict');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
const REPO = path.join(__dirname, '..');
function git(cmd) { return execSync('git ' + cmd, { cwd: REPO, encoding: 'utf8' }).trim(); }

console.log('PP-58 (brief PP-54) repro — build provenance staleness');

const head = git('rev-parse HEAD');
const branch = git('rev-parse --abbrev-ref HEAD');
// The COMMITTED file (git show), not the worktree copy: the m2g test
// regenerates the worktree file on every suite run, which would mask
// the staleness of what is actually tracked.
const committed = JSON.parse(git('show HEAD:build-info.json'));
console.log('  HEAD: ' + head + ' (' + branch + ')');
console.log('  committed build-info.json: ' + JSON.stringify(committed));

check('committed build-info.json gitSha matches the release commit HEAD', () => {
  assert.strictEqual(committed.gitSha, head,
    'committed gitSha is ' + committed.gitSha + ' but HEAD is ' + head);
});

check('committed build-info.json gitBranch matches the current branch', () => {
  assert.strictEqual(committed.gitBranch, branch,
    'committed gitBranch is ' + committed.gitBranch + ' but HEAD is on ' + branch);
});

check('committed build-info.json was generated from a clean tree', () => {
  assert.strictEqual(committed.gitClean, true,
    'committed gitClean is ' + committed.gitClean + ' (generated from a dirty tree)');
});

check('the committed SHA is not merely an old ancestor of HEAD', () => {
  const behind = git('rev-list --count ' + committed.gitSha + '..HEAD');
  assert.strictEqual(behind, '0',
    'committed gitSha is ' + behind + ' commit(s) behind HEAD');
});

console.log(failures ? ('PP-58 REPRODUCED: ' + failures + ' check(s) failing — committed provenance is stale') : 'PP-58 NOT REPRODUCED');
process.exitCode = failures ? 1 : 0;
