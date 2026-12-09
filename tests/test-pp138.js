'use strict';
/* PP-138 (WS-REPRO125; fix wave owns the fix) — Release metadata.
 *
 * The package still calls Penguin Peaks a demo:
 *   - package.json "description": "Penguin Peaks — 3D platformer
 *     demo for Windows (Steam). Pebbles the penguin collects 207
 *     fish and reaches the flag across 24 levels in 8 worlds of
 *     floating islands."
 *     ("demo" is the first noun a store, a player, or a packager
 *     reads; the game is the complete 24-level commercial
 *     campaign, not a demo.)
 *   - The Windows executable metadata is set only by the pack
 *     script's ProductName / FileDescription / CompanyName /
 *     LegalCopyright flags. No explicit FileVersion /
 *     ProductVersion strings are passed (electron-packager
 *     derives them from package.json "version": "1.1.0" —
 *     unverified against the actual stamped exe, and "1.1.0"
 *     was never reconciled as a commercial version: no version
 *     policy, no upgrade-compatibility note, no changelog
 *     mapping). (The repro text as written named
 *     --version-string flags; those are not v20 flags at all —
 *     see the mechanism correction in the fix section below.)
 *   - No application icon exists anywhere in the repo (no .ico,
 *     no icon flag on pack:win32) — the pack ships Electron's
 *     default icon (RELEASE_CHECKLIST.md already admits this).
 *   - The HTML title ("Penguin Peaks — 3D Platformer") is the one
 *     customer-facing string that is NOT demo-worded; it is the
 *     control, not the defect.
 *
 * WHAT ACCURATE COMMERCIAL METADATA REQUIRES (fix wave, WS-FIX6):
 * a non-demo description (package.json + FileDescription + store
 * copy, all agreeing); explicit, verified FileVersion /
 * ProductVersion stamping from the Windows CI artifact (read back
 * with a version-reader, not assumed from package.json); and a
 * version policy that reconciles the commercial version number
 * with upgrade compatibility (save-schema v3, bestTimeCampaign
 * stamps) BEFORE any new number is minted. This test does NOT
 * invent a new commercial version number — it asserts the demo
 * wording and the metadata gaps are gone, whatever number the fix
 * wave reconciles.
 *
 * Mechanism correction (WS-FIX6, verified in @electron/packager
 * 20.3.1 source): --version-string.FileVersion is NOT a v20 flag
 * (rcedit-era, silently ignored). The real mechanism is
 * --app-version (productVersion, the package.json version,
 * "1.1.0") and --build-version (fileVersion, the same number in
 * 4-part Windows form, "1.1.0.0"). The 4-part form matters: the
 * Dec-7 Linux probe showed a 3-part --build-version stamps binary
 * FILEVERSION/PRODUCTVERSION DWORDs 1.1.0.0 but string values
 * "1.1.0", and the Windows CI read-back (PP-138) compares the
 * strings, so it failed on run #97 (2026-12-09). Note the split:
 * --build-version="1.1.0.0" fixes the FileVersion string only —
 * the packager ties the ProductVersion string to --app-version,
 * which must stay the semver "1.1.0" (the packaged package.json
 * version and app.getVersion() must match repo package.json).
 * The ProductVersion string is therefore set to "1.1.0.0" by the
 * post-pack step scripts/fix-exe-version-strings.mjs (same
 * `resedit` library the packager uses); the read-back gate itself
 * is NOT relaxed.
 *
 * Icon (WS-FIX6): no icon files exist and real icon art is an
 * owner/design decision — NO placeholder art is generated. Check
 * 2 pins the disposition instead: the icon gap is recorded as an
 * explicit owner action, no .ico/placeholder was invented, and
 * pack:win32 carries no --icon flag pointing at fake art.
 *
 * EXPECTED (after the fix wave): description has no "demo",
 * the pack sets explicit version flags, a version policy exists,
 * and the icon gap is a recorded owner action.
 * Run: node tests/test-pp138.js
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-138 — release metadata (package still calls the game a demo)');

const repo = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
const packScript = pkg.scripts['pack:win32'] || '';
const title = (fs.readFileSync(path.join(repo, 'app', 'index.html'), 'utf8').match(/<title>[^<]*<\/title>/) || [''])[0];

function findIcon(dir) {
  let found = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.git' || e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) found = found.concat(findIcon(p));
    else if (/\.ico$/i.test(e.name)) found.push(p);
  }
  return found;
}

check('the package description does not call the game a demo', () => {
  assert.ok(!/demo/i.test(pkg.description),
    'BUG REPRODUCED: package.json description still calls Penguin Peaks a demo: "' + pkg.description + '"');
});

check('the icon gap is recorded as an explicit owner action (no placeholder art invented)', () => {
  /* Real icon art is an owner/design decision (PP-138). The
     disposition is pinned, not the art: no .ico exists, no --icon
     flag points at fake art, and OWNER_ACTIONS.md records the gap. */
  const icons = findIcon(repo);
  assert.equal(icons.length, 0, 'an .ico file exists but was not part of the PP-138 disposition — the icon gap must be an owner action, not a generated placeholder: ' + icons.join(', '));
  assert.ok(!/--icon[= ]/.test(packScript), 'pack:win32 passes an --icon flag but no real icon art exists — that would stamp a placeholder or default');
  const ownerActions = fs.readFileSync(path.join(repo, 'docs', 'release', 'OWNER_ACTIONS.md'), 'utf8');
  assert.ok(/icon/i.test(ownerActions), 'OWNER_ACTIONS.md does not record the missing application icon as an owner action');
});

check('the pack sets explicit FileVersion / ProductVersion strings (v20 mechanism: --app-version / --build-version)', () => {
  assert.ok(/--app-version=["']?1\.1\.0["']?/.test(packScript) && /--build-version=["']?1\.1\.0\.0["']?/.test(packScript),
    'BUG REPRODUCED: pack:win32 does not pass --app-version "1.1.0" and --build-version "1.1.0.0" — the build version must be the 4-part Windows form or the CI read-back fails (a 3-part build-version stamps string "1.1.0" even though the binary DWORDs are 1.1.0.0; CI run #97, 2026-12-09). NOTE: --version-string.FileVersion is NOT a v20 flag (silently ignored) — do not re-add it; --app-version/--build-version is the mechanism.');
  assert.ok(!/--version-string\.FileVersion/.test(packScript) && !/--version-string\.ProductVersion/.test(packScript),
    'pack:win32 still passes --version-string.FileVersion/ProductVersion — that flag is silently ignored by @electron/packager v20 and would mask the real mechanism');
});

check('the pack rewrites the ProductVersion string to 4-part form post-pack (PP-138 follow-up, run #97)', () => {
  /* --build-version fixes the FileVersion string only; the
     packager ties the ProductVersion string to --app-version,
     which must stay semver "1.1.0". The post-pack step sets the
     ProductVersion string to "1.1.0.0" (same resedit library the
     packager uses). Without this step the CI read-back fails on
     ProductVersion right after FileVersion passes. */
  assert.ok(fs.existsSync(path.join(repo, 'scripts', 'fix-exe-version-strings.mjs')),
    'BUG REPRODUCED: scripts/fix-exe-version-strings.mjs is missing — nothing sets the ProductVersion string to 1.1.0.0');
  assert.ok(/node scripts\/fix-exe-version-strings\.mjs dist\/PenguinPeaks-win32-x64\/PenguinPeaks\.exe/.test(packScript),
    'BUG REPRODUCED: pack:win32 does not run scripts/fix-exe-version-strings.mjs on the packaged exe — the ProductVersion string stays "1.1.0" and the CI read-back fails');
  assert.ok(packScript.indexOf('fix-exe-version-strings.mjs') < packScript.indexOf('flip-fuses.mjs'),
    'pack:win32 runs the version-string fix AFTER flip-fuses — the fix must run between electron-packager and flip-fuses (fuses are flipped last)');
});

check('a commercial version policy reconciles the version number (no invented number)', () => {
  const hasPolicy = fs.existsSync(path.join(repo, 'docs', 'release', 'VERSION_POLICY.md')) ||
    /version policy|commercial version|upgrade compatib/i.test(
      fs.readFileSync(path.join(repo, 'docs', 'release', 'RELEASE_CHECKLIST.md'), 'utf8') +
      fs.readFileSync(path.join(repo, 'docs', 'release', 'CHANGELOG.md'), 'utf8'));
  assert.ok(hasPolicy,
    'BUG REPRODUCED: no version policy exists reconciling the commercial version (' + pkg.version + ') with upgrade compatibility — the fix wave must write one before minting any new number (this test asserts the policy exists, not any particular number)');
});

check('CONTROL: the customer-facing HTML title does not call the game a demo', () => {
  assert.ok(!/demo/i.test(title), 'title calls the game a demo: ' + title);
  assert.ok(/Penguin Peaks/.test(title), 'title does not name the game: ' + title);
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
