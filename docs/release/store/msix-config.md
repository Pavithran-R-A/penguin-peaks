# Penguin Peaks — MSIX packaging configuration

**Version:** 1.1.0 → MSIX `1.1.0.0` · **Architecture:** x64 only.

## Input: the CI Windows artifact, unchanged

The MSIX input is the packaged Windows tree from CI
(`dist/PenguinPeaks-win32-x64/` — the `penguin-peaks-win32-x64`
artifact), exactly as built and verified:

- `PenguinPeaks.exe` — Electron 45.6.1, version-stamped 1.1.0.0,
  production fuses flipped and read back.
- `resources/app.asar` — the 6-file shipping set (see
  `scripts/verify-package.cjs`).
- The Electron runtime files the packager ships alongside it.

Do not rebuild the game for MSIX. The MSIX wraps the artifact; it
does not recompile anything. If the artifact changes, the MSIX is
rebuilt from the new artifact and re-verified.

## Route A (recommended first attempt): MSIX Packaging Tool

1. On a Windows machine, install the **MSIX Packaging Tool** (free,
   Microsoft Store).
2. Create a new package from the installed app: point it at the
   unpacked `PenguinPeaks-win32-x64` tree (or install the portable
   folder first, then capture it).
3. Fill the identity from Partner Center (Name, Publisher, Version
   `1.1.0.0`, x64) — copy them exactly; see `AppxManifest.xml`.
4. Set the entry point to `PenguinPeaks.exe`, display name
   "Penguin Peaks".
5. Add the capabilities: `runFullTrust` (required — desktop bridge).
6. Build the `.msix`. Do **not** sign it with a purchased
   certificate at this stage: for the Store, Microsoft signs the
   package after submission. For local install testing only, the
   owner may sign with a self-signed test certificate (owner
   decision; never buy a certificate for this step).

## Route B: makeappx.exe (command line, reproducible)

From a Windows machine with the Windows SDK installed, with the
packaged tree + `AppxManifest.xml` + `Assets\` in a staging folder:

```cmd
:: 1. Validate the manifest
makeappx.exe validate /p PenguinPeaks.msix

:: 2. Pack (staging folder contains AppxManifest.xml at its root,
::    PenguinPeaks.exe + resources\ + Assets\ beneath it)
makeappx.exe pack /d staging /p PenguinPeaks_1.1.0.0_x64.msix

:: 3. For LOCAL testing only: sign with a self-signed test cert
::    (Store submission does not use this — Microsoft signs it)
signtool.exe sign /fd SHA256 /a /f test-cert.pfx PenguinPeaks_1.1.0.0_x64.msix
```

## Installation and update behaviour

- **Install:** double-click the `.msix` (or install from the
  Store). No admin rights are needed for a Store install; a
  sideloaded install may prompt. The app lands in
  `%ProgramFiles%\WindowsApps\` under its package family.
- **First launch:** identical to the portable build — title screen,
  no login, no download.
- **Updates:** the Store delivers updates automatically; the
  version in the manifest (`1.1.0.0`, then `1.1.1.0`, …) is what
  the Store compares. A sideloaded update requires a package with
  a higher version and the same identity.
- **Uninstall:** Settings → Apps → Penguin Peaks → Uninstall, or
  right-click the tile. Uninstall removes the app files; save data
  under the package's LocalCache is removed with it unless the
  user backs it up first (see `save-location-compatibility.md`).
- **Repair / reset:** the Store's repair/reset options re-install
  the package; saves are local and are not restored by a repair.

## What is NOT done here

- No `.msix` file was built (no Windows machine, no Partner Center
  identity — both are owner-side). The configuration above is
  complete and ready to execute once the identity exists.
- No signing certificate was purchased or created.
- No Store submission was made.
