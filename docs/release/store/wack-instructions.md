# Penguin Peaks — Windows App Certification Kit (WACK) instructions

**Version:** 1.1.0. WACK is the local pre-certification check for
Store packages. **Passing WACK locally is NOT Microsoft
certification** — the Store runs its own certification after
submission, and only Microsoft certifies the package. Do not claim
certification from a WACK run.

## What WACK is

The Windows App Certification Kit (`appcert.exe`, part of the
Windows SDK) runs a battery of checks against an `.msix` package:
package sanity, manifest validity, file usage, launch and
responsiveness, and (for desktop-bridge apps) the Win32-specific
checks. It produces a pass/fail report per check.

## How to run it (owner, on Windows, once the .msix exists)

1. Install the **Windows SDK** (includes the App Certification Kit)
   on a Windows 10/11 machine.
2. Build the `.msix` per `msix-config.md` (Route A or B) and install
   it (or leave it unpackaged — WACK can test an installed app).
3. Run the **Windows App Cert Kit** from the Start menu, or from a
   command prompt:
   ```cmd
   appcert.exe test -appxpackagepath PenguinPeaks_1.1.0.0_x64.msix -reportoutputpath wack-report.xml
   ```
4. Open the report. Every failure must be investigated and fixed —
   do not submit a package with known WACK failures and hope the
   Store passes it.

## Checks available locally (what WACK covers for this app)

| Check area | What it means for Penguin Peaks |
|---|---|
| Package sanity / manifest | `AppxManifest.xml` parses, Identity/Version/Architecture are valid, referenced `Assets\` files exist |
| App launch | The app launches from its tile and reaches the title screen without crashing |
| App responsiveness | The app responds to input shortly after launch (no hang on the title screen) |
| File usage | The package does not write outside its allowed locations (the game writes only its userData save folder) |
| Win32 / desktop-bridge checks | The `runFullTrust` entry point is valid; the exe launches under the container |
| Performance (informational) | Launch time and suspend/resume behaviour — informational for this game, which has no suspend contract |

## Checks WACK does NOT cover (do not mistake a WACK pass for these)

- **Gameplay correctness** — WACK never plays the game. The
  acceptance guide (`../OWNER_ACCEPTANCE_GUIDE.md`) is the gameplay
  check.
- **Save migration / MSIX container behaviour** — test manually per
  `save-location-compatibility.md`.
- **Store policy review** — content, descriptions, screenshots, and
  age rating are reviewed separately by Microsoft after submission.
- **Hardware performance** — WACK does not measure FPS.

## If WACK fails

- **Manifest/asset failure:** fix the manifest or supply the
  missing asset, rebuild the `.msix`, re-run WACK.
- **Launch failure:** reproduce the launch failure from the
  portable build first — if the portable build also fails, it is a
  game bug for the autonomous correction loop; if only the MSIX
  fails, it is a packaging/container issue (capabilities, entry
  point, file paths).
- **File-usage failure:** the game must only write its save under
  userData. If WACK reports another write, that is a defect to fix
  — do not add a capability to excuse it without coordinator review.
