# Penguin Peaks — Steam launch configuration

**Version:** 1.1.0 · **Platform:** Windows x64 only.

## Launch option (the only one)

| Field | Value |
|---|---|
| Executable | `PenguinPeaks.exe` (in the depot root) |
| Arguments | none |
| Working directory | the depot root (where `PenguinPeaks.exe` sits) |
| Launch type | Default (no Steam overlay interaction required) |

There is exactly one launch option. No alternate executables, no
command-line modes, no launcher. The game opens straight into the
title screen at 1280×720 (resizable; fullscreen toggle in Settings).

## What the launch does

1. Electron 45.6.1 starts, loads the bundled `app/index.html` from
   `resources/app.asar` — local files only, no network, no login.
2. The title screen appears. No account, no launcher, no update check.
3. Saves live in the app's userData folder
   (`%APPDATA%\Penguin Peaks\` on Windows) under the localStorage key
   `penguinPeaksSaveV1` (schema v3). There is no Steam Cloud — a
   player's progress stays on that machine. This is stated on the
   store page, not hidden.

## Verified behaviour behind this configuration

- The packaged binary boots, initialises the renderer, moves under
  real keyboard input, creates and reloads a save, and exits cleanly
  — verified by `scripts/verify-package-launch.cjs` on the Linux probe
  pack; the CI `package-win` job is configured to run the same checks
  on every Windows build and has not executed yet (PP-142).
- Single-instance lock: a second launch focuses the running window
  instead of opening a second copy (`main.js`, PP-08).
- The game never opens external links or new windows
  (`setWindowOpenHandler` denies, `will-navigate` is blocked).

## Not configured (deliberately)

- **Steam Input API:** not integrated. The game reads the standard
  Gamepad API directly; Steam Input is not claimed.
- **Steam Cloud:** not configured — local saves only.
- **Steam achievements / leaderboards:** not implemented.
- **Command-line launch options:** none. The game takes no arguments;
  the `PP_*` environment variables in the repo are test/compatibility
  switches, not customer launch options.
