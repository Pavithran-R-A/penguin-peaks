'use strict';
/**
 * M2 — build info: reproducible package identity.
 *
 * Writes build-info.json at the repo root with the package version,
 * the exact git commit + branch, and the build timestamp, so any
 * packaged build can be traced back to its source:
 *
 *   node scripts/build-info.js   (or: npm run build:info)
 *
 * The file is regenerated on every run; it is NOT hand-edited.
 * The Windows .exe version metadata itself is stamped by
 * @electron/packager's --app-version / --build-version /
 * --win32metadata.* / --app-copyright flags (see package.json
 * pack:win32 and docs/release/VERSION_POLICY.md). Since the PP-130
 * migration to @electron/packager 20.3.1 the stamping is pure-JS
 * `resedit` — a Linux win32 probe pack stamps the exe WITHOUT Wine
 * (verified 2026-12-07, WS-SEC2; see PACKAGING_POLICY.md), and a
 * real Windows packaging run now exists (GitHub Actions run
 * 47818765855, `windows-latest` — the authoritative Windows route;
 * the "(or Wine)" fallback is obsolete as the primary route,
 * PP-137).
 *
 * PROCEDURE (PP-58, 2026-12-05 — the committed snapshot must never
 * go stale again):
 *   1. At packaging time, `pack:win32` runs this script first, so
 *      every packaged build carries provenance from its exact
 *      source commit. That is the authoritative regeneration point.
 *   2. On a release commit, regenerate the committed snapshot from
 *      the exact clean tip: commit all other work first, verify
 *      `git status --porcelain` is empty, run `node scripts/build-info.js`,
 *      then commit ONLY build-info.json (message: "Regenerate build
 *      provenance from <sha>"). The snapshot then names the release
 *      commit itself.
 *   3. INHERENT 1-COMMIT LAG (by design, not a defect): a file cannot
 *      contain the SHA of the commit that contains it, so after the
 *      snapshot commit the committed gitSha is always exactly one
 *      commit behind HEAD — the snapshot commit itself. The lag must
 *      never exceed 1: if `git rev-list --count <gitSha>..HEAD` is
 *      greater than 1, the snapshot is stale and step 2 must be
 *      repeated. Honest limit: `node tests/test-pp58-repro.js`
 *      demands gitSha == HEAD and 0 behind, which no committed file
 *      can ever satisfy (self-reference — the SHA is a hash of the
 *      commit, which includes the file). Its branch and clean checks
 *      DO pass on a correctly regenerated snapshot; its SHA and
 *      behind-count checks read exactly 1 behind, which is the
 *      documented minimum and the correct post-fix state — the
 *      defect was 28 commits behind with a wrong branch and a dirty
 *      tree, not the unavoidable 1.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const repo = path.resolve(__dirname, '..');
function git(cmd) {
  try { return execSync('git ' + cmd, { cwd: repo, encoding: 'utf8' }).trim(); }
  catch (e) { return 'unknown'; }
}

const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
// PP-58: "clean" means no TRACKED source differs from HEAD. Two
// exclusions, both principled, both documented here:
//   (a) This script's own output file (build-info.json): regenerating
//       provenance always rewrites it (new timestamp), so counting it
//       would make gitClean false on every run by construction —
//       including a run on a perfectly clean tree.
//   (b) Untracked files (--untracked-files=no): they are not part of
//       the commit being stamped (gitSha), so they cannot make the
//       stamped provenance dirty. This also covers worktree scaffolding
//       (the node_modules symlink, which git lists as untracked) and
//       suite run logs, which are untracked until committed.
// A modified/staged tracked source file still reports false.
const statusRaw = (() => {
  try { return execSync('git status --porcelain --untracked-files=no', { cwd: repo, encoding: 'utf8' }); }
  catch (e) { return ''; }
})();
// Porcelain lines are exactly XY + space + path (path starts at
// index 3). Do NOT trim: the shared git() helper trims the whole
// output, which strips the leading status space of the first line
// and breaks the offset (that bug shipped in the first version of
// this fix — clean stayed false).
const dirty = statusRaw.split('\n')
  .filter((l) => l !== '' && l.slice(3) !== 'build-info.json');
const info = {
  name: pkg.name,
  version: pkg.version,
  gitSha: git('rev-parse HEAD'),
  gitBranch: git('rev-parse --abbrev-ref HEAD'),
  gitClean: dirty.length === 0,
  builtAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(repo, 'build-info.json'), JSON.stringify(info, null, 2) + '\n');
console.log('build-info.json: ' + info.name + ' v' + info.version + ' @ ' +
  info.gitSha.slice(0, 12) + ' (' + info.gitBranch + ', clean=' + info.gitClean + ')');
