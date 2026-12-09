# Penguin Peaks — Steam Release Preparation Kit

**Version:** 1.1.0 · **Branch:** `release/penguin-peaks-commercial-v1`
**Prepared:** 2026-12-08 (WS-STORE) · **Status:** ENGINEERING PREPARED —
owner account actions remain (see `owner-upload-checklist.md`).

Everything in this directory that does **not** require the owner's Steam
partner account is done. Nothing here purchases an app ID, uploads a
build, or submits anything. No app ID exists yet — every template uses
the placeholder `APPID` and must be filled in from Steamworks after the
owner creates the app (owner action 12).

## Contents

| File | What it is |
|---|---|
| `app_build.vdf` | SteamPipe app-build template (content root, depots, launch) |
| `depot_build.vdf` | SteamPipe depot-build template (Windows x64 only) |
| `launch-config.md` | Launch configuration + working directory + arguments |
| `system-requirements.md` | Minimum / recommended requirements (measured values labelled; hardware values TBD-owner) |
| `store-descriptions.md` | Short description + long "About This Game" + feature bullets |
| `artwork-specs.md` | Capsule / header / library / hero / icon specifications — SPECS ONLY, no art (art is owner action 16) |
| `screenshots/` | Six genuine 1279×719 gameplay frames from the live game + `capture-log.json` |
| `trailer-plan.md` | Trailer capture plan + owner recording script (no clips captured yet — see file) |
| `languages-controller-accessibility.md` | Language, controller and accessibility declarations |
| `content-survey-and-ai-disclosure.md` | Content-survey preparation + AI-content disclosure draft |
| `reviewer-instructions.md` | What a Steam reviewer needs to play and verify the game |
| `release-notes-1.1.0.md` | Release notes for v1.1.0 |
| `owner-upload-checklist.md` | The owner-side steps, in order, once the kit is used |

## What is honestly declared — and what is NOT claimed

- **Platforms:** Windows x64 only. No macOS, Linux, or Steam Deck build
  exists and none is advertised.
- **Steam features:** NONE are claimed. No Steam achievements, no Steam
  Cloud, no Steam Input API, no Steam Workshop, no Steam Deck
  compatibility. Saves are local only (`penguinPeaksSaveV1` under the
  app's userData folder). If any of these is wanted later it is a
  separate engineering task, not a listing edit.
- **Price:** NOT set here. No price is invented — the owner decides
  pricing (owner action 12). The game is a complete 24-level campaign;
  there are no in-app purchases in this build.
- **Art:** No capsule, library, hero or icon art exists in the repo and
  no placeholder art was generated. `artwork-specs.md` gives exact
  sizes/formats so real art can be produced; the art itself is an
  owner/design action (owner action 16; the application icon is also
  owner action 11).
- **Screenshots:** genuine. Six 1279×719 frames captured from the live
  Electron game on 2026-12-08 (see `screenshots/capture-log.json`).
  Shot 02 was driven by a real Start click + real KeyW input; shots
  03–06 were framed via the test hook (the documented `shot-w4.cjs`
  pattern) and claim no playthrough state.
- **Performance:** no FPS is claimed. Hardware-accelerated performance
  is unmeasured (see `system-requirements.md` and
  `../PERFORMANCE_REPORT.md`); the VM software-rendering floor is
  labelled as such wherever it appears.

## Distribution directory layout (the SteamPipe content root)

The content root is the packaged Windows tree produced by CI
(`dist/PenguinPeaks-win32-x64/`), exactly as shipped — no extra files,
no installer:

```
PenguinPeaks-win32-x64/
  PenguinPeaks.exe            # Electron 45.6.1, version-stamped 1.1.0.0
  resources/
    app.asar                  # the whole game: 6 files only (see below)
  ...Electron runtime files (ffmpeg.dll, locales, etc. — part of the
      Electron runtime, shipped by the packager)
```

Inside `app.asar` (enforced by `scripts/verify-package.cjs`, the
6-file allowlist): `main.js`, `package.json`, `build-info.json`,
`app/index.html`, `app/assets/three.min.js`, `THIRD_PARTY_NOTICES.md`.
Nothing else ships. The full license text for the one bundled
third-party library (Three.js, MIT) is inside the asar.

## Official references used

- Steam store review process:
  https://partner.steamgames.com/doc/store/review_process
- Releasing on Steam:
  https://partner.steamgames.com/doc/store/releasing
- Steam Direct (account setup, $100 fee):
  https://partner.steamgames.com/steamdirect
