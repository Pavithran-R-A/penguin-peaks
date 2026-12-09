# Penguin Peaks — System requirements (Steam + Microsoft Store)

**Version:** 1.1.0 · **Platform:** Windows x64 only.

## How these numbers were set

- **Measured** values come from the probe pack and the test suite
  on this VM, and are labelled as such. A VM software-rendering
  measurement is a floor, not a hardware claim.
- **Runtime floor** values come from the Electron 45 platform
  support statement (Windows 10+, x64) — the runtime, not the game,
  sets the OS floor.
- **TBD-owner** values are hardware-dependent and were never
  measured on real hardware. They are marked, not invented. The
  owner confirms or replaces them after the hardware acceptance
  playtest (owner action 17 / acceptance guide §7).

## Minimum (Steam + Store listing text)

- **OS:** Windows 10 64-bit (version 1809 or later) — Electron 45
  supports Windows 10 and up only; Windows 7/8/8.1 are not
  supported by the runtime.
- **Processor:** TBD-owner (see below).
- **Memory:** TBD-owner.
- **Graphics:** TBD-owner. The game renders with Three.js/WebGL via
  Electron/Chromium; any DirectX 11-capable GPU is the expected
  floor, but no GPU floor has been measured on real hardware.
- **Storage:** 360 MB available space (measured installed size of
  the packaged Windows tree — see below).
- **Additional notes:** Keyboard required (mouse optional).
  Xbox-compatible controller optional. No internet connection
  required — the game is fully offline.

## Recommended (Steam + Store listing text)

- **OS:** Windows 11 64-bit.
- **Processor:** TBD-owner.
- **Memory:** TBD-owner.
- **Graphics:** TBD-owner — target: stable 60 fps at 1080p (owner
  action 7; unmeasured — do not advertise a frame rate the owner
  has not measured).
- **Storage:** same as minimum.

## Measured values (evidence, not listing claims)

| Measurement | Value | Source |
|---|---|---|
| Installed size of the packaged Windows tree | 360 MB (`du -sh dist/PenguinPeaks-win32-x64`) | WS-STORE probe pack, 2026-12-08 |
| Asar size (the game itself) | 1,333,765 bytes; SHA-256 `f6ed644512339799dd2c495c4f75a84c5f9d7e7887c358e408977b2d8fdadeac` (tip `d022d41`) | WS-STORE probe pack, 2026-12-08, tip `d022d41` |
| Packaged exe SHA-256 | `fb8b34299689abc56147e75b9df399f47d19b41f7f11c2337c78621b39840882` (tip `d022d41`) | WS-STORE probe pack, 2026-12-08, tip `d022d41` |
| EXE version metadata (probe read-back) | FILEVERSION **1.1.0.0**, PRODUCTVERSION **1.1.0.0** (VS_VERSIONINFO DWORDs parsed from the `.rsrc` section); strings `1.1.0`, `Penguin Peaks`, `Pavithran-R-A`, `Copyright (c) 2026 Pavithran-R-A` | WS-STORE probe pack, 2026-12-08 |
| Heap after loading all 24 levels (harness) | 38 MB | `PERFORMANCE_REPORT.md` §1e (WS-CAMP78B, 24 levels) |
| `loadGame()` wall time, median (harness, VM) | 43 ms (5 runs: 33–120 ms) | `PERFORMANCE_REPORT.md` §1e — VM-load-dominated, not device timing |
| Render rate, software rendering (VM floor) | ~2–6 fps at 640×400; ~0.35–1.1 fps at 1280×720 depending on VM load; SwiftShader floor, never hardware | `PERFORMANCE_REPORT.md` §1i (latest: 0.97–1.08 fps) / §1g (0.35–0.76 fps) — SwiftShader, NOT hardware evidence |
| Cold-load network requests | Exactly 2 `file://`, zero external hosts | `PERFORMANCE_REPORT.md` §1c |

## What must NOT appear in the listing

- No FPS number (unmeasured on hardware).
- No "runs on any Windows machine" claim — Windows 10+ x64 is the
  floor, and low-end hardware performance is unmeasured.
- No macOS / Linux / Steam Deck requirements — those platforms do
  not exist for this build.
