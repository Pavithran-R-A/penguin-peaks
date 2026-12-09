# Penguin Peaks — Owner Acceptance Guide

**Version:** 1.1.0 · **Branch:** `release/penguin-peaks-commercial-v1`
**Prepared:** 2026-12-08 (WS-STORE)

This is the **one** consolidated owner acceptance guide (brief §14).
Do everything in it in order, on a real Windows machine. Nothing
here needs another prompt, another document, or another meeting —
and every defect you find goes into the autonomous correction loop
(§12), it does not sit in a chat message.

**What "acceptance" means:** you are the only person who can say
the game is fun, runs well on real hardware, and is ready for
customers. Automated tests cannot do that. Your job is to play it
like a customer and report what you find, good and bad.

## 0. Before you start — what you need

- A Windows 10 or 11 PC, 64-bit (the game is x64 only).
- About 2–3 hours for the full pass (the campaign playtest is the
  long part; §6 can be split across sessions — the save persists).
- Optionally: an Xbox-compatible controller, and a phone (for the
  touch check, §8 — web demo only).
- Nothing to install first. No Steam, no Partner Center, no account.

## 1. What you are accepting

- **The game:** Penguin Peaks v1.1.0 — Pebbles the penguin, 24
  levels across 8 worlds, 207 fish, jump / double-jump / dash /
  slide, medals, achievements.
- **The build:** the frozen candidate — the CI artifact from the
  frozen commit (see §2). Do not accept a different build than the
  one you tested. **No such artifact exists yet (PP-142):** the
  frozen candidate has not been pushed and no CI run has executed
  on the current workflow — see the status note at the top of §2
  before attempting the download steps there.
- **What is NOT in this release:** no installer (portable folder);
  no application icon art yet (the exe shows Electron's default
  icon — known, owner action 11); no Steam features (achievements,
  Cloud, Input, Deck); no multiplayer; no in-app purchases.

## 2. Exact build download + SHA-256 verification

**STATUS (2026-12-09, WS-PP154 / PP-142): NO ARTIFACT EXISTS YET
for the frozen candidate — this section is NOT currently
executable.** The frozen candidate `3477abf5cf9ed1c0aca727d87e90b2336c712c3b` has not been pushed
(remote tip is `91d9d60`) and no CI run has executed for it; the
last executed run, #97 (2026-12-09, tip `91d9d60`), ran the current
5-job workflow: security-audit + smoke PASSED, package-win FAILED
on the PP-138 EXE version read-back and test FAILED 144/145 on pp154
— this wave fixes both, and the
run produced no artifact. Suite **145/145** test files ALL GREEN in ONE clean run on the fix content (see RELEASE_CHECKLIST.md). The NEW6 wave (PP-146..PP-153) is recorded in TEST_MATRIX §2t and CHANGELOG. There is no
GitHub Actions run for the frozen candidate commit and no
`penguin-peaks-win32-x64` artifact to download. **Do not attempt
steps 1–2 below until the coordinator gives you a real run link
for the frozen candidate; once that run exists, the steps below
apply verbatim.** (The push + run is a parent/coordinator action;
the run number + artifact SHA must then be recorded in
`WINDOWS_DISTRIBUTION.md` §2/§14.)

1. Go to the GitHub Actions run for the frozen candidate commit
   (the coordinator gives you the run link — it looks like
   `github.com/Pavithran-R-A/penguin-peaks/actions/runs/<number>`).
2. Download the artifact **`penguin-peaks-win32-x64`**. It contains
   the packaged game folder, `SHA256SUMS.txt`, and `build-info.json`.
3. Confirm the candidate identity: open `build-info.json` and check
   `version` is `1.1.0` and `gitSha` matches the frozen commit SHA
   the coordinator gave you (40 hex characters — compare the whole
   string, not the first few).
4. Verify the checksums (PowerShell, in the folder holding the
   artifact):

   ```powershell
   # one file, quick check:
   (Get-FileHash -Algorithm SHA256 .\PenguinPeaks-win32-x64\PenguinPeaks.exe).Hash
   # then compare with the matching line in SHA256SUMS.txt

   # every file, full check:
   $ok = $true
   Get-Content .\SHA256SUMS.txt | ForEach-Object {
     $hash, $rel = $_ -split '\s+', 2
     $actual = (Get-FileHash -Algorithm SHA256 (Join-Path .\PenguinPeaks-win32-x64 $rel)).Hash.ToLower()
     if ($actual -ne $hash) { "MISMATCH: $rel"; $ok = $false }
   }
   if ($ok) { "ALL CHECKSUMS MATCH" }
   ```

   **If any checksum mismatches, stop.** Do not play that build.
   Re-download; if it still mismatches, report it (§12) — the
   artifact is corrupt or tampered with.
5. Confirm the exe metadata: right-click `PenguinPeaks.exe` →
   Properties → Details. **File version and Product version must
   read `1.1.0.0`**, Product name `Penguin Peaks`, Copyright
   `Copyright (c) 2026 Pavithran-R-A`. (CI is configured to assert
   this on every build — see `WINDOWS_DISTRIBUTION.md` §4 — but
   that step has not yet executed on any run; until the first run,
   the read-back evidence is the Linux probe only, PP-142.)

## 3. Windows installation / portable launch

There is no installer. The game is a portable folder:

1. Unzip the artifact anywhere (Desktop is fine).
2. Double-click `PenguinPeaks.exe`.
3. The title screen appears — no login, no setup, no download.
   First launch should take seconds, not minutes.

**First-launch checklist** (tick each one):

- [ ] Title screen appears, with the game title and menu.
- [ ] No Windows SmartScreen / antivirus block that prevents
      launch (a first-run SmartScreen prompt on an unsigned exe is
      expected — click "More info" → "Run anyway" — and **note it**;
      the Store build will be signed by Microsoft).
- [ ] The window opens at 1280×720 and can be resized.
- [ ] Fullscreen toggle in Settings works.
- [ ] No black screen, no crash, no error dialog.

Then, still on this machine: move the game folder to a different
location (another folder, another drive) and launch it again — it
must work identically. That is the portable check.

## 4. Save and reopen test

1. Click **▶ Start Adventure**, play World 1 Level 1 for a minute, collect
   at least 3 fish.
2. Pause (Esc) → quit to the title screen → close the game window
   (the process must exit on its own; check Task Manager shows no
   `PenguinPeaks.exe` left running).
3. Relaunch. Your progress must still be there: the level select
   shows World 1 progress and your fish count.
4. Play one more level, quit the same way, relaunch again —
   progress still there.

**Where the save lives:** `%APPDATA%\Penguin Peaks\` (type that
into the File Explorer address bar). You will see the app's data
there. Do not delete it unless you want to start over.

## 5. Upgrade test (only if you have a v1.0.0 save)

If you played v1.0.0 on this machine:

1. With the **1.1.0** build, launch the game.
2. The level select must still show your v1.0.0 progress (levels
   unlocked, fish collected). v1.0.0 saves migrate automatically.
3. Play one level and quit — the save must still load afterwards.

If your v1.0.0 progress is **missing**, stop and report it (§12) —
that is a P0 defect, not a minor bug. (If you never played v1.0.0,
skip this section — the migration is also verified by automated
tests and a live probe; see `WINDOWS_DISTRIBUTION.md` §8.)

## 6. Full campaign playtest

Play the campaign as a customer would, in order, from World 1.
You do not have to finish all 24 levels in one sitting — the save
persists — but the acceptance is not complete until every world
has been played.

- **World 1 (Sunset Shallows):** does the game teach you to move
  and jump without you having to guess? Is the first five minutes
  fun?
- **World 2 (Crab Crossing):** double jump, moving platforms.
- **World 3 (Flag Peak):** dash gaps.
- **World 4 (Crystal Caverns):** slippery ice, collapsing bridges.
- **World 5 (Blizzard Ridge):** wind, low visibility.
- **World 6 (Aurora Isles):** runes, high ledges.
- **World 7 (Frozen Kingdom):** the hard climb.
- **World 8 (The Last Summit):** the finale — reaching the summit
  flag must feel like an ending, and the victory screen must
  appear.

For each world, note: anything confusing, anything unfair (a jump
that feels impossible, a crab you cannot get past), anything boring
(a long stretch with nothing in it), and anything that looks broken
(floating geometry, a fish you cannot reach, text that overflows).

**Medals (optional but valuable):** replay any level and try to
beat its par time for a medal. If a gold medal feels impossible on
a level you otherwise finished comfortably, say so.

**Replay:** after finishing, replay any level from the level
select — it must start cleanly and your best time must be kept.

## 7. Graphics and performance measurement

Do this on the machine you actually play on — that is the point.

1. Play World 1 and World 4 (the busiest worlds) for a few minutes
   each.
2. Judge smoothness by feel: is movement smooth, or does it stutter?
   (The target is a stable 60 fps at 1080p on a machine with a real
   GPU. The automated suite cannot measure this — only you can.)
3. If you can, measure FPS: open the Xbox Game Bar (Win+G) →
   Performance widget, or use your GPU vendor's overlay. Record the
   average FPS and the lowest you saw during play.
4. Try the Quality setting in Settings (High → Low): Low must make
   the game visibly lighter and must not break anything.
5. Try windowed, fullscreen, and a different window size. Text and
   buttons must stay readable and clickable at each size.

**What to report:** your GPU/CPU/RAM, the resolution you played
at, observed FPS (average + lowest), and whether it felt smooth.
If it stutters on your machine, that is a finding, not a failure
of the test — report it.

## 8. Physical gamepad test

**Only if you have an Xbox-compatible controller.** (If you do
not, skip this section and say so in the report — "no controller
available" is a valid result.)

1. Plug the controller in, launch the game.
2. Navigate the menus with the D-pad / stick — every button must
   be reachable and visibly highlighted.
3. Play World 1 with the controller only: left stick to move,
   A to jump, X to dash, Y to slide, Start to pause.
4. Confirm: movement feels responsive, jumping works, pausing
   works, and the game never needs the keyboard to proceed.

## 9. Phone touch test (web demo only)

The shipped product is a Windows desktop game; phone touch is
**not** a supported platform for this release. This check is for
the web demo only, and only if you have a phone handy:

1. Open the web demo on your phone.
2. Tap the forward control — Pebbles must move.
3. Try moving + jumping at the same time, releasing jump
   mid-air, and lifting your finger (pointer cancellation).

Earlier observation: touch controls looked broken at phone width
(the forward tap did not move Pebbles). Confirm honestly whether
that is still true. A "still broken" result is useful — it keeps
touch out of every store claim.

## 10. Audio listening test

Play with sound on, in a quiet room:

1. Music: is there music on the title screen and in levels? Does
   it change between worlds? (Note: only Worlds 4–6 have their own
   tracks — Crystal Caverns, Blizzard Ridge, Aurora Isles; Worlds
   1–3 and 7–8 share the sunset melody.)
2. Sound effects: jumping, collecting a fish, taking damage, reaching
   a checkpoint — each must have a distinct sound.
3. Balance: can you hear the effects over the music? Try the
   music/SFX volume sliders and Mute — all three must work.
4. Anything annoying — a sound that is too loud, too repetitive,
   or that keeps playing after you quit to the title screen?

There is no voice acting. If you hear nothing at all, check the
mute/volume first, then report it.

## 11. Accessibility checks

- [ ] Remap a key in Settings (e.g. jump to another key) — the new
      key works, and remapping back works.
- [ ] Turn on **Reduce screen shake** and **Reduce flashing** —
      the game still plays normally.
- [ ] Play a level with music muted — nothing important is
      audio-only (all information is also visual).
- [ ] Read every tutorial card — text is legible, nothing is cut
      off at your window size.

## 12. Reporting — what to send back

Every defect you find enters the autonomous correction loop: it
gets reproduced, fixed, re-tested, and re-verified. Nothing you
report is "too small". Use this template (copy it, fill it in,
one report per play session is fine — one defect per numbered
item):

```
HARDWARE
- Machine: [e.g. Windows 11 24H2, laptop/desktop]
- CPU / GPU / RAM: [e.g. Intel i5-12400 / GTX 1660 / 16 GB]
- Resolution played at: [e.g. 1920x1080 fullscreen]

BUILD
- Build SHA (from build-info.json): [40 hex chars]
- Artifact run: [GitHub Actions run number/URL]
- Checksums verified: [yes / no — if no, say why]

PERFORMANCE
- Observed FPS: [average / lowest, and how measured]
- Felt smooth: [yes / no — where did it stutter?]
- Quality setting used: [High / Low]

BUGS FOUND
1. [Short title]
   Where: [world/level, or menu/settings]
   What happened: [what you saw]
   What you expected: [what should have happened]
   Repro steps: [1. ... 2. ... 3. ...]
   Screenshot/recording: [attach if you have one]

SUBJECTIVE FEEDBACK
- Most fun moment:
- Most frustrating moment:
- Anything boring or confusing:
- Would you recommend it to a friend as it is? [yes / no — why]
```

**Where to send it:** reply in the main chat (or the channel the
coordinator tells you). If a bug stops you playing entirely (crash,
black screen, save loss), say so first and stop — that is a P0 and
the correction loop starts from it.

## 13. Steam account requirements (owner action 12)

To put the game on Steam, the owner needs:

- A Steam account + Steam Direct onboarding (paperwork, identity,
  tax, bank details — Valve states 15–30 days).
- The **Steam Direct fee: $100 USD per app** (non-refundable,
  recoupable after $1,000 Adjusted Gross Revenue; not payable
  with Steam Wallet funds).
- A 21–30 day waiting period after paying the fee (confirm the
  current figure in the account).
- Then: store page, build upload via SteamPipe, reviews, release.
  The full checklist is `steam/owner-upload-checklist.md`. Nothing
  on Steam happens without your explicit approval (owner action 10).

## 14. Microsoft Partner Center requirements (owner action 13)

To put the game on the Microsoft Store, the owner needs:

- A Partner Center account enrolled in the Microsoft Store
  developer programme (one-time registration fee set by Microsoft
  — confirm the current amount in Partner Center).
- The app name **Penguin Peaks** reserved in Partner Center, and
  the assigned package Name / Publisher ID copied into the
  manifest (never invented).
- A published privacy-policy URL (draft in
  `store/privacy-policy-draft.md`), support contact, and the IARC
  age-rating questionnaire (draft answers in
  `store/age-rating-prep.md`).
- An MSIX built from the frozen candidate artifact
  (`store/msix-config.md`), WACK-checked
  (`store/wack-instructions.md`), and installed-tested on a real
  Windows machine.
- The full checklist is `store/owner-checklist.md`. Nothing is
  submitted without your explicit approval (owner action 10).

## 15. Required submission approvals

Before **any** store submission (Steam or Microsoft Store):

- [ ] This acceptance guide is complete — every section above is
      done or explicitly marked skipped (with a reason).
- [ ] Every defect found is in the correction loop, fixed, and
      re-verified — or explicitly accepted by you as a known
      limitation in the release notes.
- [ ] The exact build to be submitted is the build you tested
      (same SHA, same checksums).
- [ ] You have given **explicit final publish/submit approval**
      (owner action 10). No submission happens without it.

## 16. Consolidated owner-action list

The full numbered list lives in `OWNER_ACTIONS.md` (one list, no
duplicates). In short: **1** verify exe stamping on the CI
artifact · **2** real Windows execution · **3** human playtest
(this guide) · **4** phone touch tap · **5** real gamepad ·
**6** sound by ear · **7** 60 FPS feel · **8** Steam partner
account · **9** Microsoft Store / Partner Center · **10** final
publish/submit approval · **11** application icon art ·
**12** Steam app creation + Direct fee + upload ·
**13** Partner Center identity + MSIX validation ·
**14** installer decision (if a non-Store installer is wanted) ·
**15** age-rating questionnaire confirmation ·
**16** capsule / library / trailer art approval ·
**17** system-requirements hardware sign-off.
