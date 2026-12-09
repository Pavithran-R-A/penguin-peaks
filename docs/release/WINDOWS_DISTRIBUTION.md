# Penguin Peaks — Windows customer-ready distribution

**Version:** 1.1.0 · **Branch:** `release/penguin-peaks-commercial-v1`
**Prepared:** 2026-12-08 (WS-STORE) · **Base tip:** `d022d41`

This document is the §11 record: what the Windows distribution is,
what CI proves, what was verified by a probe pack, and what is still
owner-only. A Linux probe is never presented as Windows proof —
every claim says which environment proved it.

## 1. Status at a glance

| §11 item | Status | Proved by |
|---|---|---|
| Automated packaged Windows launch | **Implemented, awaiting first CI execution on the frozen candidate** — no run has executed on the current 5-job workflow and no artifact exists yet (PP-142) | `package-win` job + `scripts/verify-package-launch.cjs` (boot, renderer, real movement, real jump, save create + reload, clean exit, zero critical errors) — implemented, not yet executed |
| Clean-machine compatibility | **Partially evidenced** (see §3) | CI runs on a fresh `windows-latest` image each run; full clean-machine human check is owner action 2 |
| EXE version metadata | **Implemented, awaiting first CI execution on the frozen candidate** — the read-back step exists but has never run; the only read-back evidence is the Linux probe (PP-142) | Linux probe read-back 1.1.0.0 (PP-138); CI read-back step exists (§4) but has not executed |
| Production icon and branding | **NOT DONE — owner action 11** | No `.ico` exists; pack ships Electron's default icon (admitted, not hidden) |
| Portable distribution validation | **Procedure verified on probe; Windows launch implemented, awaiting first CI execution** | §5 |
| Offline gameplay | **Verified** | Zero network calls in source; cold load is 2 `file://` requests (§6) |
| Save creation and persistence | **Verified** | Launch acceptance + smoke test (§7) |
| Upgrade testing (v1.0.0 → 1.1.0) | **Verified (harness + live)** | `tests/test-prod-save-upgrade.js` + live migration probe (§8) |
| Uninstallation (installer-based) | **N/A — no installer exists** | Documented, not faked (§9) |
| Minimal shipping-file validation | **Verified** | 6-file asar allowlist (§10) |
| Full license-notice distribution | **Verified** | `THIRD_PARTY_NOTICES.md` ships in the asar (§11) |
| SHA-256 checksums | **Implemented, awaiting first CI execution on the frozen candidate** — no `SHA256SUMS.txt` exists yet (PP-142) | `dist/SHA256SUMS.txt` (§12) — configured, not yet generated |
| Build provenance | **Verified** | `build-info.json` (§13) |
| Downloadable candidate retention | **Implemented, awaiting first CI execution on the frozen candidate** — no artifact exists yet (PP-142) | `penguin-peaks-win32-x64` (§14) — configured, 90-day retention, not yet uploaded |

## 2. Automated packaged Windows launch

**STATUS (2026-12-08, WS-FIX8 / PP-142): the steps below are
implemented in `.github/workflows/ci.yml` but have NEVER executed on
the current workflow — no CI run has executed on the frozen
candidate `c2ac486` (remote tip is still `0550384`), and no artifact
exists yet. The last executed run, 47818765855 (2026-12-07), ran the
OLD single-job workflow — before the 5-job split (`test` /
`security-audit` / `smoke` / `package-win` / `release-gate`), before
`scripts/verify-package-launch.cjs` was wired into the verifier, and
before the EXE version read-back step and the `SHA256SUMS.txt`
generation step were added. Nothing in this section is "CI-verified"
until a run executes on the current workflow; the push + run is a
parent/coordinator action, after which the run number + artifact SHA
must be recorded here.**

The CI `package-win` job (`windows-latest`) runs, in order:

1. `npm ci` from the lockfile.
2. `npm run build:info` (provenance stamp).
3. `npm run pack:win32` — native Windows pack, no Wine.
4. Packaging verification (PowerShell guards + `node
   scripts/verify-package.cjs` + `node scripts/flip-fuses.mjs
   --check` + the new EXE version read-back step, §4).
5. SHA-256 generation (`dist/SHA256SUMS.txt`).
6. Artifact upload (`penguin-peaks-win32-x64`, 90-day retention).

`scripts/verify-package.cjs` runs `scripts/verify-package-launch.cjs`
against the packaged binary. The launch acceptance drives the
**packaged** `PenguinPeaks.exe` over CDP with real key events and
asserts: boot (title + THREE + canvas), production isolation (no
`window.__game` on the cold boot), renderer initialisation, game-loop
stepping (`G.time` advances), a real Space jump (penguin leaves the
ground), real KeyW movement, save creation (`penguinPeaksSaveV1`,
schema v3), save reload after a full page reload, zero critical
errors across the session, and clean termination (the process exits
on its own after `window.close()` — SIGKILL is a failure).

History: this job has executed on GitHub Actions (run 47818765855 —
regression, architecture, and Windows packaging passed, artifact
uploaded; overall CI was red on the security audit, PP-130, since
resolved by the `@electron/packager` 20.3.1 migration) — but that run
used the OLD single-job workflow, before the 5-job split and before
the launch acceptance was wired in (see the status note at the top
of this section). The Windows launch acceptance in the CURRENT job
has therefore never executed, and it is not the authoritative
Windows check until it does. The Linux probe pack (§15) proves the
same checks on a Linux-built binary — useful, but **not** Windows
proof.

## 3. Clean-machine compatibility

What is known:

- The distribution is a **portable folder** — no installer, no
  admin rights, no registry writes, no dependencies to install.
  Electron 45.6.1 bundles its own Chromium and Node runtime; the
  game needs nothing else on the machine.
- **OS floor: Windows 10 64-bit and up.** Electron 45 provides
  Windows binaries for Windows 10+ only (x64/arm64; 32-bit builds
  were removed). Windows 7/8/8.1 are not supported by the runtime.
  The shipped build is x64.
- **CI is a clean machine, every run — once it runs:** the
  `package-win` job runs on a fresh `windows-latest` GitHub image,
  installs nothing but Node + the lockfile, and the packaged exe
  boots and plays there. That is real clean-image evidence — but it
  is a CI image, not a customer's machine with their drivers,
  antivirus, and overlays. (PP-142: the current `package-win` job
  has never executed — see §2 — so this clean-image evidence does
  not exist yet for the current workflow; the old run 47818765855
  executed the old workflow's Windows packaging step.)
- **Not yet done:** a human clean-machine run (fresh Windows
  install or a machine that has never seen the game): install,
  launch, gameplay, save, fullscreen, scaling, audio. That is
  owner action 2, in the acceptance guide §3.

## 4. EXE version metadata (PP-138)

Stamped by `pack:win32` (`--app-version="1.1.0"`
`--build-version="1.1.0.0"`, `--win32metadata.*`, `--app-copyright`)
with pure-JS `resedit` — no Wine, no rcedit.

| Field | Value |
|---|---|
| FILEVERSION (binary DWORDs) | **1.1.0.0** |
| PRODUCTVERSION (binary DWORDs) | **1.1.0.0** |
| FileVersion / ProductVersion (strings) | `1.1.0.0` (a 3-part `--build-version` stamped string `1.1.0` and failed the CI read-back on run #97, 2026-12-09; `--build-version="1.1.0.0"` fixes FileVersion and the post-pack `fix-exe-version-strings.mjs` step sets ProductVersion — see VERSION_POLICY.md) |
| ProductName | Penguin Peaks |
| FileDescription | Penguin Peaks — 3D platformer |
| CompanyName | Pavithran-R-A |
| LegalCopyright | Copyright (c) 2026 Pavithran-R-A |
| InternalName | PenguinPeaks |

Read-back evidence:

- **Linux probe pack (2026-12-07, WS-SEC2):** `objcopy
  --dump-section .rsrc` on the win32 probe exe read back
  FILEVERSION 1.1.0.0 / PRODUCTVERSION 1.1.0.0 (see
  `PACKAGING_POLICY.md`).
- **CI (this wave, WS-STORE):** the `package-win` job now has a
  dedicated "Read back EXE version metadata (PP-138)" step that
  reads `(Get-Item PenguinPeaks.exe).VersionInfo` on Windows and
  fails the job unless FileVersion and ProductVersion are exactly
  `1.1.0.0` and ProductName is `Penguin Peaks`. The read-back is
  no longer a manual owner step — the owner confirms the step
  passed on the frozen candidate run (OWNER_ACTIONS.md #1).
  **PP-142: this step is implemented but has NOT yet executed on
  any CI run** — the only read-back evidence to date is the Linux
  probe above; the step becomes evidence when the first run on the
  current workflow executes.

## 5. Portable distribution validation

Procedure (also the acceptance guide §3):

1. Download the CI artifact `penguin-peaks-win32-x64` (or the
   release zip built from it).
2. Unzip to any folder — Desktop, a USB stick, a second drive.
3. Run `PenguinPeaks.exe`. No install step, no admin prompt.
4. Play, quit, move the folder elsewhere, run again — the save
   follows the userData folder (`%APPDATA%\Penguin Peaks\`), not
   the exe location, so moving the folder does not move the save.

Verified: the launch acceptance runs the exe from its packaged
location (a standalone folder, not an installed app) — evidenced
by the Linux probe pack; the CI launch acceptance is wired into
the `package-win` job but has not yet executed (PP-142, §2) — and
the Linux probe pack launched the packaged tree standalone the
same way. A portable launch from a *different* folder than the
build folder is covered by the same mechanism (the exe carries no
absolute paths).

## 6. Offline gameplay

The game makes **zero network requests**:

- Source: no `fetch`, no `XMLHttpRequest`, no `WebSocket`, no
  beacon in `app/index.html` or `main.js` (the only match for
  those strings in the source is a code comment explaining why
  `fetch()` cannot work from the bundled page).
- Measured cold load: exactly 2 `file://` requests, both 200, zero
  external hosts (`PERFORMANCE_REPORT.md` §1c).
- No online features exist to go offline: no multiplayer, no
  leaderboard, no cloud save, no update check, no ads, no
  analytics. Pulling the network cable changes nothing.

## 7. Save creation and persistence

- Save key: `penguinPeaksSaveV1`, schema **v3**, in localStorage
  under Electron's userData folder (`%APPDATA%\Penguin Peaks\`
  on Windows; `main.js` logs the path at startup and Settings
  shows it).
- Verified in the launch acceptance (Linux probe pack; the same
  acceptance is wired into the CI `package-win` job, which has not
  yet executed — PP-142, §2): `persist()` writes the save, a full
  page reload finds it present and parsing with schemaVersion 3;
  the smoke test (`tests/live-electron-check.cjs`) asserts the same
  on the repo build.
- Single-instance lock (PP-08): a second launch focuses the
  running window instead of opening a second copy that would see
  an empty save.

## 8. Upgrade testing (v1.0.0 → 1.1.0 save migration)

v1.0.0 wrote **schema v2** saves; v1.1.0 reads schema v3 and
migrates v1/v2 on load, never wiping progress, never migrating a
newer save down.

Evidence (three layers):

1. **Harness** — `tests/test-prod-save-upgrade.js` (in the suite):
   a genuine v2 save (bestZone, lifetimeFish, wins, bestTime,
   achievements, settings, unlockedWorld 3, per-world bests)
   migrates to v3 with all progress kept; a v3 save round-trips.
   v1 migration (schemaVersion-less v1-shaped saves) is covered
   by `tests/test-m2g-save.js` and `test-pp109.js`.
2. **Live** — `scripts/capture-store-screenshots.cjs` (step B)
   seeds a genuine v2 save into the live game's localStorage,
   reloads, and verifies the live game migrates it to v3 with
   progress intact, then verifies `persist()` writes a v3 save.
   Measured 2026-12-08 (`docs/release/steam/screenshots/
   capture-log.json`, `migration` object): on load the in-memory
   save is schemaVersion 3 with bestZone `[8, 6, 0]`, lifetimeFish
   42, unlockedWorld 3 (all progress intact); the stored bytes are
   still the v2 JSON at that point (migration on load is lazy —
   the store is only rewritten on the next persist, which loses
   nothing: a stored v2 re-migrates on every load); after
   `persist()` the stored save is schemaVersion 3 (1,004 bytes).
   Note the lazy-write behaviour honestly: it is by design in
   `SaveStore` (load migrates in memory; persist writes), not a
   defect — but it means a player who never triggers a persist
   after upgrading keeps a v2 file on disk that re-migrates each
   launch, which is correct and lossless.
3. **Owner procedure** (acceptance guide §5): install 1.0.0, play
   two levels, quit; replace the folder with the 1.1.0 build;
   launch; confirm the level select still shows the progress and
   the fish count. If progress is missing, stop — that is a P0
   defect for the correction loop, not a shrug.

## 9. Uninstallation testing (installer-based distributions)

**There is no installer in this release, so there is nothing
installer-specific to test — and no fake installer was built.**
Uninstallation for the portable distribution is:

1. Delete the game folder.
2. Optionally delete the save data at `%APPDATA%\Penguin Peaks\`
   (deleting it deletes progress; the game recreates it fresh on
   next launch).

An installer (NSIS for a standalone installer, or MSIX for the
Microsoft Store — see `store/msix-config.md`) is a **separate
decision** (owner action 14). When an installer exists, its
uninstall test (install → play → uninstall → confirm no files,
no stray processes, save-data behaviour as documented) must be
run and recorded before that installer ships.

## 10. Minimal shipping-file validation

The production asar holds **exactly 6 files** — enforced by an
allowlist in `scripts/verify-package.cjs`, not a denylist (PP-122:
a denylist once missed a ~540-file `node_modules/` subtree):

`main.js`, `package.json`, `build-info.json`, `app/index.html`,
`app/assets/three.min.js`, `THIRD_PARTY_NOTICES.md`.

The verifier also asserts: no loose `resources/app/` ships, the
game file is the real game (>50,000 bytes, contains `Penguin
Peaks` and `window.__game`), build identity matches the candidate
(§13), and the notices file carries the full Three.js MIT text
(§11). Any future file ships only by being added to the allowlist.

## 11. Full license-notice distribution (PP-136)

`THIRD_PARTY_NOTICES.md` ships **inside** the production asar and
carries the full Three.js MIT license text (copyright line +
permission notice) — a `package.json` SPDX field alone is not
sufficient, and the verifier rejects a pack whose notices file
lacks the permission notice. The only third-party code in the
distribution is Three.js r186 (MIT); all game art, levels, music,
and code are original. See `ASSET_LICENSES.md` for the full
licensing record.

## 12. SHA-256 checksums

CI is configured to generate `dist/SHA256SUMS.txt` — one SHA-256
line per packaged file (relative paths) — in the `package-win` job,
and upload it with the artifact. **PP-142: the generation step is
implemented but has not yet executed — no `SHA256SUMS.txt` exists
for the frozen candidate yet.** To verify a download (PowerShell,
once an artifact exists):

```powershell
$expected = Get-Content dist\SHA256SUMS.txt
Get-FileHash -Algorithm SHA256 PenguinPeaks.exe
# compare against the matching line in SHA256SUMS.txt
```

The acceptance guide §2 gives the full file-by-file procedure.
The frozen candidate is identified by the SHA-256 of its
artifact (see §14) — never by a filename or a date alone.

## 13. Build provenance

`build-info.json` is regenerated from the exact commit at
packaging time (`npm run build:info`, PP-58) and ships inside the
asar:

```json
{ "name": "penguin-peaks", "version": "1.1.0",
  "gitSha": "<full 40-hex SHA of the packaged commit>",
  "gitBranch": "release/penguin-peaks-commercial-v1",
  "gitClean": true, "builtAt": "<ISO timestamp>" }
```

The verifier reads it back from the asar and fails the pack if
its version or gitSha does not match the candidate being verified
(a pack claiming version 9.9.9 / gitSha deadbeef fails here).
The documented 1-commit lag (a file cannot contain its own
commit's SHA) applies to the *committed snapshot*; the file
inside a packaged artifact names the packaged commit exactly.

## 14. Downloadable candidate retention

- **No artifact exists yet for the frozen candidate `c2ac486`
  (PP-142, 2026-12-08):** the `package-win` job has never executed
  on the current workflow, so there is currently no downloadable
  candidate at all. The artifact described below is what CI will
  upload on the first run after the push — the run number + artifact
  SHA-256 must be recorded here once that run exists.
- CI uploads the artifact **`penguin-peaks-win32-x64`** (packaged
  tree + `SHA256SUMS.txt` + `build-info.json`) with
  **90-day retention** (`actions/upload-artifact@v4`,
  `if-no-files-found: error`).
- There is **no GitHub Release** yet — publishing one is a
  coordinator/owner decision, not an automatic step. Until then
  the CI artifact is the downloadable candidate.
- The frozen candidate for owner acceptance is the artifact from
  the CI run on the frozen commit; identify it by run number +
  artifact SHA-256 (acceptance guide §2), never by "the latest
  artifact".

## 15. Probe-pack evidence (this wave)

A fresh Linux probe pack was built and verified on this tip
(WS-STORE) with `TMPDIR` on the home volume (`/tmp` tmpfs is
only 512 MB — see `PACKAGING_POLICY.md`):

**Win32 probe pack** (`npm run pack:win32` on Linux — win32
metadata via pure-JS resedit, no Wine):

- Pack: exit 0. Production fuses flipped + read back: RunAsNode /
  NodeOptions / Inspect Disabled, AsarIntegrity Enabled.
- `resources/app.asar` 1,333,765 bytes, 8 entries (6 files +
  `app/`, `app/assets/` dirs) — exactly the shipping set.
  Asar SHA-256:
  `f6ed644512339799dd2c495c4f75a84c5f9d7e7887c358e408977b2d8fdadeac`.
  Exe SHA-256:
  `fb8b34299689abc56147e75b9df399f47d19b41f7f11c2337c78621b39840882`.
  Installed tree: 360 MB.
- `scripts/verify-package.cjs` **static checks: ALL PASS**
  (asar exists, no loose `resources/app/`, 6-file allowlist, real
  game file 457,928 bytes, build identity 1.1.0 / `d022d4113819`,
  notices file carries the full Three.js MIT text).
- EXE metadata read back from the `.rsrc` section (`objcopy
  --dump-section .rsrc`, VS_VERSIONINFO DWORDs parsed):
  FILEVERSION **1.1.0.0**, PRODUCTVERSION **1.1.0.0**; strings
  `1.1.0`, `Penguin Peaks`, `Pavithran-R-A`,
  `Copyright (c) 2026 Pavithran-R-A`.
- Launch acceptance on the win32 pack **cannot run on Linux** —
  the packaged binary is `PenguinPeaks.exe` and there is no Wine
  here. The first attempt failed with the misleading "packaged
  binary not found" message (the launcher looked for a Linux
  `PenguinPeaks` binary); WS-STORE fixed the message in
  `scripts/verify-package-launch.cjs` to report the platform
  mismatch plainly. The win32 launch acceptance runs on Windows
  CI, where it is authoritative.

**Linux probe pack** (same `pack:win32` flags with
`--platform=linux`, WS-FIX6 precedent — the only pack that can
actually launch on this VM):

- Pack: exit 0. `resources/app.asar` 1,333,765 bytes (same size as
  the win32 asar; SHA differs only because `build-info.json`'s
  `builtAt` timestamp differs between the two pack runs:
  `83d0d2cd857f3f6ad31bc1cc9b3c1cf34da1bd481e0e5db9a56db4f8adf42101`).
- `scripts/verify-package.cjs`: **PACKAGE VERIFICATION PASSED** —
  static checks all green (6-file allowlist, build identity 1.1.0 /
  `d022d4113819`, notices file) **plus packaged launch acceptance
  10/10 green**: boot, production isolation, renderer init, game
  loop steps, real Space jump, real KeyW movement, save creation
  (v3), save reload, zero critical errors, clean termination.
  Evidence: `tests/evidence/verify-package-launch.json`.

**This is a Linux probe only — it does NOT verify Windows
execution.** The Windows CI run remains the authoritative Windows
build + boot check.
