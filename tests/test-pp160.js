'use strict';
/* PP-160 (Medium) — PP-146 evidence integrity (REAUDIT-A F-02, WS-FIX9).
 *
 * REPRODUCTION (base 9904a5b): the committed
 * tests/evidence/m2-live-electron.json held exactly
 * {"errors": [], "checks": {"errorCount": 0, "assertionsPassed": 0,
 * "assertionsFailed": 0}, "assertions": []} — 0/0 assertions — while
 * the register claimed it was "regenerated on this tip" with 19/19.
 * Root cause: tests/live-electron-check.cjs derived its evidence
 * path from __dirname, not PP_LIVE_REPO, so test-pp146's sabotage
 * runs wrote their reports into the REAL repo's evidence directory,
 * and control 2's empty report (it fails in waitForGame before any
 * assertion runs) is what got committed. Every suite run
 * re-clobbered it the same way. The same path bug let sabotage runs
 * overwrite the m2-*.png screenshots (they share the EVIDENCE dir).
 *
 * FIX: the evidence path (and therefore the screenshots) is derived
 * from the repo under test — path.join(REPO, 'tests', 'evidence') —
 * so sabotage runs write into the copy; the good-run evidence was
 * regenerated on the FIX9 tip (19/19, errorCount 0) and committed.
 *
 * This test proves the routing directly: it runs the check against a
 * copy with no Electron binary (so the run fails fast, before any
 * assertion) and asserts the failed-run report lands in the COPY's
 * evidence dir while the real repo's evidence file is byte-identical
 * afterwards. It also asserts the committed good-run evidence file
 * actually shows the 19/19 run the register claims (not 0/0).
 * Run: node tests/test-pp160.js (slow: one ~30 s failed launch probe)
 */
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

const repo = path.join(__dirname, '..');
const CHECK = path.join(__dirname, 'live-electron-check.cjs');
const EVIDENCE_FILE = path.join(__dirname, 'evidence', 'm2-live-electron.json');

console.log('PP-160 — live-check evidence is written under the repo under test (PP_LIVE_REPO)');

check('the check derives its evidence path from the repo under test, not __dirname', () => {
  const src = fs.readFileSync(CHECK, 'utf8');
  assert.ok(/const EVIDENCE = path\.join\(REPO, 'tests', 'evidence'\)/.test(src),
    'live-electron-check.cjs does not derive EVIDENCE from REPO (PP_LIVE_REPO)');
  assert.ok(!/const EVIDENCE = path\.join\(__dirname, 'evidence'\)/.test(src),
    'live-electron-check.cjs still derives EVIDENCE from __dirname');
  assert.ok(/EVIDENCE, name/.test(src) || /path\.join\(EVIDENCE/.test(src),
    'screenshots do not go through the same EVIDENCE dir (m2-*.png still at risk)');
});

check('a run against a copy writes its report into the copy and leaves the real evidence untouched', () => {
  const realBefore = fs.readFileSync(EVIDENCE_FILE);
  const realHash = crypto.createHash('sha256').update(realBefore).digest('hex');
  const copyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp160-copy-'));
  try {
    const r = spawnSync('node', [CHECK], {
      cwd: copyDir,
      env: Object.assign({}, process.env, { PP_LIVE_REPO: copyDir }),
      encoding: 'utf8', timeout: 180000, maxBuffer: 64 * 1024 * 1024,
    });
    assert.notEqual(r.status, 0, 'the check unexpectedly PASSED against a copy with no Electron binary');
    assert.ok(/page target never appeared|window\.__game never appeared/.test((r.stdout || '') + (r.stderr || '')),
      'the copy run failed, but not at launch (unexpected output): ' + ((r.stdout || '') + (r.stderr || '')).slice(-1000));
    const copyReport = path.join(copyDir, 'tests', 'evidence', 'm2-live-electron.json');
    assert.ok(fs.existsSync(copyReport), 'no report was written into the copy\'s evidence dir — the routing fix did not take effect');
    const copyJson = JSON.parse(fs.readFileSync(copyReport, 'utf8'));
    assert.equal(copyJson.checks.assertionsPassed, 0, 'the failed copy run unexpectedly shows passed assertions');
    const realAfter = fs.readFileSync(EVIDENCE_FILE);
    assert.equal(crypto.createHash('sha256').update(realAfter).digest('hex'), realHash,
      'the real repo\'s evidence file changed during the copy run — the check still writes into the real repo');
  } finally {
    try { fs.rmSync(copyDir, { recursive: true, force: true }); } catch (e) { /* best effort */ }
  }
});

check('the committed good-run evidence file shows the 19/19 run (not the empty 0/0 sabotage report)', () => {
  assert.ok(fs.existsSync(EVIDENCE_FILE), 'tests/evidence/m2-live-electron.json is missing');
  const json = JSON.parse(fs.readFileSync(EVIDENCE_FILE, 'utf8'));
  assert.equal(json.checks.assertionsPassed, 19, 'committed evidence shows ' + json.checks.assertionsPassed + '/19 assertions passed (expected the good-run 19/19)');
  assert.equal(json.checks.assertionsFailed, 0, 'committed evidence shows failed assertions');
  assert.equal(json.checks.errorCount, 0, 'committed evidence shows console errors');
  assert.equal(json.assertions.length, 19, 'committed evidence holds ' + json.assertions.length + ' assertions (expected 19)');
  assert.ok(json.assertions.every((a) => a.pass === true), 'committed evidence contains a failed assertion');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-160 CHECKS PASSED');
