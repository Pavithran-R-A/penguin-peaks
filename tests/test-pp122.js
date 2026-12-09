'use strict';
/* PP-122 (WS-PROD, Medium) — the pack ships electron's npm-package
 * subtree inside app.asar.
 *
 * Reproduction (WS-PROD 2026-12-07, Linux probe pack, same flags as
 * pack:win32): resources/app.asar is 14,185,846 bytes with 548 entries
 * — the 5 shipping files plus ~540 files under node_modules/: the
 * production dependencies of the `electron` npm package
 * (@electron/get + undici + semver + sumchecker + @types/node, which
 * electron@45.6.1 declares as a *production* dependency, plus
 * @electron-internal/extract-zip with native .node binaries for
 * darwin/win32/arm), including .js.map source maps, .d.ts files,
 * READMEs and LICENSEs. None of it is needed at runtime (main.js
 * requires only the runtime-internal 'electron' + builtin 'path'; the
 * game loads only app/assets/three.min.js).
 *
 * Root cause: @electron/packager's prune keeps production dependencies
 * of the root — `electron` is a production dependency, so galactus
 * keeps its whole subtree. PACKAGING_POLICY.md claimed node_modules/
 * ships empty, and scripts/verify-package.cjs only denylisted
 * tests/docs/scripts/src/assets/.github/dist — it never looked inside
 * node_modules/, so the bloat passed verification silently. (WS-F93's
 * 2026-12-06 probe showed an 8-entry asar; the discrepancy is not
 * explained by the pack flags, which are identical — the installed
 * node_modules tree has since changed, e.g. @electron/fuses went
 * missing from it. The fix below makes the outcome independent of
 * the installed tree.)
 *
 * Fix: node_modules is excluded from the pack outright (--ignore), and
 * verify-package.cjs enforces an allowlist: the asar may contain ONLY
 * the 6 shipping files (PP-136 added THIRD_PARTY_NOTICES.md to the
 * set) plus directory entries. Any node_modules file, .map file or
 * stray file now fails verification.
 * NOTE (PP-134, WS-FIX6): this test drives the verifier with
 * --static-only. Its fixtures are synthetic asars with no packaged
 * binary, so they cannot pass the launch acceptance step — that step
 * is covered by tests/test-pp134.js on a real probe pack instead.
 * Run: node tests/test-pp122.js — EXPECTED: PASS on fixed source.
 * Wired into tests/run-all.js (WS-PROD).
 */
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const asar = require('@electron/asar');

const repo = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
const pack = (pkg.scripts && pkg.scripts['pack:win32']) || '';

let failures = 0;
async function check(name, fn) {
  try { await fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

/* Build a fixture packaged-app dir: resources/app.asar from `files`
 * (map of asar path -> Buffer/string content). Returns the app dir. */
async function fixtureApp(files) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pp122-'));
  const src = path.join(tmp, 'src');
  for (const [rel, content] of Object.entries(files)) {
    const p = path.join(src, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  }
  const appDir = path.join(tmp, 'app');
  fs.mkdirSync(path.join(appDir, 'resources'), { recursive: true });
  await asar.createPackage(src, path.join(appDir, 'resources', 'app.asar'));
  return appDir;
}
function verify(appDir) {
  /* PP-134: --static-only — fixtures have no packaged binary, so the
     launch step cannot run on them; it is covered by test-pp134.js. */
  return spawnSync('node', [path.join(repo, 'scripts', 'verify-package.cjs'), '--static-only', appDir],
    { encoding: 'utf8' });
}
function gameStub() {
  /* The verifier requires app/index.html > 50 KB containing
   * 'Penguin Peaks' and 'window.__game'. */
  return 'Penguin Peaks window.__game\n' + 'x'.repeat(60000);
}
function cleanFiles() {
  /* PP-134/PP-136: the fixture claims the CURRENT tree's build
     identity (package.json version + HEAD) and ships the real
     notices file, so the identity + license checks exercise the
     same agreement a real pack must carry. */
  let headSha = 'unknown';
  try { headSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(); } catch (e) { /* stays unknown */ }
  return {
    'main.js': "'use strict';\n",
    'package.json': JSON.stringify({ name: pkg.name, version: pkg.version, main: 'main.js' }),
    'build-info.json': JSON.stringify({ name: pkg.name, version: pkg.version, gitSha: headSha }),
    'app/index.html': gameStub(),
    'app/assets/three.min.js': '// three r186 stub\n',
    'THIRD_PARTY_NOTICES.md': fs.readFileSync(path.join(repo, 'THIRD_PARTY_NOTICES.md'), 'utf8'),
  };
}

async function main() {
  console.log('PP-122 — pack must not ship electron\'s npm-package subtree');

  await check('pack:win32 --ignore excludes node_modules outright', () => {
    assert.ok(/--ignore/.test(pack), 'pack:win32 has no --ignore flag');
    assert.ok(/node_modules/.test(pack),
      'pack:win32 --ignore does not exclude node_modules — prune keeps electron\'s production subtree (galactus) and it ships inside the asar');
  });

  await check('verify-package rejects an asar containing node_modules files', async () => {
    const files = cleanFiles();
    files['node_modules/undici/index.js'] = '// network-capable code that must never ship\n';
    files['node_modules/.package-lock.json'] = '{}\n';
    const appDir = await fixtureApp(files);
    const r = verify(appDir);
    assert.notEqual(r.status, 0,
      'verifier PASSED an asar shipping node_modules files (stdout: ' + r.stdout + ')');
    assert.match(r.stdout + r.stderr, /node_modules/,
      'verifier rejected the asar but did not name node_modules: ' + r.stdout);
  });

  await check('verify-package rejects an asar containing a source map', async () => {
    const files = cleanFiles();
    files['app/assets/three.min.js.map'] = '{"version":3}\n';
    const appDir = await fixtureApp(files);
    const r = verify(appDir);
    assert.notEqual(r.status, 0,
      'verifier PASSED an asar shipping a .map source map (stdout: ' + r.stdout + ')');
  });

  await check('verify-package accepts the clean 6-file shipping set', async () => {
    const appDir = await fixtureApp(cleanFiles());
    const r = verify(appDir);
    assert.equal(r.status, 0, 'verifier rejected the clean shipping set: ' + r.stdout + r.stderr);
  });

  console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
  process.exitCode = failures ? 1 : 0;
}

main().catch((e) => { console.error('TEST ERROR: ' + (e && e.stack || e)); process.exitCode = 2; });
