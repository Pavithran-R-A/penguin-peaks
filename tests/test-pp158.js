'use strict';
/* PP-158 (Low bundle, REAUDIT-B F-04..F-07, WS-FIX9) — behavioural
 * half: the version is rendered in Settings, and the good-app live
 * check is wired into the suite.
 *
 * (a) F-04 "hand-built" store copy and (c) F-06 SHA tip labels are
 * doc greps and live in tests/test-pp154.js (release-record
 * integrity) with the other doc checks; this file covers the two
 * behavioural items:
 *
 * (b) F-05: the support draft claimed the version is "shown in
 * Settings" but no version string was rendered anywhere in the game
 * UI (grep "1.1.0" in app/index.html found only a save-schema
 * comment and the newer-save error string). FIX: GAME_VERSION
 * (== package.json / build-info.json version, pinned here) is
 * rendered as a "Penguin Peaks version X" line in Settings
 * (renderSettingsPanel). The renderer is sandboxed (no Node fs, no
 * fetch of build-info.json from inside the asar), so the version is
 * a constant pinned equal to the stamped version by this test.
 *
 * (d) F-07: the good-app live check (tests/live-electron-check.cjs)
 * was not wired into run-all.js — a NaN-geometry regression (PP-64:
 * 105 console errors on boot) would have passed the full suite.
 * FIX: this file runs the live check on the good app (bounded:
 * 720 s; skipped gracefully with a clear note when the Electron
 * launch is unavailable — missing binary or missing xvfb-run — but
 * a real assertion failure exits 1 and FAILS this test). A launch
 * timeout with no verdict FAILS (PP-164, REAUDIT-C F-01): the binary
 * and xvfb-run checks above it have already passed at that point,
 * so Electron is present and a timeout means "too slow to judge",
 * not "capability absent" — an unjudged live check must not count
 * as passed. The check asserts 19 live observations including zero
 * material console errors, which is the PP-64 signal.
 * Run: node tests/test-pp158.js (slow: one live Electron run, ~2-4 min)
 */
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

const repo = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));

console.log('PP-158 — version shown in Settings; good-app live check wired into the suite');

check('the version is rendered in Settings and matches package.json / build-info.json', () => {
  const gameSrc = fs.readFileSync(path.join(repo, 'app', 'index.html'), 'utf8');
  const m = gameSrc.match(/var GAME_VERSION='([^']+)'/);
  assert.ok(m, 'app/index.html defines no GAME_VERSION constant');
  assert.equal(m[1], pkg.version, 'GAME_VERSION (' + m[1] + ') does not match package.json version (' + pkg.version + ')');
  const buildInfo = JSON.parse(fs.readFileSync(path.join(repo, 'build-info.json'), 'utf8'));
  assert.equal(buildInfo.version, pkg.version, 'build-info.json version (' + buildInfo.version + ') does not match package.json version (' + pkg.version + ')');
  const h = loadGame();
  h.game.openPanel('settingsScreen');
  const body = h.document.getElementById('settingsBody');
  assert.ok(body, 'settings panel body is missing');
  assert.ok(body.innerHTML.includes('Penguin Peaks version ' + pkg.version),
    'Settings does not render the version (body tail: ' + body.innerHTML.slice(-300) + ')');
  /* The harness stub does not parse innerHTML into elements, so the
     #versionLine element itself cannot be read back here — the
     rendered-markup string above is the harness-level proof, and the
     live check (below) renders the real panel in the real app. */
  assert.ok(body.innerHTML.includes('<p id="versionLine"'),
    'Settings renders the version without the #versionLine element');
});

check('the good-app live check passes (bounded; skips gracefully when Electron cannot launch; a timeout FAILS)', () => {
  const electron = path.join(repo, 'node_modules', '.bin', 'electron');
  if (!fs.existsSync(electron)) {
    console.log('    SKIP: no Electron binary at ' + electron + ' — live check unavailable, no verdict (PP-158d skip)');
    return;
  }
  if (process.platform === 'linux') {
    const which = spawnSync('which', ['xvfb-run'], { encoding: 'utf8' });
    if (which.status !== 0) {
      console.log('    SKIP: xvfb-run is missing — no display for the live check, no verdict (PP-158d skip)');
      return;
    }
  }
  const r = spawnSync('node', [path.join(__dirname, 'live-electron-check.cjs')], {
    cwd: repo, encoding: 'utf8', timeout: 720000, maxBuffer: 64 * 1024 * 1024,
  });
  const out = (r.stdout || '') + (r.stderr || '');
  if (r.error && r.error.code === 'ETIMEDOUT') {
    /* PP-164 (REAUDIT-C F-01): a timeout is NOT a skip and NOT a
       pass. The binary check (:76) and the xvfb-run check (:81)
       above have already passed, so Electron is present — a timeout
       means the VM was too loaded to judge, and an unjudged live
       check must not count as passed. Fail with the timeout and the
       re-run instruction, as the old SKIP line did. */
    assert.fail('live check timed out after 720 s with no verdict — Electron is present (binary and xvfb-run found) but the VM was too loaded to judge; re-run standalone: node tests/live-electron-check.cjs (PP-164 — a timeout is NOT a pass of the game)');
  }
  assert.equal(r.status, 0, 'good-app live check FAILED (exit ' + r.status + ') — a real assertion failure, not a skip:\n' + out.slice(-3000));
  assert.match(out, /assertionsPassed": 19/, 'good-app live check exited 0 but did not report 19/19 assertions passed:\n' + out.slice(-2000));
  const evidence = JSON.parse(fs.readFileSync(path.join(__dirname, 'evidence', 'm2-live-electron.json'), 'utf8'));
  assert.equal(evidence.checks.assertionsPassed, 19, 'regenerated live evidence shows ' + evidence.checks.assertionsPassed + '/19 assertions passed');
  assert.equal(evidence.checks.errorCount, 0, 'regenerated live evidence shows console errors (PP-64 signal)');
  console.log('    good-app live check: exit 0, 19/19 assertions, errorCount 0');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-158 CHECKS PASSED');
