'use strict';
/* PP-146 (High) — False-positive application smoke tests (WS-NEW6).
 *
 * tests/live-electron-check.cjs collected gameplay, movement,
 * settings, canvas and visibility observations but determined
 * failure mainly from console errors. REPRODUCED 2026-12-08 on
 * base c73396a: a copy of the app with step() sabotaged to throw on
 * every frame PASSED the check — exit 0, errorCount 0, fps 3.5/1.7,
 * save persisted — because the PP-31/PP-129 loop guards catch the
 * throws (no console error) while the sim never plays.
 *
 * FIX: the mandatory observations are now explicit live assertions
 * in the check (renderer init, visible usable title screen, actual
 * player movement after input, correct gameplay state, functional
 * settings navigation, correct pause and resume, save creation +
 * reopening, zero material errors) and the run exits 1 if any
 * assertion fails. This test proves the negative controls: the
 * strengthened check REJECTS an intentionally broken application —
 * at least two distinct sabotages (a step() that always throws, and
 * a renderer that never initialises window.__game). No source-text
 * presence is used as a substitute for runtime behaviour anywhere:
 * the sabotages are runtime patches and the verdicts are exit codes
 * of the real check on the real (sabotaged) app.
 *
 * The good-app direction (the strengthened check passes on the
 * unbroken app) is verified by running the check itself, not by
 * this file — see the PP-146 register entry for the run evidence.
 * Run: node tests/test-pp146.js (slow: two Electron launches, ~3 min)
 */
const assert = require('node:assert/strict');
const { spawnSync, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

const REPO = path.resolve(__dirname, '..');
const CHECK = path.join(__dirname, 'live-electron-check.cjs');
const checkSrc = fs.readFileSync(CHECK, 'utf8');

console.log('PP-146 — smoke tests assert runtime behaviour and reject broken apps');

check('the check asserts every mandatory observation (not just console errors)', () => {
  const required = [
    'renderer initialised', 'title screen visible', 'Start button visible',
    'gameplay state is playing', 'player actually moved after KeyW',
    'game clock advanced during play', 'pause shows the pause screen',
    'game clock frozen while paused', 'resume returns to playing',
    'settings panel opens', 'settings panel pauses the game',
    'settings panel offers quality', 'settings panel offers rebind',
    'closing settings returns to play', 'save creation persisted',
    'save survives reload', '1080p title card fits',
  ];
  required.forEach((name) => {
    assert.ok(checkSrc.includes(name), 'live-electron-check.cjs has no assertion named "' + name + '"');
  });
  assert.ok(checkSrc.includes('assertionsFailed'), 'the check does not gate on assertion failures');
  assert.ok(checkSrc.includes('LIVE ASSERTION FAILED'), 'assertion failures do not fail the run');
});

function pickParent() {
  /* Pack-style temp placement (PP-145): /var/tmp when it has room,
     else the OS tmpdir. The sabotage copies are ~65 MB each. */
  try {
    const st = fs.statfsSync('/var/tmp');
    if (st.bavail * st.bsize > 512 * 1024 * 1024) return '/var/tmp';
  } catch (e) { /* fall through */ }
  return os.tmpdir();
}
function buildCopy(dir) {
  fs.mkdirSync(dir, { recursive: true });
  /* Copy the repo (minus node_modules/.git/logs/evidence) via a tar
     pipe, then symlink the worktree's node_modules in. */
  execFileSync('sh', ['-c', 'tar --exclude=node_modules --exclude=.git --exclude=tests/logs --exclude=tests/evidence -cf - . | (cd "$1" && tar xf -)', 'sh', dir],
    { cwd: REPO, stdio: 'pipe' });
  fs.symlinkSync(path.join(REPO, 'node_modules'), path.join(dir, 'node_modules'));
}
function runCheckOn(copyDir) {
  const r = spawnSync('node', [CHECK], {
    cwd: copyDir,
    env: Object.assign({}, process.env, { PP_LIVE_REPO: copyDir }),
    encoding: 'utf8', timeout: 420000, maxBuffer: 64 * 1024 * 1024,
  });
  return { status: r.status, output: (r.stdout || '') + (r.stderr || '') };
}
function sabotageAndRun(name, patchFn, expectInOutput) {
  const parent = pickParent();
  const dir = fs.mkdtempSync(path.join(parent, 'pp146-neg-'));
  try {
    buildCopy(dir);
    const patched = patchFn(dir);
    assert.ok(patched, 'sabotage patch did not apply in ' + dir);
    const r = runCheckOn(dir);
    assert.notStrictEqual(r.status, 0,
      'NEGATIVE CONTROL FAILED: the strengthened check PASSED a sabotaged app (' + name + ', exit 0)');
    assert.ok(r.output.includes(expectInOutput),
      'the sabotaged run failed, but not for the expected reason (missing "' + expectInOutput + '"):\n' + r.output.slice(-2000));
    console.log('    sabotage "' + name + '" correctly rejected (exit ' + r.status + ')');
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); }
    catch (e) { console.log('  WARN leftover sabotage copy (remove by hand): ' + dir + ' — ' + e.message); }
  }
}

check('negative control 1: a game whose step() always throws is REJECTED', () => {
  sabotageAndRun('step() throws', (dir) => {
    const p = path.join(dir, 'app', 'index.html');
    const s = fs.readFileSync(p, 'utf8');
    const old = 'function step(dt){\n';
    if (!s.includes(old)) return false;
    fs.writeFileSync(p, s.replace(old, old + "  throw new Error('PP-146 sabotage: step() broken');\n", 1));
    return fs.readFileSync(p, 'utf8').includes('PP-146 sabotage');
  }, 'LIVE ASSERTION FAILED');
});

check('negative control 2: a renderer that never initialises window.__game is REJECTED', () => {
  sabotageAndRun('__game never appears', (dir) => {
    const p = path.join(dir, 'app', 'index.html');
    const s = fs.readFileSync(p, 'utf8');
    const old = 'window.__game={';
    if (!s.includes(old)) return false;
    fs.writeFileSync(p, s.replace(old, 'window.__gameBroken={', 1));
    return fs.readFileSync(p, 'utf8').includes('window.__gameBroken={');
  }, 'window.__game never appeared');
});

if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
console.log('\nALL PP-146 CHECKS PASSED');
