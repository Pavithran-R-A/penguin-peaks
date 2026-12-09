# Penguin Peaks — Release notes, v1.1.0

**Version:** 1.1.0 · **Branch:** `release/penguin-peaks-commercial-v1`
**Electron:** 45.6.1 · **Campaign:** 8 worlds, 24 levels, 207 fish.

## What is in v1.1.0

- **The complete campaign** — 24 individually designed levels across 8 worlds
  (Sunset Shallows, Crab Crossing, Flag Peak, Crystal Caverns,
  Blizzard Ridge, Aurora Isles, Frozen Kingdom, The Last Summit),
  207 collectible fish including hidden secret fish.
- **Full moveset** — jump, double jump, dash, and slide, each taught
  in play; jump, double-jump and dash are required to finish.
- **Medals and records** — gold / silver / bronze par times on every
  level, per-level best runs, and a campaign best time.
- **In-game achievements** — milestones earned by playing. No purchases, no loot boxes.
- **Checkpoints, hearts, and forgiving restarts** throughout.
- **Remappable keyboard controls**, Xbox-compatible controller
  support in-game, quality / volume / reduce-shake / reduce-flash
  settings.
- **Fully offline** — no account, no internet, no analytics. Saves
  live on the player's machine.

## What changed since v1.0.0

- Campaign completed from 3 worlds to the full 8 worlds / 24 levels.
- Save format v2 → v3 (per-level records, cosmetics, best runs).
  **Existing v1.0.0 saves migrate automatically** — progress,
  collected fish, and unlocked worlds are kept (verified by
  `tests/test-prod-save-upgrade.js` and by a live migration probe,
  see `../WINDOWS_DISTRIBUTION.md` §8). A newer save is never
  overwritten by an older build.
- Campaign-completion and world-completion rules hardened (a
  campaign win now requires every mandatory level genuinely
  complete; no skipping ahead to victory).
- Competitive records protected (backtracking medal-time exploit
  closed; interrupted simulations cannot produce records).
- Windows packaging hardened: minimal 6-file asar, production
  fuses, version-stamped executable (1.1.0.0), full third-party
  license notices shipped in the package.
- Security: packaging moved to maintained `@electron/packager`
  20.3.1 (the old extract-zip advisories are gone from the tree).

## Known limitations (stated plainly)

- **Application icon:** the Windows build currently ships
  Electron's default icon. Real icon art is in production (owner
  action 11).
- **Controller:** in-game support is implemented, but no physical
  controller has been tested against this build yet (owner
  action 5).
- **Performance on real hardware:** 60 fps on hardware-accelerated
  Windows is not yet measured (owner action 7). The Quality
  setting covers weaker machines in the meantime.
- **Phone touch:** this release is a Windows desktop game. Touch
  controls exist in the web demo only and are not part of this
  release.
