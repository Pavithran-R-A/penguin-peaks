# Penguin Peaks — Languages, controller, accessibility

**Version:** 1.1.0. Every declaration below matches the implemented
game. Nothing is claimed from a plan.

## Languages

| Item | Status |
|---|---|
| Interface | **English only** |
| Subtitles / in-game text | **English only** (tutorial cards, level names, menus) |
| Audio | No voice acting — music and sound effects only, so there is nothing to localise in audio |
| Language selection | None — the game has no i18n system |

Do not list any other language on either store until a translation
exists and has been verified in-game. Adding a language is a
localisation task, not a listing edit.

## Controller support

| Item | Status |
|---|---|
| Keyboard | **Fully supported and verified** — WASD/arrows to move, Space to jump, Shift to dash, C to slide, Esc/P to pause. Keys are remappable in Settings (conflict-checked, PP-16). Real keyboard input is exercised by the CI launch acceptance on every Windows build. |
| Gamepad (Xbox-compatible) | **Implemented, NOT verified on real hardware.** The game reads the standard Gamepad API: left stick moves, A jumps, X dashes, Y slides, Start pauses; menus support D-pad navigation with a visible focus ring (PP-22). No physical controller has ever been tested against this build — see owner action 5. |
| Steam Input API | **Not integrated, not claimed.** |
| Steam Deck | **Not claimed.** No Deck verification exists. |
| Touch (phone) | The web-demo layout has coarse-pointer touch buttons, but the shipped product is a Windows desktop game. Phone touch is NOT a supported platform for this release; the earlier observation that touch controls looked broken at phone width is recorded in owner action 4 (human tap test) for the web demo only, and no touch claim appears on either store. |

Steamworks setting to use: **Partial Controller Support** — with the
note "Xbox-compatible controller supported in-game; verified on
keyboard, controller playtesting on physical hardware pending." Do
not select "Full Controller Support" until a physical controller has
passed the owner acceptance playtest (guide §7).

## Accessibility (implemented)

- **Remappable keys** — every action can be rebound in Settings, with
  conflict detection.
- **Reduce screen shake** and **reduce flashing** toggles in Settings.
- **Volume controls** — separate music / SFX volume + mute.
- **Quality settings** — High / Low quality + render scale, for
  weaker machines.
- **No time pressure by default** — medal times are optional goals;
  the campaign can be finished at any pace. No fail state forces a
  restart of the game (a fall costs a heart; checkpoints save place).
- **Text** — in-game text is 12px minimum (per the design doc); HUD
  text is large and high-contrast against the sky.
- **Colour** — fish, flags, and hazards are distinguished by shape
  and position as well as colour (fish bob and sparkle; spikes are
  triangular; the goal is a flag), but there is no dedicated
  colour-blind mode — do not claim one.
- **No required audio** — all information is visual; music and SFX
  can be muted entirely with no gameplay loss.

## Accessibility (NOT implemented — do not claim)

- No screen-reader support, no subtitle/caption system (no voice to
  caption), no colour-blind mode, no one-handed control scheme, no
  difficulty setting (the campaign difficulty is fixed; medals are
  the optional challenge).
