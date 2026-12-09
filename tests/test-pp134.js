'use strict';
/* PP-134 (WS-REPRO125; fix wave owns the fix) — Package verification depth.
 *
 * The old scripts/verify-package.cjs checked a packaged app for FILE
 * PRESENCE and SOURCE MARKERS only:
 *   - resources/app.asar exists; no loose resources/app/
 *   - the asar contains exactly the shipping files (allowlist)
 *   - app/index.html in the asar is > 50000 bytes and contains
 *     the strings 'Penguin Peaks' and 'window.__game'
 * It never launched anything. It could not tell a working game from
 * a broken one.
 *
 * REPRODUCTION (base ef33348): a fake pack whose app/index.html is
 * the real game with step() sabotaged to throw on entry (one line
 * changed; still ~700 KB, still contains both marker strings) and
 * whose build-info.json LIES about its identity (version 9.9.9,
 * gitSha deadbeef...) PASSED the old verifier. Separately, the
 * sabotaged game boots in the harness (loadGame succeeds, startGame
 * works) but G.time never advances over 2 s of frames — no movement,
 * no input effect, no save, no completion. NOTE (PP-129, WS-FIX5):
 * on the current tip the loop() exception path accounts the discarded
 * backlog into G.time and marks the run invalid, so the control now
 * asserts runInvalid + simHalted + a frozen clock rather than
 * G.time === 0 (see the control below).
 *
 * THE FIX (WS-FIX6): verify-package.cjs now also
 *   (a) READS build-info.json from the asar and compares version +
 *       gitSha against the candidate (package.json version + HEAD),
 *       and the asar package.json against the repo's;
 *   (b) asserts THIRD_PARTY_NOTICES.md carries the full Three.js
 *       MIT text (PP-136);
 *   (c) runs packaged launch acceptance by default
 *       (scripts/verify-package-launch.cjs): the packaged binary
 *       boots, the renderer initialises, real KeyW input moves the
 *       penguin and advances G.time, a real Space keypress jumps,
 *       persist() creates a v3 save that survives a reload, no
 *       critical errors occur, and the process exits cleanly.
 * A Linux probe is NOT Windows proof — the launch acceptance runs
 * on Windows CI for the Windows artifact, where it is the
 * authoritative Windows check.
 *
 * This test builds a REAL probe pack (same flags as pack:win32,
 * target platform = this machine's platform) and asserts:
 *   1. a sabotaged + lying fake pack FAILS the verifier;
 *   2. (control) the sabotaged game boots yet never plays — every
 *      step() throws, the run is marked invalid and the sim halts —
 *      proving the launch probe can detect exactly this failure;
 *   3. the verifier reads build identity from the asar;
 *   4. the real probe pack PASSES the full verifier (static +
 *      launch acceptance);
 *   5. the same real pack with step() sabotaged FAILS the full
 *      verifier at the launch step (static checks still pass —
 *      the identity is genuine — so only the launch probe can
 *      catch it).
 *
 * The pack is built under a temp dir chosen by pickPackParent()
 * (/var/tmp when it has >= 1 GB free — the home volume is
 * quota-blocked for real writes as of 2026-12-08, see the
 * pickPackParent note; home is the fallback) and removed
 * afterwards; build-info.json is regenerated for the pack and
 * restored to its prior content IMMEDIATELY after the pack step
 * (PP-163, WS-FIX9B — the finally restore below is only a backstop
 * for the abort path; the immediate restore is what keeps the
 * frozen snapshot intact for the rest of the suite, since pp154
 * runs after pp134 and reads the freeze stamp).
 * The launch evidence file (tests/evidence/verify-package-launch.json)
 * is restored to the good-pack run after the sabotaged run, so the
 * tree is left with the good-pack evidence only.
 * PP-145 (WS-FIX8): pack-dir copies and removals are retried on
 * transient EIO (AUDIT-B's suite run failed this test with an EIO
 * copying the sabotaged pack at line 193, and a failed run left a
 * 553 MB pp134-pack-* dir behind). Stale pp134-pack-* dirs older
 * than 2 h are removed at the start of a run; a cleanup that still
 * fails is logged with its path instead of failing checks that
 * passed. ENOSPC/EDQUOT is NOT retried — it is a disk quota/space
 * failure, not transient I/O: the full-suite run 2 on this tip hit
 * EDQUOT on the sabotage copy while the volume showed 47 GB free
 * (a quota spike from concurrent pack builds; a 600 MB write to
 * /home/hatch succeeded minutes later), so the helper fails fast
 * and reports the real error code. The sabotage copy itself was
 * removed 2026-12-08 (sabotage in place — the good pack is already
 * verified and nothing after that step needs the pristine pack),
 * halving the test's disk footprint from ~1.1 GB to ~553 MB.
 * Run: node tests/test-pp134.js (slow: builds a real pack, ~5 min)
 */
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pickFreePort } = require('../scripts/free-port.cjs');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-134 — package verification depth (presence + markers + identity + launch)');

const repo = path.join(__dirname, '..');
const asar = require('@electron/asar');
const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));

/* WS-FIX9 (PP-157): one random free CDP port per test-pp134
   process, picked once up front and passed through the verifier to
   the launch probe. Two concurrent pp134 runs therefore drive
   different DevTools endpoints instead of sharing fixed port 9345
   (the old default cross-drove both runners' packaged apps and
   failed both suites spuriously). The launcher itself also defaults
   to a random free port, so a direct verifier invocation is safe
   too; the explicit port here makes the pp134 path deterministic
   to audit. */
let cdpPort = null;
function runVerifier(dir) {
  try {
    const argv = [path.join(repo, 'scripts', 'verify-package.cjs'), dir];
    if (cdpPort) argv.push(String(cdpPort));
    const out = execFileSync('node', argv,
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { code: 0, out };
  } catch (e) {
    return { code: (e.status !== null && e.status !== undefined) ? e.status : 1, out: (e.stdout || '') + (e.stderr || '') };
  }
}

async function main() {
  cdpPort = await pickFreePort();
  console.log('  PP-157: CDP port for this run: ' + cdpPort + ' (random free port — concurrent pp134 runs no longer share one endpoint)');
  /* PP-145: EIO-tolerant filesystem ops (see the header note).
     A transient EIO on a ~350 MB pack copy/removal must not fail
     checks that passed; retry with backoff, then report honestly. */
  const asleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function fsRetry(label, fn, attempts = 5) {
    let lastErr = null;
    for (let i = 0; i < attempts; i++) {
      try { fn(); return { ok: true, err: null }; }
      catch (e) {
        lastErr = e;
        // PP-145 (suite run 2, 2026-12-08): a copy failed with EDQUOT
        // (disk quota exceeded) while the volume still showed 47 GB
        // free — a quota spike from concurrent pack builds, not a
        // transient I/O error. ENOSPC/EDQUOT never clears on retry:
        // fail fast with the real code instead of burning 5 retries
        // and misreporting it as "transient EIO".
        if (e && (e.code === 'ENOSPC' || e.code === 'EDQUOT')) {
          console.log('  WARN ' + label + ' failed immediately: ' + e.code + ' (' + e.message + ') — disk quota/space, not a transient I/O error; no retry');
          return { ok: false, err: e };
        }
        if (i < attempts - 1) await asleep(500 * (i + 1));
      }
    }
    console.log('  WARN ' + label + ' failed after ' + attempts + ' attempts: ' + (lastErr && lastErr.message));
    return { ok: false, err: lastErr };
  }
  let fakeTmp = null; // the small fake-pack dir (os.tmpdir) — removed in finally even when a check throws
  /* PP-145: where the ~553 MB probe pack is built. The home volume
     was the documented location (the /tmp tmpfs is only 512 MB) —
     but as of 2026-12-08 /home/hatch refuses real (incompressible)
     writes past ~100 MB with EDQUOT (disk quota exceeded) even
     though df reports 47 GB free: a btrfs qgroup quota sits at
     ~104 GB used, and the zstd compression makes zero-filled probe
     writes look free while real Electron bytes hit the ceiling
     (proven: python zipfile extraction of the 124 MB Electron zip
     failed at 218 MB with Errno 122; /dev/urandom dd failed at
     104 MB of 300 MB). /var/tmp (tmpfs, 2.0 GB) accepts real writes
     and fits one ~820 MB peak pack build, so it is preferred when
     it exists with >= 1 GB free; home is the fallback. statfs on
     home is NOT consulted — it reports the 47 GB that the quota
     does not honour. */
  function pickPackParent() {
    try {
      const st = fs.statfsSync('/var/tmp');
      if (st.bavail * st.bsize >= 1024 * 1024 * 1024) return '/var/tmp';
    } catch (e) { /* /var/tmp missing or unreadable — fall through */ }
    return os.homedir();
  }
  const packParent = pickPackParent();
  if (packParent !== os.homedir()) console.log('  PP-145: pack temp dir on /var/tmp (home volume is quota-blocked for real writes — see header note)');
  /* PP-145: a failed earlier run can leave a pp134-pack-* dir behind
     (AUDIT-B found a 553 MB one). Remove stale ones first — but only
     dirs older than 2 h, so a CONCURRENT pp134 run's live dir (minutes
     old) is never touched. Sweep both possible parents. */
  const staleCutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const parent of [...new Set([os.homedir(), packParent])]) {
    let names = [];
    try { names = fs.readdirSync(parent).filter((n) => n.startsWith('pp134-pack-')); } catch (e) { continue; }
    for (const name of names) {
      const p = path.join(parent, name);
      try {
        const st = fs.statSync(p);
        if (st.mtimeMs < staleCutoff) {
          console.log('  PP-145 cleanup: removing stale ' + name + ' left by an earlier run');
          await fsRetry('remove stale ' + name, () => fs.rmSync(p, { recursive: true, force: true }));
        } else {
          console.log('  PP-145 cleanup: keeping recent ' + name + ' (may belong to a concurrent run)');
        }
      } catch (e) { console.log('  WARN stale-dir check for ' + name + ': ' + e.message); }
    }
  }
  const tmpRoot = fs.mkdtempSync(path.join(packParent, 'pp134-pack-'));
  const evidencePath = path.join(repo, 'tests', 'evidence', 'verify-package-launch.json');
  const evidenceBefore = fs.existsSync(evidencePath) ? fs.readFileSync(evidencePath) : null;
  const buildInfoPath = path.join(repo, 'build-info.json');
  const buildInfoBefore = fs.readFileSync(buildInfoPath);
  const brokenName = '.pp134-broken.html';
  const brokenPath = path.join(__dirname, brokenName);
  try {
    // --- Fake pack: sabotaged game + lying build identity. ---
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pp134-'));
    fakeTmp = tmp;
    const fakeSrc = path.join(tmp, 'fake-src');
    const fakeDist = path.join(tmp, 'fake-dist');
    fs.mkdirSync(path.join(fakeSrc, 'app', 'assets'), { recursive: true });
    fs.mkdirSync(path.join(fakeDist, 'resources'), { recursive: true });
    const realGame = fs.readFileSync(path.join(repo, 'app', 'index.html'), 'utf8');
    const sabotaged = realGame.replace('function step(dt){',
      "function step(dt){ throw new Error('PP-134 repro: step() sabotaged — the packaged game cannot move');");
    assert.ok(sabotaged !== realGame, 'setup: step() sabotage did not apply');
    assert.ok(sabotaged.length > 50000 && sabotaged.includes('Penguin Peaks') && sabotaged.includes('window.__game'),
      'setup: sabotaged game lost the verifier markers (it must keep them for the repro to be valid)');
    fs.writeFileSync(path.join(fakeSrc, 'app', 'index.html'), sabotaged);
    fs.copyFileSync(path.join(repo, 'app', 'assets', 'three.min.js'), path.join(fakeSrc, 'app', 'assets', 'three.min.js'));
    fs.writeFileSync(path.join(fakeSrc, 'main.js'), '// PP-134 repro fake main\n');
    fs.writeFileSync(path.join(fakeSrc, 'package.json'), JSON.stringify({ name: 'penguin-peaks', version: '9.9.9' }));
    fs.writeFileSync(path.join(fakeSrc, 'build-info.json'), JSON.stringify({
      name: 'penguin-peaks', version: '9.9.9', gitSha: 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef', gitBranch: 'fake', gitClean: true, builtAt: '2099-01-01T00:00:00.000Z',
    }));
    fs.writeFileSync(path.join(fakeSrc, 'THIRD_PARTY_NOTICES.md'), fs.readFileSync(path.join(repo, 'THIRD_PARTY_NOTICES.md'), 'utf8'));
    await asar.createPackage(fakeSrc, path.join(fakeDist, 'resources', 'app.asar'));

    check('a pack whose game cannot step and whose build-info lies must fail package verification', () => {
      const r = runVerifier(fakeDist);
      console.log('  verifier output for the sabotaged pack:\n' + r.out.split('\n').map((l) => '    ' + l).join('\n'));
      assert.notEqual(r.code, 0, 'BUG: verify-package.cjs PASSED a pack whose game throws on every step() and whose build-info claims version 9.9.9 / gitSha deadbeef');
    });

    // --- The sabotaged game boots but never plays (control: the
    // launch probe must be able to detect exactly this failure). ---
    check('CONTROL: the sabotaged game boots yet never plays (movement/input/save all dead)', () => {
      fs.writeFileSync(brokenPath, sabotaged);
      const { loadGame } = require('./harness');
      const h = loadGame({ file: path.join('tests', brokenName) });
      const g = h.game, G = g.G;
      g.startGame();
      assert.equal(G.state, 'playing', 'setup: sabotaged game did not reach playing state (boot is intact — the failure is in stepping)');
      h.runSeconds(2, 60);
      // PP-129 (WS-FIX5, merged after this test was written): the
      // loop() exception path now accounts a failing frame's discarded
      // backlog into G.time AND marks the run invalid. G.time === 0 is
      // therefore no longer the signal that the sabotage took effect —
      // the signal is that the run is tainted (runInvalid), the sim
      // halted at 30 consecutive failures (simHalted), and the clock
      // froze far short of genuine play (~0.5 s accounted before the
      // halt, vs ~2 s of real play).
      assert.equal(G.runInvalid, true, 'setup: sabotaged game did not mark the run invalid — the sabotage did not take effect, so this control proves nothing');
      assert.equal(G.simHalted, true, 'setup: sabotaged game did not halt on consecutive step failures');
      assert.ok(G.time < 1, 'setup: sabotaged game advanced G.time through genuine play (' + G.time + ' s) — the sabotage did not take effect');
    });

    check('the verifier reads build identity (a lying build-info.json must be caught)', () => {
      const src = fs.readFileSync(path.join(repo, 'scripts', 'verify-package.cjs'), 'utf8');
      assert.ok(/extractFile\(asarPath,\s*['"]build-info\.json['"]\)|readFileSync\([^)]*build-info/.test(src),
        'verify-package.cjs never reads build-info.json contents — it checks the filename is present, not that the claimed version/gitSha matches the release candidate');
    });

    // --- Real probe pack: same flags as pack:win32, this platform. ---
    const platform = process.platform === 'win32' ? 'win32' : 'linux';
    const binaryName = platform === 'win32' ? 'PenguinPeaks.exe' : 'PenguinPeaks';
    const packOut = path.join(tmpRoot, 'out');
    const packDir = path.join(packOut, `PenguinPeaks-${platform}-x64`);
    console.log('  building real probe pack (' + platform + ') ...');
    execFileSync('node', [path.join(repo, 'scripts', 'build-info.js')], { encoding: 'utf8', cwd: repo });
    const packCmd = (pkg.scripts['pack:win32'] || '').split('&&')
      .map((s) => s.trim()).find((s) => s.includes('electron-packager'));
    assert.ok(packCmd, 'setup: pack:win32 has no electron-packager step to derive the probe flags from');
    const probeCmd = packCmd.replace('--platform=win32', '--platform=' + platform).replace('--out=dist', '--out=' + packOut);
    const packRun = spawnSync('bash', ['-c', probeCmd], {
      cwd: repo, encoding: 'utf8',
      /* The pack command names `electron-packager` bare (as `npm run`
         does); bash -c does not get npm's node_modules/.bin on PATH,
         so prepend it here. */
      env: { ...process.env, TMPDIR: tmpRoot, PATH: path.join(repo, 'node_modules', '.bin') + ':' + process.env.PATH },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    assert.ok(packRun.status === 0 && fs.existsSync(path.join(packDir, binaryName)),
      'setup: probe pack build failed (status ' + packRun.status + '): ' + (packRun.stdout || '') + (packRun.stderr || ''));
    execFileSync('node', [path.join(repo, 'scripts', 'flip-fuses.mjs'), path.join(packDir, binaryName)], { encoding: 'utf8' });
    console.log('  probe pack built: ' + packDir);
    /* PP-163 (WS-FIX9B): restore build-info.json IMMEDIATELY after
       the pack step — not only in the finally below, which is now
       just a backstop for the abort path. The pack regenerated the
       file (stamping HEAD); leaving it rewritten until the end of
       this test clobbered the frozen snapshot for the rest of the
       suite, and pp154 (which runs after pp134) then read the HEAD
       stamp instead of the committed freeze stamp and failed all
       five headline-doc checks (coordinator re-run on e8b130c:
       144/145, pp154 only). This restore is safe to do before
       verification: the asar already carries the regenerated file,
       and verify-package.cjs compares the asar's gitSha against
       HEAD (git rev-parse) — the repo's build-info.json is only its
       no-git fallback — so the verifier still sees the genuine
       HEAD-stamped identity. The sabotage/negative-control behaviour
       below is unchanged: it operates on the asar, never on the
       repo's build-info.json. */
    try { fs.writeFileSync(buildInfoPath, buildInfoBefore); } catch (e) { console.log('  WARN build-info.json immediate restore failed (tree left dirty — restore by hand): ' + e.message); }

    check('the real probe pack PASSES the full verifier (static + launch acceptance)', () => {
      const r = runVerifier(packDir);
      console.log('  verifier output for the good pack:\n' + r.out.split('\n').map((l) => '    ' + l).join('\n'));
      assert.equal(r.code, 0, 'the real probe pack FAILED full verification: ' + r.out);
      assert.match(r.out, /packaged launch acceptance passed/i, 'the verifier passed but did not run the launch acceptance step');
    });

    // --- Sabotage the REAL pack's asar (same binary, same build
    // info — static checks still pass; only the launch probe can
    // catch it). ---
    // PP-145 (WS-FIX8, 2026-12-08): sabotage IN PLACE — no 553 MB
    // duplicate copy. The copy was the twice-failed step: AUDIT-B's
    // suite run hit EIO on it, and the WS-FIX8 suite run 2 hit EDQUOT
    // (disk quota exceeded) on it while the volume showed 47 GB free
    // — a quota spike from concurrent pack builds. The good pack is
    // already fully verified above (step 4) and nothing after this
    // step needs the pristine pack, so the copy bought nothing and
    // cost a second 553 MB of quota headroom. The pack dir is removed
    // in the finally block either way.
    const sabDir = packDir;
    const sabSrc = path.join(tmpRoot, 'sab-src');
    await asar.extractAll(path.join(sabDir, 'resources', 'app.asar'), sabSrc);
    const sabGame = path.join(sabSrc, 'app', 'index.html');
    const sabText = fs.readFileSync(sabGame, 'utf8');
    const sabPatched = sabText.replace('function step(dt){',
      "function step(dt){ throw new Error('PP-134 test: step() sabotaged in the real pack');");
    assert.ok(sabPatched !== sabText, 'setup: step() sabotage did not apply to the real pack');
    fs.writeFileSync(sabGame, sabPatched);
    fs.rmSync(path.join(sabDir, 'resources', 'app.asar'));
    await asar.createPackage(sabSrc, path.join(sabDir, 'resources', 'app.asar'));

    check('the sabotaged real pack FAILS the full verifier at the launch step', () => {
      const r = runVerifier(sabDir);
      console.log('  verifier output for the sabotaged real pack:\n' + r.out.split('\n').map((l) => '    ' + l).join('\n'));
      assert.notEqual(r.code, 0, 'BUG: the full verifier PASSED a real pack whose game cannot step — the launch acceptance did not catch the frozen game');
      assert.match(r.out, /launch/i, 'the verifier rejected the pack but not at the launch step — the sabotage must be caught by launch acceptance, not by a static check');
    });
    // PP-145: EIO-tolerant removal; a leftover here is reported, not fatal.
    await fsRetry('remove fake-pack tmp dir', () => fs.rmSync(tmp, { recursive: true, force: true }));
  } finally {
    if (fs.existsSync(brokenPath)) fs.unlinkSync(brokenPath);
    // PP-145: the fake-pack tmp dir leaks on the failure path if it
    // is only removed at the end of the try block — remove it here.
    if (fakeTmp) await fsRetry('remove fake-pack tmp dir', () => fs.rmSync(fakeTmp, { recursive: true, force: true }));
    /* WS-NEW6 (follow-up): a failed restore must never be silent —
       a dirty tree (stale build-info / launch evidence) would
       otherwise pass the suite while mis-stamping the candidate.
       Log a WARN naming the file, so the dirty tree is visible. */
    try { fs.writeFileSync(buildInfoPath, buildInfoBefore); } catch (e) { console.log('  WARN build-info.json restore failed (tree left dirty — restore by hand): ' + e.message); }
    /* Leave the tree with the good-pack launch evidence only. */
    try {
      if (evidenceBefore !== null) fs.writeFileSync(evidencePath, evidenceBefore);
      else if (fs.existsSync(evidencePath)) fs.unlinkSync(evidencePath);
    } catch (e) { console.log('  WARN launch-evidence restore failed (tree left dirty — restore by hand): ' + e.message); }
    // PP-145: EIO-tolerant removal of the ~350 MB pack dir. If it
    // still fails after retries, log the leftover path and move on —
    // the checks already passed, and the next run's stale-dir sweep
    // (older than 2 h) will remove it. Never fail the test on cleanup.
    const removed = await fsRetry('remove pack tmp dir ' + tmpRoot, () => fs.rmSync(tmpRoot, { recursive: true, force: true }));
    if (!removed.ok) console.log('  WARN leftover pack dir (remove by hand if disk space matters): ' + tmpRoot);
  }
  console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
  process.exitCode = failures ? 1 : 0;
}

main().catch((e) => { console.log('  FAIL harness error: ' + (e && e.stack || e)); process.exitCode = 1; });
