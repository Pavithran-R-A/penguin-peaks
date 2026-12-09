# Penguin Peaks — Store asset specifications

**Status: SPECS ONLY — NO ART EXISTS.** No tile, splash, or logo
art exists in the repo and no placeholder art was generated. Real
art is an owner/design action (owner action 16; the application
icon is owner action 11). The Store listing cannot be submitted
with missing assets — produce these before the Partner Center
submission, using the genuine screenshots as colour/shape reference.

## Required assets (Microsoft Store)

| Asset | Size (px) | File in the package |
|---|---|---|
| Store logo | 50 × 50 | `Assets\StoreLogo.png` |
| Square 44×44 logo | 44 × 44 | `Assets\Square44x44Logo.png` |
| Square 150×150 logo | 150 × 150 | `Assets\Square150x150Logo.png` |
| Square 310×310 logo | 310 × 310 | `Assets\Square310x310Logo.png` |
| Wide 310×150 logo | 310 × 150 | `Assets\Wide310x150Logo.png` |
| Splash screen | 620 × 300 | `Assets\SplashScreen.png` |

All files are PNG. The `Assets\` paths above are the ones
`AppxManifest.xml` references — keep the filenames exact.

## Screenshots for the listing

Reuse the six genuine shots in `../steam/screenshots/` (see
`screenshots.md`). Store guidance prefers 1366×768 or 1920×1080;
the 1279×719 frames are acceptable and genuine — do not upscale
them and present the upscale as a higher-resolution capture.

## Art direction

Same as the Steam kit (`../steam/artwork-specs.md`): Pebbles, red
scarf, cozy icy adventure, violet-to-orange sunset palette. The
title screen (`../steam/screenshots/01-title-screen.png`) is the
natural basis for the wide tile and splash screen.
