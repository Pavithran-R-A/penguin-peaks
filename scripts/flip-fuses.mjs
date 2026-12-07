#!/usr/bin/env node
/* PP-100 — flip the production Electron fuses on the packaged binary.
 *
 * SEC-05: the shipped binary left runAsNode / nodeOptions / inspect
 * at their Electron defaults (Enabled), so a local script that can
 * launch the binary with ELECTRON_RUN_AS_NODE=1, NODE_OPTIONS or
 * --inspect gets a Node/inspector process with the user's privileges.
 * This script flips the production fuses with @electron/fuses
 * (ESM-only — hence .mjs) and verifies by read-back.
 *
 * Usage:
 *   node scripts/flip-fuses.mjs <path-to-binary>            flip + verify
 *   node scripts/flip-fuses.mjs --check <path-to-binary>    read-back only
 *
 * Called by `npm run pack:win32` right after electron-packager (and
 * before any code signing — there is none in this repo). The CI
 * packaging-verification step re-runs it with --check as a read-back
 * gate. Exits non-zero on a missing binary, a flip error, or a
 * read-back mismatch. Only the four fuses below are set; the rest stay
 * at their Electron defaults (INHERIT). OnlyLoadAppFromAsar is left
 * unset deliberately (SEC-05 does not require it; the app must keep
 * loading from app.asar, which it does, and the loose-app fallback
 * is already gone once asar is the only app in resources/).
 * GrantFileProtocolExtraPrivileges is left unset deliberately too
 * (PP-123: flipping it off breaks file:// asar loading — the game
 * never boots).
 *
 * Production fuse policy (docs/release/PACKAGING_POLICY.md):
 *   RunAsNode                              off  (no ELECTRON_RUN_AS_NODE)
 *   EnableNodeOptionsEnvironmentVariable   off  (no NODE_OPTIONS injection)
 *   EnableNodeCliInspectArguments          off  (no --inspect / --inspect-brk)
 *   EnableEmbeddedAsarIntegrityValidation  on   (asar integrity, enforced on macOS)
 *
 * PP-123 (WS-PROD 2026-12-07): GrantFileProtocolExtraPrivileges is
 * DELIBERATELY NOT flipped. The game loads from
 * file://.../resources/app.asar/app/index.html, and disabling this
 * fuse makes Electron 45.6.1 refuse to load that URL
 * (ERR_FILE_NOT_FOUND) — reproduced 4/4 on the Linux probe pack
 * (3x single-fuse isolation + 1x full-five flip, on two packs; the
 * same binaries load with the fuse left Enabled). The fuse's
 * security benefit (file:// without extra privileges, SEC-04
 * mitigation) is therefore unavailable to a file://-loaded asar app;
 * the residual risk is bounded by the sandboxed renderer, no Node,
 * no remote content, CSP connect-src 'none' and the SEC-01 fix (see
 * SECURITY_REPORT.md SEC-04 disposition). Re-check on the first real
 * Windows run (CI package-win): the asar-URL mechanism is
 * platform-independent in Electron, so Windows is expected to break
 * the same way — do NOT re-add this fuse without a Windows boot test.
 */
import { flipFuses, getCurrentFuseWire, FuseVersion, FuseV1Options, FuseState } from '@electron/fuses';
import fs from 'node:fs';

const EXPECTED = new Map([
  [FuseV1Options.RunAsNode, { want: false, label: 'RunAsNode' }],
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable, { want: false, label: 'EnableNodeOptionsEnvironmentVariable' }],
  [FuseV1Options.EnableNodeCliInspectArguments, { want: false, label: 'EnableNodeCliInspectArguments' }],
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation, { want: true, label: 'EnableEmbeddedAsarIntegrityValidation' }],
  /* PP-123: GrantFileProtocolExtraPrivileges intentionally ABSENT —
     flipping it off breaks file:// asar loading (game never boots). */
]);

function stateName(s) {
  if (s === FuseState.ENABLE) return 'Enabled';
  if (s === FuseState.DISABLE) return 'Disabled';
  if (s === FuseState.INHERIT) return 'Inherited (default)';
  if (s === FuseState.REMOVED) return 'Removed';
  return 'Unknown(' + s + ')';
}

function checkWire(wire, binary) {
  const bad = [];
  for (const [key, { want, label }] of EXPECTED) {
    const got = wire[key];
    const wantState = want ? FuseState.ENABLE : FuseState.DISABLE;
    console.log('  ' + label + ': ' + stateName(got) + (got === wantState ? '' : '  <-- EXPECTED ' + (want ? 'Enabled' : 'Disabled')));
    if (got !== wantState) bad.push(label + ' is ' + stateName(got) + ', expected ' + (want ? 'Enabled' : 'Disabled'));
  }
  if (bad.length) {
    console.error('FUSE CHECK FAILED for ' + binary + ': ' + bad.join('; '));
    process.exit(1);
  }
  console.log('Fuse check passed for ' + binary);
}

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const binary = args.find((a) => !a.startsWith('--'));
if (!binary) {
  console.error('Usage: node scripts/flip-fuses.mjs [--check] <path-to-electron-binary>');
  process.exit(2);
}
if (!fs.existsSync(binary)) {
  console.error('Binary not found: ' + binary);
  process.exit(1);
}

const config = { version: FuseVersion.V1 };
for (const [key, { want }] of EXPECTED) config[key] = want;

if (checkOnly) {
  console.log('Reading fuses for ' + binary + ':');
  const wire = await getCurrentFuseWire(binary);
  console.log('  Fuse version: v' + wire.version);
  checkWire(wire, binary);
} else {
  console.log('Flipping production fuses on ' + binary + ' ...');
  await flipFuses(binary, config);
  console.log('Flipped. Verifying by read-back:');
  const wire = await getCurrentFuseWire(binary);
  console.log('  Fuse version: v' + wire.version);
  checkWire(wire, binary);
}
