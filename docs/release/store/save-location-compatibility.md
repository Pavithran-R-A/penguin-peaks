# Penguin Peaks — Save-location compatibility (MSIX)

**Version:** 1.1.0. What the game does today, what changes under
MSIX, and what must be tested before submission.

## How saves work today (portable / Steam builds)

- The game stores its save in `window.localStorage` under the key
  `penguinPeaksSaveV1` (schema v3).
- In Electron, localStorage lives under the app's **userData**
  folder: `%APPDATA%\Penguin Peaks\` on Windows
  (`main.js` logs the path at startup; the Settings panel shows it).
- Saves are **origin-scoped**: the page loads from `file://` inside
  `resources/app.asar`, so the storage belongs to that `file://`
  origin (see `../PP135_PROTOCOL_MIGRATION_PLAN.md`).

## What changes under MSIX

- The app still loads from `file://` inside its asar — **the
  origin does not change**, so the localStorage key and schema are
  unaffected by the packaging format.
- The userData folder is **redirected by the MSIX container**:
  file writes the app makes under `%APPDATA%` land in the
  package's `LocalCache` area
  (`%LOCALAPPDATA%\Packages\<PackageFamilyName>\LocalCache\…`)
  instead of the plain `%APPDATA%\Penguin Peaks\` folder. The game
  does not need a code change for this — Electron resolves
  `app.getPath('userData')` inside the container automatically —
  but the **visible path the player sees changes**, and a save made
  in the portable build does **not** automatically appear in the
  Store build (different userData location).
- Uninstalling the Store app removes the containerised save data
  with it. A player moving from the portable build to the Store
  build must copy their save folder manually (procedure in the
  acceptance guide §5) or start fresh.

## PP-135 consideration (do not ignore)

The planned future hardening — moving the game off `file://` onto a
custom `penguin-peaks://` protocol — **changes the localStorage
origin**, and a page on the new origin cannot read storage written
by the `file://` origin. That migration is deliberately NOT shipped
in 1.1.0 (`PP135_PROTOCOL_MIGRATION_PLAN.md`): it needs an explicit
save-migration step or every existing player's progress is orphaned.
The MSIX submission does not trigger it (the origin stays
`file://`), but **no protocol change may ever ship in a Store
update without the PP-135 migration work landing in the same
release**.

## Must be tested on the first MSIX install (owner action 13/14)

1. Install the `.msix`, launch, play World 1, quit, relaunch —
   progress is still there (proves containerised userData works).
2. Confirm the save path shown in Settings is the container path.
3. Upgrade test: install MSIX 1.1.0 over a portable 1.0.0 save is
   NOT expected to carry progress over (different userData) —
   confirm the game starts cleanly with no save rather than
   crashing, and document the manual copy procedure for players
   who want their progress.
4. Uninstall → reinstall: the save is gone (expected); the game
   starts fresh with no error.
