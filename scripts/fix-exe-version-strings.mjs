#!/usr/bin/env node
/* PP-138 follow-up (2026-12-09, CI run #97) — set the EXE version
 * strings to the 4-part Windows form after electron-packager.
 *
 * The problem: @electron/packager v20 ties the ProductVersion
 * *string* to --app-version, which must stay the semver "1.1.0"
 * (the packaged package.json version and app.getVersion() must
 * match repo package.json — verify-package.cjs pins that, and the
 * packager rewrites the staged package.json to --app-version).
 * --build-version="1.1.0.0" fixes the FileVersion string, but the
 * ProductVersion string stays "1.1.0" — and the Windows CI
 * read-back step requires BOTH strings to be exactly "1.1.0.0"
 * (run #97 failed on FileVersion first; ProductVersion would
 * have failed next). The packager offers no separate
 * ProductVersion flag (--version-string.* is not a v20 flag).
 *
 * This post-pack step rewrites the two version strings in the
 * exe's version resource to the 4-part form derived from
 * package.json ("1.1.0" -> "1.1.0.0"), using the same `resedit`
 * library the packager itself uses. It also (re)sets the numeric
 * FILEVERSION / PRODUCTVERSION DWORDs to the same 4 parts (they
 * are already 1.1.0.0 from the pack; setting them again is
 * harmless and keeps strings and DWORDs in agreement). All other
 * version strings (ProductName, FileDescription, CompanyName,
 * LegalCopyright, InternalName) are left untouched.
 *
 * Usage:
 *   node scripts/fix-exe-version-strings.mjs <path-to-exe>
 *
 * Called by `npm run pack:win32` between electron-packager and
 * flip-fuses (fuses are flipped last, and the CI packaging
 * verification re-runs flip-fuses --check afterwards, so a
 * resedit rewrite that damaged the fuse bytes would fail there).
 * Exits non-zero if the exe has no version info, or if the
 * strings are not the expected 4-part form after the rewrite.
 * It does NOT touch the read-back gate and does NOT relax it —
 * the CI step still requires both strings to be exactly 1.1.0.0.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NtExecutable, NtExecutableResource, Resource } from 'resedit';

const exePath = process.argv[2];
if (!exePath) {
  console.error('usage: node scripts/fix-exe-version-strings.mjs <path-to-exe>');
  process.exit(2);
}

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(pkg.version);
if (!m) {
  console.error('fix-exe-version-strings: package.json version is not 3-part semver: ' + JSON.stringify(pkg.version));
  process.exit(2);
}
const parts = [Number(m[1]), Number(m[2]), Number(m[3]), 0];
const expected = parts.join('.');

const exeData = await fs.promises.readFile(exePath);
const exe = NtExecutable.from(exeData);
const res = NtExecutableResource.from(exe);
const versionInfo = Resource.VersionInfo.fromEntries(res.entries);
if (versionInfo.length !== 1) {
  console.error('fix-exe-version-strings: expected exactly 1 version info block in ' + exePath + ', found ' + versionInfo.length);
  process.exit(1);
}
const vi = versionInfo[0];
const langs = vi.getAllLanguagesForStringValues();
if (langs.length !== 1) {
  console.error('fix-exe-version-strings: expected exactly 1 string language in ' + exePath + ', found ' + langs.length);
  process.exit(1);
}
const before = vi.getStringValues(langs[0]);
console.log('fix-exe-version-strings: before: FileVersion=' + before.FileVersion + ' ProductVersion=' + before.ProductVersion);
vi.setFileVersion(...parts);
vi.setProductVersion(...parts);
vi.outputToResourceEntries(res.entries);
res.outputResource(exe);
await fs.promises.writeFile(exePath, Buffer.from(exe.generate()));

/* Verify by re-reading the rewritten exe. */
const after = Resource.VersionInfo.fromEntries(
  NtExecutableResource.from(NtExecutable.from(await fs.promises.readFile(exePath))).entries,
)[0].getStringValues(langs[0]);
console.log('fix-exe-version-strings: after: FileVersion=' + after.FileVersion + ' ProductVersion=' + after.ProductVersion);
if (after.FileVersion !== expected || after.ProductVersion !== expected) {
  console.error('fix-exe-version-strings: FAILED — expected both strings to be ' + expected);
  process.exit(1);
}
console.log('fix-exe-version-strings: OK — both version strings are ' + expected);
