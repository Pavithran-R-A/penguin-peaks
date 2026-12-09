'use strict';
/* PP-131 (WS-SEC2, Medium) — Skipped application smoke testing: CI run
 * 47818765855 failed on the `npm audit` step inside the single Linux
 * job, so the smoke step in the same job never executed and no
 * application diagnostics were collected — the run proved nothing
 * about the app itself.
 *
 * Fix: the audit, smoke, test and packaging jobs are SEPARATE jobs
 * with no `needs` between them, so each runs (and reports)
 * independently; a `release-gate` job needs all four with
 * `if: always()` and fails the aggregate when ANY required job
 * failed. The gate still fails when security fails — it just fails
 * AFTER the independent diagnostics exist. The live smoke script
 * also now asserts a real save operation (persist + reload, 720p).
 *
 * This test parses ci.yml structurally (lightweight line parser —
 * no YAML dependency in the repo) and asserts the separation, the
 * gate, that the audit step was NOT weakened, and that the smoke
 * script exercises save persistence.
 *
 * Run: node tests/test-pp131.js — EXPECTED: PASS on fixed source.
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

console.log('PP-131 — skipped smoke testing: audit failure must not skip application diagnostics');

const repo = path.join(__dirname, '..');
const ciPath = path.join(repo, '.github', 'workflows', 'ci.yml');
const ci = fs.readFileSync(ciPath, 'utf8');

/* Minimal job parser: top-level `jobs:` then `  <name>:` blocks. */
function parseJobs(text) {
  const jobs = {};
  let current = null;
  let inJobs = false;
  for (const line of text.split('\n')) {
    if (/^jobs:\s*$/.test(line)) { inJobs = true; continue; }
    if (!inJobs) continue;
    if (/^[^ #]/.test(line)) break; // next top-level key
    const m = /^  ([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (m) { current = m[1]; jobs[current] = []; continue; }
    if (current && !/^\s*#/.test(line)) jobs[current].push(line);
  }
  return jobs;
}
const jobs = parseJobs(ci);
const jobText = (name) => (jobs[name] || []).join('\n');

check('audit and smoke live in separate jobs', () => {
  assert.ok(jobs['security-audit'], 'ci.yml has no security-audit job');
  assert.ok(jobs.smoke, 'ci.yml has no smoke job');
  assert.ok(/npm audit --audit-level=high/.test(jobText('security-audit')),
    'security-audit job does not run npm audit --audit-level=high');
  assert.ok(/live-electron-check\.cjs/.test(jobText('smoke')),
    'smoke job does not run tests/live-electron-check.cjs');
  assert.ok(!/live-electron-check\.cjs/.test(jobText('security-audit')),
    'smoke script is still inside the audit job');
  assert.ok(!/npm audit/.test(jobText('smoke')),
    'audit step is still inside the smoke job');
});

check('smoke job has no needs on the audit job (it must run when audit fails)', () => {
  const smoke = jobText('smoke');
  const needs = /^\s*needs\s*:\s*(.*)$/m.exec(smoke);
  assert.ok(!needs || !/security-audit/.test(needs[1]),
    'smoke job needs security-audit — it would be skipped when the audit fails');
  assert.ok(!/security-audit/.test(smoke), 'smoke job references security-audit');
});

check('release-gate job needs all four jobs with if: always()', () => {
  assert.ok(jobs['release-gate'], 'ci.yml has no release-gate job');
  const gate = jobText('release-gate');
  const needs = /^\s*needs\s*:\s*\[(.*)\]/m.exec(gate);
  assert.ok(needs, 'release-gate job has no needs list');
  for (const j of ['test', 'security-audit', 'smoke', 'package-win']) {
    assert.ok(needs[1].split(',').map((s) => s.trim()).includes(j),
      'release-gate does not need job: ' + j);
  }
  assert.ok(/^\s*if:\s*always\(\)/m.test(gate), 'release-gate job lacks if: always()');
});

check('release-gate fails the aggregate when any required job failed', () => {
  const gate = jobText('release-gate');
  assert.ok(/needs\.test\.result/.test(gate) && /needs\.security-audit\.result/.test(gate) &&
    /needs\.smoke\.result/.test(gate) && /needs\.package-win\.result/.test(gate),
    'release-gate does not check every required job result');
  assert.ok(/!=\s*"success"/.test(gate) && /exit 1/.test(gate),
    'release-gate does not exit 1 when a required job result is not success');
});

check('audit gate was NOT weakened (still fails on high-or-worse)', () => {
  const audit = jobText('security-audit');
  assert.ok(/npm audit --audit-level=high/.test(audit), 'audit level changed from --audit-level=high');
  assert.ok(!/audit-level=(low|moderate|medium)/.test(audit), 'audit level was lowered');
  assert.ok(!/--audit-level=high\s*\|\|\s*true/.test(audit) && !/continue-on-error/.test(audit),
    'audit failure is being swallowed (|| true / continue-on-error)');
});

check('live-electron-check exercises a real save operation (persist + reload)', () => {
  const live = fs.readFileSync(path.join(repo, 'tests', 'live-electron-check.cjs'), 'utf8');
  assert.ok(/\.persist\(\)/.test(live), 'live-electron-check never calls persist()');
  assert.ok(/penguinPeaksSaveV1/.test(live), 'live-electron-check never touches the penguinPeaksSaveV1 save key');
  assert.ok(/Page\.reload/.test(live), 'live-electron-check never reloads to verify the save survives');
  assert.ok(/save720/.test(live) && /saveReload720/.test(live),
    'live-electron-check does not record save720/saveReload720 checks');
});

check('live-electron-check polls for window.__game after Start (no fixed-sleep flake under load)', () => {
  const live = fs.readFileSync(path.join(repo, 'tests', 'live-electron-check.cjs'), 'utf8');
  assert.ok(/waitForGame/.test(live) && /after Start/.test(live),
    'live-electron-check does not re-poll for window.__game after clicking Start — a slow script (re-)evaluation under load makes the gameplay eval throw __game undefined');
});

check('DEFECT_REGISTER.md files PP-131 with the job separation as its resolution', () => {
  const reg = fs.readFileSync(path.join(repo, 'docs', 'release', 'DEFECT_REGISTER.md'), 'utf8');
  assert.ok(/### PP-131/.test(reg), 'DEFECT_REGISTER.md has no PP-131 entry');
  assert.ok(/release-gate/.test(reg), 'DEFECT_REGISTER.md PP-131 entry does not mention the release-gate job');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
