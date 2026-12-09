# Penguin Peaks — Owner-Only Actions

These items can ONLY be done by the owner (or with the owner's explicit approval).
Nothing here is a routine engineering decision — do not re-ask the owner about anything else.

1. **Verify exe version stamping on the CI artifact** — Windows CI
   (`windows-latest`) runs `pack:win32` natively and stamps
   FileVersion/ProductVersion via `--app-version` / `--build-version`
   (PP-138, pure-JS resedit — no Wine install is needed; the old Wine
   route is obsolete). Since WS-STORE (2026-12-08) the `package-win`
   job has a dedicated read-back step that fails the job unless the
   artifact's FileVersion/ProductVersion are exactly `1.1.0.0` — so
   this action is now: confirm that step passed on the frozen
   candidate run (and spot-check Properties → Details on the
   downloaded exe, §2 of the acceptance guide). History: installing
   Wine was the route before @electron/packager v20 made stamping
   Wine-free; the 2026-11-27 install confirmation timed out and was
   never retried — it no longer needs to be. (STATUS.md open item 1.)
2. **Real Windows execution** — run the packaged Windows exe on a real Windows machine: install, launch, gameplay, save persistence, upgrade install, uninstall/reinstall, fullscreen, scaling, keyboard/mouse, audio. Linux Electron evidence is NOT Windows evidence.
3. **Human playtest** — play the game yourself for fun/feel: movement, difficulty, readability, entertainment. Automated tests cannot judge game feel.
4. **Phone touch tap** — on a real phone, tap the forward control and confirm Pebbles moves; test multitouch movement + jump, jump release, dash/slide, pointer cancellation. Earlier observation: touch controls looked broken at phone width (forward tap did not move Pebbles). Needs a human tap to confirm.
5. **Real gamepad** — physical Xbox-compatible controller: gameplay + full menu navigation.
6. **Sound by ear** — listen to music, ambience, SFX on real hardware; confirm mute/volume balance.
7. **60 FPS feel** — on hardware-accelerated Windows, confirm smooth gameplay.
8. **Steam partner account** — Steam depot/upload and store submission need the owner's Steam partner account. No Steamworks claims until verified.
9. **Microsoft Store / Partner Center** — package identity, signing, and submission need the owner's Partner Center account.
10. **Final publish/submit approval** — no store submission without explicit owner approval.
11. **Application icon art (PP-138)** — no `.ico` exists in the repo and no placeholder art has been generated. Supply real production icon art (`.ico`, owner/designer decision); once it exists it is passed to the packager with `--icon` and verified in the artifact. Until then the Windows pack ships Electron's default icon — admitted in `docs/release/RELEASE_CHECKLIST.md`, not hidden.
12. **Steam app creation, Direct fee, and upload** — Steamworks onboarding (paperwork, identity, tax, bank — Valve states 15–30 days), the **$100 USD Steam Direct fee per app** (non-refundable, recoupable after $1,000 Adjusted Gross Revenue; not payable with Steam Wallet), the 21–30 day waiting period, filling the real app/depot IDs into `docs/release/steam/app_build.vdf` + `depot_build.vdf`, and the SteamPipe upload + Steam-client launch check. Full checklist: `docs/release/steam/owner-upload-checklist.md`. No app ID exists yet and none was invented.
13. **Microsoft Partner Center identity + MSIX validation** — Partner Center enrolment (registration fee set by Microsoft — confirm the current amount there), reserving the app name, copying the assigned package Name / Publisher ID into `docs/release/store/AppxManifest.xml` (never invented), publishing the privacy policy, completing the IARC questionnaire, building the `.msix` from the frozen candidate artifact, running WACK, and install-testing it on a real Windows machine (including the save-location checks in `docs/release/store/save-location-compatibility.md`). Full checklist: `docs/release/store/owner-checklist.md`. Do not claim Microsoft certification until Microsoft has certified the package.
14. **Installer decision (only if a non-Store installer is wanted)** — the release is a portable folder; there is no installer. If the owner wants a standalone Windows installer (e.g. NSIS) in addition to the Store MSIX, that is a separate decision + engineering task, including install/uninstall testing. No fake installer was built for this wave.
15. **Age-rating questionnaire confirmation** — review the drafted answers in `docs/release/store/age-rating-prep.md` + `docs/release/steam/content-survey-and-ai-disclosure.md` and confirm them when completing the questionnaires in Partner Center / Steamworks. The rating is assigned by IARC/ESRB/PEGI, not chosen here.
16. **Capsule / library / trailer art approval** — supply real production art per `docs/release/steam/artwork-specs.md` + `docs/release/store/assets-spec.md` (capsule, header, library, hero, tiles, splash) and record the trailer per `docs/release/steam/trailer-plan.md` on real hardware. No placeholder art was generated; do not ship the page with stand-ins.
17. **System-requirements hardware sign-off** — confirm the minimum / recommended requirements in `docs/release/steam/system-requirements.md` against real hardware measurements (owner action 7 feeds this: the VM software-rendering floor is labelled as such and is not a hardware claim). CPU / RAM / GPU figures marked TBD-owner there stay TBD until the owner measures or approves them.
18. **AI-content disclosure final sign-off (PP-143 / M2, AUDIT-B)** — the Steam AI-content disclosure in `docs/release/steam/content-survey-and-ai-disclosure.md` was re-worded by WS-FIX8 (2026-12-08) to disclose plainly that the level data and code were produced with AI assistance under the owner's direction, and that no generative-AI image/audio assets ship (art is procedural geometry, music/SFX are oscillator-synthesized in code). The re-wording is done; **final sign-off before submission is the owner's** (owner/legal review): confirm the wording is the accurate Steamworks answer, since whether agent-authored level data counts as "AI-generated content" for Steam's disclosure is a judgment call.
19. **Real-OS lifecycle failure injection (PP-151)** — the main-process recovery handlers (renderer crash reload cap, unresponsive reload-or-wait, startup-failure recovery dialog, `lifecycle.log` diagnostics) are implemented and statically pinned by `tests/test-pp151.js`, but the failure paths themselves cannot be exercised headlessly in this VM: on a real Windows machine, force a renderer crash (e.g. kill the renderer process / exhaust GPU memory) and an unresponsive window, and confirm (a) the game reloads the window up to twice and then shows the recovery instructions instead of looping, (b) the instructions name the software-rendering mode and the save location, and (c) the save at `%APPDATA%\Penguin Peaks\` is untouched by every recovery path. Linux Electron evidence is NOT Windows evidence for these paths.

## What is NOT owner-only (coordinator decides)

All game-design decisions, defect fixes, tuning, architecture, art direction, test strategy, release-branch commits, and candidate builds. Do not pause the mission waiting on the owner for any of these.
