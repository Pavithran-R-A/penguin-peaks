'use strict';
/* PP-100 — verify a packaged Penguin Peaks app against the minimal-file
 * distribution policy (docs/release/PACKAGING_POLICY.md).
 *
 * Usage: node scripts/verify-package.cjs <packaged-app-dir>
 *   e.g. node scripts/verify-package.cjs dist/PenguinPeaks-win32-x64
 *
 * Checks the actual distribution contents (not the pack flags):
 *   1. resources/app.asar exists and no loose resources/app/ ships
 *      (the game source must not be plain editable files — SEC-08).
 *   2. The asar contains exactly the shipping set: main.js,
 *      package.json, build-info.json, app/index.html,
 *      app/assets/three.min.js — and NOTHING else. This is an
 *      ALLOWLIST, not a denylist (PP-122): a denylist missed the
 *      ~540 files electron-packager's prune keeps under node_modules/
 *      (the production dependencies of the `electron` npm package,
 *      incl. source maps, .d.ts files and multi-platform native
 *      binaries), because prune keeps every production dependency of
 *      the root and `electron` is one. node_modules/ ships nothing:
 *      main.js requires only the runtime-internal 'electron' and
 *      builtin 'path', and the game loads only app/assets/three.min.js.
 *      A future file may ship only by being added to this list.
 *   3. app/index.html inside the asar is the real game (non-trivial size).
 *
 * Run by the CI packaging-verification step (after pack:win32) and by
 * the Linux probe pack. Exits non-zero on any violation, listing every
 * violation (not just the first). This is the enforcement half of the
 * policy; the pack flags are the mechanism, this script is the check.
 */
const fs = require('node:fs');
const path = require('node:path');
const asar = require('@electron/asar');

const appDir = process.argv[2];
if (!appDir) {
  console.error('Usage: node scripts/verify-package.cjs <packaged-app-dir>');
  process.exit(2);
}
const failures = [];
function fail(msg) { failures.push(msg); console.log('  FAIL ' + msg); }
function ok(msg) { console.log('  PASS ' + msg); }

const asarPath = path.join(appDir, 'resources', 'app.asar');
const looseApp = path.join(appDir, 'resources', 'app');
console.log('Verifying packaged app: ' + appDir);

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
    const required = ['app/index.html', 'main.js', 'package.json', 'app/assets/three.min.js', 'build-info.json'];
    required.forEach((r) => {
      if (files.includes(r)) ok('ships: ' + r);
      else fail('missing from asar: ' + r);
    });
    /* PP-122 — ALLOWLIST: every FILE entry in the asar must be one of
       the 5 shipping files. Directory entries (app/, app/assets/ and
       an empty node_modules/ from older packs) are allowed; any other
       file — a node_modules/ subtree, a .map source map, a stray test/
       docs/ file — fails. The old denylist (tests/docs/scripts/src/
       assets/.github/dist + root md files) missed the node_modules/
       subtree entirely, so a 548-entry asar "passed" while shipping
       ~540 files that must never ship. */
    const allowedFiles = new Set(['app/index.html', 'main.js', 'package.json', 'app/assets/three.min.js', 'build-info.json']);
    const extra = files.filter((f) => {
      if (allowedFiles.has(f)) return false;
      /* @electron/asar statFile: directories carry a `files` map and
         no `size`; files carry a numeric `size`. (There is no
         isDirectory property — do not use one.) */
      try { return asar.statFile(asarPath, f).files === undefined; } catch (e) { return true; }
    });
    if (extra.length === 0) ok('asar contains exactly the shipping set (5 files, nothing else)');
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
  }
}

if (failures.length) {
  console.log('\nPACKAGE VERIFICATION FAILED: ' + failures.length + ' violation(s)');
  process.exit(1);
}
console.log('\nPACKAGE VERIFICATION PASSED');
