'use strict';
/* PP-135 (WS-REPRO125; fix wave owns the migration) — Electron file-protocol hardening.
 *
 * CURRENT STATE (base ef33348, verified in source):
 *   - main.js loads the game with mainWindow.loadFile(...app/index.html)
 *     — a file:// page inside resources/app.asar.
 *   - scripts/flip-fuses.mjs flips four fuses and DELIBERATELY leaves
 *     GrantFileProtocolExtraPrivileges unset (PP-123 proved flipping
 *     it off breaks the file:// asar load: ERR_FILE_NOT_FOUND, 4/4).
 *   - No custom protocol exists anywhere in main.js / app/index.html.
 *   - Saves live in window.localStorage under key
 *     'penguinPeaksSaveV1' (src/saveStore.js, inlined) with v1/v2->v3
 *     schema migration — but no ORIGIN migration of any kind.
 *
 * WHAT THE ELECTRON DOCS SAY (fetched 2026-12-07, Electron latest):
 *   - Security tutorial §18: serve local pages from a custom
 *     protocol instead of file://; file:// pages "have unilateral
 *     access to every file on your machine", so an XSS can load
 *     arbitrary local files; a custom protocol limits serving to a
 *     specific set of files. Follow the protocol.handle examples.
 *   - protocol API: protocol.registerSchemesAsPrivileged() (before
 *     app ready, callable only once) then protocol.handle(scheme,
 *     handler) serving files via net.fetch(pathToFileURL(...)) —
 *     which works for files inside an asar archive — with an
 *     explicit path-traversal guard (reject paths escaping the
 *     bundle root). A scheme must be registered `standard: true`
 *     (else relative URLs do not resolve and, critically, "web
 *     storage apis (localStorage, sessionStorage...) are disabled
 *     for non standard schemes"); `secure: true` +
 *     `supportFetchAPI: true` are the usual companions. The newer
 *     experimental protocol.registerSource() serves a scheme from
 *     directories on disk (incl. asar) without a JS handler.
 *   - Fuses tutorial: GrantFileProtocolExtraPrivileges default
 *     Enabled; "If you aren't serving pages from file://, you
 *     should disable this fuse." OnlyLoadAppFromAsar (default
 *     Disabled) + EmbeddedAsarIntegrityValidation together ensure
 *     only validated asar code can load.
 *
 * WHAT A MIGRATION REQUIRES (fix-wave work, NOT done here — this
 * wave only proves the gap and documents the requirements):
 *   1. main.js: register a privileged standard+secure scheme
 *      (e.g. `penguin-peaks`) BEFORE app ready; protocol.handle /
 *      registerSource serving ONLY the app bundle (app/index.html +
 *      app/assets/three.min.js) with a traversal guard; load the
 *      window with loadURL('penguin-peaks://bundle/app/index.html')
 *      instead of loadFile(); keep will-navigate / window-open
 *      denial and the permission handler.
 *   2. Fuses: flip GrantFileProtocolExtraPrivileges OFF (now safe:
 *      no page loads from file://) and re-verify the four existing
 *      flips; evaluate OnlyLoadAppFromAsar ON (with asar integrity).
 *      Do NOT flip the fuse first — PP-123 proves the current
 *      file:// build never boots with it off. Fuse flip and
 *      protocol migration land together, verified by a boot test
 *      on the migrated build (Linux probe first, Windows CI for
 *      the Windows artifact).
 *   3. SAVE CONTINUITY — the hard part. localStorage is
 *      origin-scoped, and the game moves from the file:// origin
 *      to a new penguin-peaks:// origin, so saves written under
 *      file:// are NOT automatically visible under the new origin.
 *      The migration needs an explicit, tested path, e.g. a
 *      one-time transition build that reads the old-origin save
 *      (from the file:// page, before the switch) and carries it
 *      across — via a main-process-mediated export/import (the
 *      renderer cannot read another origin's storage) — or an
 *      explicit owner decision to start fresh with an in-game
 *      notice. The exact file:// localStorage partitioning in
 *      Electron/Chromium must be verified empirically on the
 *      target build before relying on any path; do not assume the
 *      old save is readable, and do not assume it is lost — test
 *      it. Legacy-save migration tests (test-prod-save-upgrade.js
 *      pattern) must cover the origin move, not just schema v3.
 *   4. CSP / subresources: audit the page CSP and relative asset
 *      loads (three.min.js) under the new origin; re-run the
 *      security checklist §18 + fuses read-back + live probe.
 *
 * DISPOSITION (WS-FIX6, 2026-12-07): the origin change is NOT
 * shipped in this wave. A safe migration cannot be proven: the
 * only sound path is a two-release transition build (file:// build
 * exports the save via main-process IPC to userData; the next
 * build imports it), but ordering is unenforceable — a player
 * jumping straight from the old version to the protocol build
 * loses their save. Reading Chromium's Local Storage LevelDB
 * directly from main is fragile/version-dependent and not
 * provable-safe. The complete design + migration plan is delivered
 * as docs/release/PP135_PROTOCOL_MIGRATION_PLAN.md, the fuse stays
 * deliberately unflipped, and the finding is recorded as a
 * designed limitation with the plan attached (see
 * docs/release/DEFECT_REGISTER.md PP-135). This test pins that
 * disposition: the plan exists and covers the protocol, the fuse,
 * the migration, and CSP; no half-migrated protocol state ships
 * in main.js; the fuse remains unflipped for the recorded PP-123
 * reason.
 * Run: node tests/test-pp135.js
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-135 — Electron file-protocol hardening (custom protocol + fuse, save continuity)');

const repo = path.join(__dirname, '..');
const mainJs = fs.readFileSync(path.join(repo, 'main.js'), 'utf8');
const flipFuses = fs.readFileSync(path.join(repo, 'scripts', 'flip-fuses.mjs'), 'utf8');
const gameSrc = fs.readFileSync(path.join(repo, 'app', 'index.html'), 'utf8');

check('the protocol migration plan exists and covers the protocol, the fuse, the migration, and CSP', () => {
  const planPath = path.join(repo, 'docs', 'release', 'PP135_PROTOCOL_MIGRATION_PLAN.md');
  assert.ok(fs.existsSync(planPath), 'BUG: the PP-135 migration plan document does not exist (docs/release/PP135_PROTOCOL_MIGRATION_PLAN.md)');
  const plan = fs.readFileSync(planPath, 'utf8');
  assert.ok(/registerSchemesAsPrivileged/.test(plan) && /standard:\s*true/.test(plan), 'plan does not specify a privileged standard scheme registration');
  assert.ok(/protocol\.handle|registerSource/.test(plan), 'plan does not specify the serving mechanism (protocol.handle / registerSource)');
  assert.ok(/traversal/i.test(plan), 'plan does not cover the path-traversal guard');
  assert.ok(/GrantFileProtocolExtraPrivileges/.test(plan), 'plan does not cover the fuse flip');
  assert.ok(/two-release|transition build/i.test(plan), 'plan does not cover the two-release save-continuity transition');
  assert.ok(/CSP/i.test(plan), 'plan does not cover the CSP / subresource audit');
  assert.ok(/owner decision|owner-approved/i.test(plan), 'plan does not record the owner decisions required before implementation');
});

check('no half-migrated protocol state ships: main.js still loads via loadFile and registers no scheme', () => {
  assert.ok(/loadFile\(/.test(mainJs), 'main.js no longer loads via loadFile — a partial protocol change landed without the full migration');
  assert.ok(!/registerSchemesAsPrivileged|protocol\.handle\(|registerSource\(/.test(mainJs),
    'main.js registers or handles a custom protocol — a half-migrated protocol ships; the plan requires the protocol and the fuse flip to land together, with the transition build');
});

check('GrantFileProtocolExtraPrivileges stays deliberately unflipped (PP-123 reason recorded)', () => {
  assert.ok(/GrantFileProtocolExtraPrivileges/.test(flipFuses), 'setup: flip-fuses.mjs does not mention GrantFileProtocolExtraPrivileges');
  assert.ok(!/\[FuseV1Options\.GrantFileProtocolExtraPrivileges,\s*\{\s*want:\s*false/.test(flipFuses),
    'the fuse was flipped without the protocol migration — PP-123 proves the file:// build never boots with it off');
  assert.ok(/PP-123|file:\/\//.test(flipFuses), 'flip-fuses.mjs does not record why the fuse stays unflipped');
});

check('the register records PP-135 as a designed limitation with the plan attached', () => {
  const reg = fs.readFileSync(path.join(repo, 'docs', 'release', 'DEFECT_REGISTER.md'), 'utf8');
  const pp135 = reg.split('PP-135')[1] || '';
  assert.ok(/PP135_PROTOCOL_MIGRATION_PLAN/.test(pp135) || /PP135_PROTOCOL_MIGRATION_PLAN/.test(reg),
    'DEFECT_REGISTER.md does not attach the PP-135 migration plan');
  assert.ok(/designed limitation|NOT IMPLEMENTED|not shipped/i.test(reg),
    'the register does not record PP-135 as a designed limitation (not implemented in this wave)');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
