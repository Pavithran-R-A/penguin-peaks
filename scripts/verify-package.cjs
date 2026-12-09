'use strict';
/* PP-100 — verify a packaged Penguin Peaks app against the minimal-file
 * distribution policy (docs/release/PACKAGING_POLICY.md).
 *
 * Usage: node scripts/verify-package.cjs [--static-only] <packaged-app-dir>
 *   e.g. node scripts/verify-package.cjs dist/PenguinPeaks-win32-x64
 *   e.g. node scripts/verify-package.cjs --static-only <fixture-dir>  (tests only)
 *
 * Checks the actual distribution contents (not the pack flags):
 *   1. resources/app.asar exists and no loose resources/app/ ships
 *      (the game source must not be plain editable files — SEC-08).
 *   2. The asar contains exactly the shipping set: main.js,
 *      package.json, build-info.json, app/index.html,
 *      app/assets/three.min.js, THIRD_PARTY_NOTICES.md — and NOTHING
 *      else. This is an ALLOWLIST, not a denylist (PP-122): a denylist
 *      missed the ~540 files electron-packager's prune keeps under
 *      node_modules/ (the production dependencies of the `electron`
 *      npm package, incl. source maps, .d.ts files and multi-platform
 *      native binaries), because prune keeps every production
 *      dependency of the root and `electron` is one. node_modules/
 *      ships nothing: main.js requires only the runtime-internal
 *      'electron' and builtin 'path', and the game loads only
 *      app/assets/three.min.js. A future file may ship only by being
 *      added to this list.
 *   3. app/index.html inside the asar is the real game (non-trivial size).
 *   4. PP-134 — build identity: build-info.json inside the asar is
 *      READ (not just listed) and its version + gitSha must match the
 *      candidate being verified (package.json version + current HEAD);
 *      package.json inside the asar must agree on name + version. A
 *      pack claiming version 9.9.9 / gitSha deadbeef fails here.
 *   5. PP-136 — license compliance: THIRD_PARTY_NOTICES.md inside the
 *      asar must reproduce the full Three.js MIT license text
 *      (copyright line + permission notice). A package.json SPDX
 *      field is not sufficient.
 *   6. PP-134 — packaged launch acceptance (default; skipped only
 *      with --static-only): the packaged binary is actually launched
 *      and must boot, initialise the renderer, move under real input,
 *      create + reload a save, and terminate cleanly with no critical
 *      errors (scripts/verify-package-launch.cjs). Presence + markers
 *      alone cannot tell a working game from a broken one — a pack
 *      whose step() throws on entry used to PASS this verifier.
 *      A Linux probe is NOT Windows proof; the launch acceptance
 *      runs on Windows CI for the Windows artifact, where it is the
 *      authoritative Windows check.
 *
 * --static-only exists for fixture-based tests of the allowlist
 * (tests/test-pp122.js builds synthetic asars with no binary) — it
 * is NOT a way to ship an unverified pack: CI and the probe pack
 * always run the full verifier. If any static check fails, the
 * launch step is skipped (the pack is already rejected) and the
 * verifier exits non-zero.
 *
 * Run by the CI packaging-verification step (after pack:win32) and by
 * the Linux probe pack. Exits non-zero on any violation, listing every
 * violation (not just the first). This is the enforcement half of the
 * policy; the pack flags are the mechanism, this script is the check.
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const asar = require('@electron/asar');

const args = process.argv.slice(2);
const staticOnly = args.includes('--static-only');
const appDirArg = args.find((a) => !a.startsWith('--'));
if (!appDirArg) {
  console.error('Usage: node scripts/verify-package.cjs [--static-only] <packaged-app-dir> [port]');
  process.exit(2);
}
/* WS-FIX9 (PP-157): the launch step's CDP port. The second
   non-flag argument (or PP_CDP_PORT) is forwarded to
   verify-package-launch.cjs; when neither is given the launcher
   picks a random free port per invocation (its default) — two
   concurrent verifiers never share a DevTools endpoint. */
const portArg = args.filter((a) => !a.startsWith('--'))[1];
const launchPort = portArg || process.env.PP_CDP_PORT || null;
const appDir = path.resolve(appDirArg);
const repo = path.resolve(__dirname, '..');
const failures = [];
function fail(msg) { failures.push(msg); console.log('  FAIL ' + msg); }
function ok(msg) { console.log('  PASS ' + msg); }

const asarPath = path.join(appDir, 'resources', 'app.asar');
const looseApp = path.join(appDir, 'resources', 'app');
console.log('Verifying packaged app: ' + appDir + (staticOnly ? ' (static only)' : ''));

if (!fs.existsSync(asarPath)) fail('resources/app.asar is missing (asar not enabled?)');
else ok('resources/app.asar exists');
if (fs.existsSync(looseApp)) fail('loose resources/app/ ships alongside the asar (game source is plain files)');
else ok('no loose resources/app/ (source ships only inside the asar)');

if (fs.existsSync(asarPath)) {
  let files;
  try {
    files = asar.listPackage(asarPath).map((f) => f.replace(/^\//, ''));
  } catch (e) {
    fail('could not list app.asar: ' + e.message);
    files = null;
  }
  if (files) {
    console.log('  asar entries: ' + files.length);
    const required = ['app/index.html', 'main.js', 'package.json', 'app/assets/three.min.js', 'build-info.json', 'THIRD_PARTY_NOTICES.md'];
    required.forEach((r) => {
      if (files.includes(r)) ok('ships: ' + r);
      else fail('missing from asar: ' + r);
    });
    /* PP-122 — ALLOWLIST: every FILE entry in the asar must be one of
       the 6 shipping files. Directory entries (app/, app/assets/ and
       an empty node_modules/ from older packs) are allowed; any other
       file — a node_modules/ subtree, a .map source map, a stray test/
       docs/ file — fails. The old denylist (tests/docs/scripts/src/
       assets/.github/dist + root md files) missed the node_modules/
       subtree entirely, so a 548-entry asar "passed" while shipping
       ~540 files that must never ship. */
    const allowedFiles = new Set(['app/index.html', 'main.js', 'package.json', 'app/assets/three.min.js', 'build-info.json', 'THIRD_PARTY_NOTICES.md']);
    const extra = files.filter((f) => {
      if (allowedFiles.has(f)) return false;
      /* @electron/asar statFile: directories carry a `files` map and
         no `size`; files carry a numeric `size`. (There is no
         isDirectory property — do not use one.) */
      try { return asar.statFile(asarPath, f).files === undefined; } catch (e) { return true; }
    });
    if (extra.length === 0) ok('asar contains exactly the shipping set (6 files, nothing else)');
    else fail('non-shipping files in the asar: ' + extra.slice(0, 20).join(', ') + (extra.length > 20 ? ' (+' + (extra.length - 20) + ' more)' : ''));
    /* The game file itself must be the real game, not a stub. */
    try {
      const game = asar.extractFile(asarPath, 'app/index.html');
      const text = game ? game.toString('utf8') : '';
      if (game && game.length > 50000 && text.includes('Penguin Peaks') && text.includes('window.__game')) ok('app/index.html in the asar is the real game (' + game.length + ' bytes)');
      else fail('app/index.html in the asar does not look like the game (' + (game ? game.length : 0) + ' bytes)');
    } catch (e) {
      fail('could not read app/index.html from the asar: ' + e.message);
    }
    /* PP-134 — build identity: read build-info.json from the asar
       and compare it against the candidate being verified. The
       expected version is package.json's version; the expected gitSha
       is the current HEAD (the pack stamps it at build time via
       `npm run build:info`). A lying build-info (9.9.9/deadbeef)
       fails here even though the filename is present. */
    try {
      const repoPkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
      let expectedSha = null;
      try { expectedSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(); } catch (e) { /* fall back below */ }
      if (!expectedSha) {
        try { expectedSha = JSON.parse(fs.readFileSync(path.join(repo, 'build-info.json'), 'utf8')).gitSha; } catch (e) { /* stays null */ }
      }
      const infoBuf = asar.extractFile(asarPath, 'build-info.json');
      const info = JSON.parse((infoBuf || Buffer.alloc(0)).toString('utf8'));
      if (info.version !== repoPkg.version) {
        fail('build-info.json version ' + JSON.stringify(info.version) + ' does not match package.json version ' + JSON.stringify(repoPkg.version));
      } else ok('build-info.json version matches package.json (' + info.version + ')');
      if (!info.gitSha) fail('build-info.json carries no gitSha (no build provenance)');
      else if (expectedSha && info.gitSha !== expectedSha) {
        fail('build-info.json gitSha ' + info.gitSha + ' does not match the candidate HEAD ' + expectedSha);
      } else ok('build-info.json gitSha matches the candidate (' + String(info.gitSha).slice(0, 12) + ')');
      const asarPkgBuf = asar.extractFile(asarPath, 'package.json');
      const asarPkg = JSON.parse((asarPkgBuf || Buffer.alloc(0)).toString('utf8'));
      if (asarPkg.name !== repoPkg.name || asarPkg.version !== repoPkg.version) {
        fail('asar package.json (' + asarPkg.name + '@' + asarPkg.version + ') does not match repo package.json (' + repoPkg.name + '@' + repoPkg.version + ')');
      } else ok('asar package.json matches repo package.json (' + asarPkg.name + '@' + asarPkg.version + ')');
    } catch (e) {
      fail('could not verify build identity from the asar: ' + e.message);
    }
    /* PP-136 — the notices file must carry the full Three.js MIT
       license text, not just a pointer to the SPDX line. */
    try {
      const noticesBuf = asar.extractFile(asarPath, 'THIRD_PARTY_NOTICES.md');
      const notices = noticesBuf ? noticesBuf.toString('utf8') : '';
      if (!/Three\.js/.test(notices)) fail('THIRD_PARTY_NOTICES.md in the asar does not mention Three.js');
      else if (!/Permission is hereby granted, free of charge/.test(notices)) {
        fail('THIRD_PARTY_NOTICES.md in the asar lacks the full MIT permission notice (SPDX line alone is not sufficient)');
      } else ok('THIRD_PARTY_NOTICES.md in the asar carries the full Three.js MIT license text');
    } catch (e) {
      fail('could not read THIRD_PARTY_NOTICES.md from the asar: ' + e.message);
    }
  }
}

/* PP-134 — packaged launch acceptance (default). Skipped only with
   --static-only, or when the static checks already failed. */
if (!staticOnly) {
  if (failures.length) {
    console.log('  SKIP packaged launch acceptance (static checks already failed)');
  } else {
    console.log('Running packaged launch acceptance (scripts/verify-package-launch.cjs) ...');
    const launchArgs = [path.join(repo, 'scripts', 'verify-package-launch.cjs'), appDir];
    if (launchPort) launchArgs.push(String(launchPort));
    const launch = spawnSync('node', launchArgs, { encoding: 'utf8' });
    process.stdout.write(launch.stdout || '');
    process.stderr.write(launch.stderr || '');
    /* The launch script must COMPLETE (its summary line is the
       proof): a probe that exits early without it — e.g. Node
       draining the event loop after the page closes — must not
       pass on exit code alone. */
    if (launch.status !== 0) fail('packaged launch acceptance failed (see above; exit ' + launch.status + ')');
    else if (!/PACKAGED LAUNCH ACCEPTANCE PASSED/.test(launch.stdout || '')) fail('packaged launch acceptance exited 0 but did not complete (no summary line — the probe ended early)');
    else ok('packaged launch acceptance passed (boot + renderer + movement + input + save + clean exit)');
  }
}

if (failures.length) {
  console.log('\nPACKAGE VERIFICATION FAILED: ' + failures.length + ' violation(s)');
  process.exit(1);
}
console.log('\nPACKAGE VERIFICATION PASSED');
