# Penguin Peaks — Artwork specifications (Steam + Microsoft Store)

**Status: SPECS ONLY — NO ART EXISTS.** No capsule, header, library,
hero, or icon art exists in the repo, and no placeholder art was
generated for this kit (brief §12/§13: original art only). Every
asset below is an owner/design action (owner action 16; the
application icon is also owner action 11). Do not ship the store page
with stand-in art, and do not generate AI placeholder images and
present them as the game's art.

## Steam artwork (required sizes, per Steamworks documentation)

| Asset | Size (px) | Format | Notes |
|---|---|---|---|
| Header capsule | 460 × 215 | JPG/PNG | The store's main image; must read at small size |
| Small capsule | 231 × 87 | JPG/PNG | Search results / lists |
| Main capsule | 616 × 353 | JPG/PNG | Store front-page feature |
| Hero capsule | 374 × 448 | JPG/PNG | Library hero |
| Library capsule | 600 × 900 | JPG/PNG | Library grid (portrait) |
| Library hero | 3840 × 1240 | JPG/PNG | Library detail background |
| Library logo | 1280 × 720 | PNG (transparent) | Logo over the hero; transparent background required |
| Client icon | 32 × 32 | ICO/PNG | Steam client list icon |
| Community icon | 184 × 184 | JPG/PNG | Community hub |

## Application icon (Windows executable + MSIX)

| Asset | Size | Format | Notes |
|---|---|---|---|
| App icon | 256×256, 48×48, 32×32, 16×16 in one file | `.ico` | Passed to the packager with `--icon`; verified in the artifact. Until real art exists the pack ships Electron's default icon — admitted, not hidden (`OWNER_ACTIONS.md` #11). |

## Microsoft Store assets (see `../store/`)

| Asset | Size (px) | Notes |
|---|---|---|
| Store logo | 50 × 50 | |
| Square tile 150×150 | 150 × 150 | |
| Square tile 310×310 | 310 × 310 | |
| Wide tile 310×150 | 310 × 150 | |
| Splash screen | 620 × 300 | |
| Screenshots | 1366 × 768 or 1920 × 1080 recommended | Reuse the genuine gameplay shots in `screenshots/` |

## Art direction notes (for the designer)

- The game's identity: Pebbles the penguin, red scarf, cozy icy
  adventure, warm sunset-to-aurora palette (deep violet skies,
  orange sunset bands, ice blue). All in-game art is procedural
  geometry rendered by the game itself — capsule art should echo
  that look, not imitate another game's.
- Use frames from the genuine screenshots in `screenshots/` as the
  reference for colours and shapes. Do not lift art from other games
  or stock libraries without a licence the owner holds.
- The title screen (`screenshots/01-title-screen.png`) is the
  natural basis for the header capsule.
