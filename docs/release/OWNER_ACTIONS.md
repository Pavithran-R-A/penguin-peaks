# Penguin Peaks — Owner-Only Actions

These items can ONLY be done by the owner (or with the owner's explicit approval).
Nothing here is a routine engineering decision — do not re-ask the owner about anything else.

1. **Wine install approval** — to stamp FileVersion metadata into the Windows exe. `wine64` 9.0 is available in Ubuntu noble/universe; the install confirmation timed out on 2026-11-27 and was not retried. Without this, the packaged exe ships with no version metadata. (STATUS.md open item 1.)
2. **Real Windows execution** — run the packaged Windows exe on a real Windows machine: install, launch, gameplay, save persistence, upgrade install, uninstall/reinstall, fullscreen, scaling, keyboard/mouse, audio. Linux Electron evidence is NOT Windows evidence.
3. **Human playtest** — play the game yourself for fun/feel: movement, difficulty, readability, entertainment. Automated tests cannot judge game feel.
4. **Phone touch tap** — on a real phone, tap the forward control and confirm Pebbles moves; test multitouch movement + jump, jump release, dash/slide, pointer cancellation. Earlier observation: touch controls looked broken at phone width (forward tap did not move Pebbles). Needs a human tap to confirm.
5. **Real gamepad** — physical Xbox-compatible controller: gameplay + full menu navigation.
6. **Sound by ear** — listen to music, ambience, SFX on real hardware; confirm mute/volume balance.
7. **60 FPS feel** — on hardware-accelerated Windows, confirm smooth gameplay.
8. **Steam partner account** — Steam depot/upload and store submission need the owner's Steam partner account. No Steamworks claims until verified.
9. **Microsoft Store / Partner Center** — package identity, signing, and submission need the owner's Partner Center account.
10. **Final publish/submit approval** — no store submission without explicit owner approval.

## What is NOT owner-only (coordinator decides)

All game-design decisions, defect fixes, tuning, architecture, art direction, test strategy, release-branch commits, and candidate builds. Do not pause the mission waiting on the owner for any of these.
