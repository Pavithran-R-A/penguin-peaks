# Penguin Peaks — Reviewer instructions (Steam)

**Version:** 1.1.0 · **For:** the Steam review team, and any external
reviewer. Keep this file with the build submission.

## What this is

Penguin Peaks is a single-player 3D platformer for Windows. Pebbles
the penguin collects fish and reaches the flag across 24 levels in 8
worlds. There is no account, no login, no online component, and no
purchase inside the game — the reviewer needs nothing but the
downloaded build.

## Installing and launching

1. Download the build (SteamPipe depot, or the CI artifact
   `penguin-peaks-win32-x64` for a pre-Steam review).
2. Unzip anywhere and run `PenguinPeaks.exe`. No installer, no admin
   rights, no dependencies to install.
3. The title screen appears. Click **▶ Start Adventure** (or press Enter).

## Controls (keyboard)

- **WASD / Arrow keys** — move
- **Space** — jump (press again mid-air for the double jump, once
  unlocked in World 2)
- **Shift** — dash (taught in World 3)
- **C** — slide
- **Esc / P** — pause · **M** — mute

A controller (Xbox-compatible) also works: left stick to move,
A to jump, X to dash, Y to slide, Start to pause. Keys can be
remapped in Settings.

## What to verify (a 20-minute pass)

1. **First five minutes:** World 1, Level 1 — move, jump the
   stepping stones, collect 8 fish, reach the checkpoint flag.
   The tutorial card explains every move as it is introduced.
2. **Progression:** completing a level unlocks the next; worlds
   unlock in order. The level select shows medals and best times.
3. **A later world:** play through Worlds 1–3 first, then open
   World 4 (Crystal Caverns) from the level select — slippery ice
   and a collapsing bridge — or World 6 (Aurora Isles). (On a fresh
   profile Worlds 2–8 are locked until earned, so a reviewer cannot
   open World 4 first; use an unlocked review save if one is
   provided.)
4. **Save:** quit from the pause menu, relaunch — progress,
   collected fish, and unlocked worlds are still there.
5. **Settings:** change quality, volume, and a key binding; all
   three persist across a relaunch.

## What is NOT in the build (so the reviewer does not look for it)

- No Steam achievements, Steam Cloud, or Steam Input — none are
  implemented and none are advertised.
- No multiplayer, no online features, no in-app purchases.
- No account or login of any kind.

## If something goes wrong

- The game writes no log file by default. Please note the Windows
  version, the level/world, and the exact steps — the developer
  reproduces from that.
- Known limitations (stated on the store page): controller support
  is implemented but physical-controller verification is pending;
  performance on low-end hardware is not yet formally measured —
  the Quality setting in Settings is the mitigation.
