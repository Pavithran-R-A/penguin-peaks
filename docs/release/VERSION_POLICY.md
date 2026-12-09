# Version policy — Penguin Peaks (PP-138)

## Current commercial version: 1.1.0

The version in `package.json` is the commercial version. **No new
number is minted by this document** — 1.1.0 stands until a release
is deliberately cut, and any change to the number is a deliberate
owner/coordination decision recorded in `docs/release/CHANGELOG.md`.

## Semver rules

- **PATCH** (1.1.0 → 1.1.1): bug fixes only. No save reset, no
  campaign change, no content change. A patch release never bumps
  the save schema.
- **MINOR** (1.1.0 → 1.2.0): content additions (new levels, worlds,
  fish, cosmetics). Saves carry forward; the save schema may be
  extended but must remain forward-compatible with v3 saves (the
  save-upgrade path in `app/index.html` accepts any numeric
  `schemaVersion` in `[1, SCHEMA_VERSION]` and migrates).
- **MAJOR** (1.1.0 → 2.0.0): a breaking change — a save reset, a
  campaign reset, or an incompatible save-schema change. A major
  release is the ONLY release that may reset saves, and it must say
  so explicitly in the changelog and in the Store listing.

## The two version strings must track package.json exactly

The Windows executable carries the version in two places:

- `ProductVersion` = `--app-version` = the `package.json` version.
- `FileVersion` = `--build-version` = the `package.json` version
  in 4-part Windows form (`1.1.0.0` for version `1.1.0`).

`pack:win32` passes both flags explicitly (`--app-version="1.1.0"
--build-version="1.1.0.0"`). They are bumped together with
`package.json` — never one without the other, never a hand-edited
number in only one place. The 4-part form is not cosmetic:
Windows version resources carry 4-part strings, and the CI
read-back compares the strings — a 3-part `--build-version`
stamps binary FILEVERSION DWORDs `1.1.0.0` but string values
`1.1.0`, which failed the read-back on CI run #97 (2026-12-09).
One split to know: `--build-version` fixes the `FileVersion`
string only. The packager ties the `ProductVersion` string to
`--app-version`, which must stay the semver `1.1.0` (the packaged
`package.json` version and `app.getVersion()` must match repo
`package.json`), so `pack:win32` runs
`scripts/fix-exe-version-strings.mjs` after the packager to set
the `ProductVersion` string to `1.1.0.0` with the same `resedit`
library. The read-back gate itself is never relaxed.

Implementation note (PP-138): @electron/packager v20 derives
`productVersion = opts.appVersion` and `fileVersion =
opts.buildVersion || opts.appVersion`. The old rcedit-era flag
`--version-string.FileVersion` / `--version-string.ProductVersion`
is **not** a v20 flag and is silently ignored — do not re-add it.
The stamped version is read back from the actual artifact
(`PenguinPeaks.exe` must carry the `1.1.0.0` version resource —
UTF-16LE strings in the version block; verified by the Linux probe
pack read-back and, authoritatively, by Windows CI).

## Upgrade compatibility

- **Save schema v3** (key `penguinPeaksSaveV1`, field
  `schemaVersion: 3`): every version of the game accepts v3 saves.
  A save whose schemaVersion is NEWER than the running build is
  never overwritten. A schema-less v1-shaped save is migrated, not
  discarded.
- **Best times**: `bestTimeCampaign` stamps the *campaign
  dimensions* (levels/worlds), not the version number, so a
  version bump alone never invalidates a best time. If a release
  changes the campaign dimensions, the previous best is archived
  to `legacyBestTimes`, not deleted.
- **Every version bump** ships with a CHANGELOG entry that states
  the new number, the semver kind (patch/minor/major), and whether
  saves carry forward.

## Icon (owner action — PP-138)

No application icon exists in the repo and no placeholder art is
generated. A real production icon (`.ico`, supplied by the owner /
designer) is recorded as an owner action in
`docs/release/OWNER_ACTIONS.md`; once it exists it is passed to the
packager with `--icon` and verified in the artifact. Until then the
Windows pack ships Electron's default icon — admitted in
`docs/release/RELEASE_CHECKLIST.md`, not hidden.
