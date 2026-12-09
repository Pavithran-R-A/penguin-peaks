# Third-party notices — Penguin Peaks

All game art, levels, characters, music and code are original works
created for this project, except for the bundled library below.

## Three.js r186 — MIT License

- File: `app/assets/three.min.js` and `assets/three.min.js` (same bundled
  file, copied by `scripts/sync-web-demo.js` — see PP-09)
- Source: https://github.com/mrdoob/three.js
- License: MIT — the full license text is reproduced below (PP-136).
  The bundled `three.min.js` carries only the SPDX copyright line
  at the end of the file ("Copyright 2010-2026 Three.js Authors /
  SPDX-License-Identifier: MIT"), so THIS file is the document that
  satisfies the MIT notice condition in the distribution. It ships
  inside the production asar (see `scripts/verify-package.cjs` —
  the asar allowlist requires it).
- Used for: 3D rendering only. No Three.js example code, models or
  textures are used.

### Three.js — full MIT license text

```
The MIT License

Copyright (c) 2010-2026 Three.js Authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Electron runtime — MIT License

- The Electron runtime that carries the game is distributed by
  Electron itself: its full MIT license ships as `LICENSE` at the
  packaged app root (with `LICENSES.chromium.html`), copied verbatim
  by electron-packager. The Electron license text is therefore NOT
  reproduced here — it ships in the distribution alongside this file.
  (PP-136: the Electron side was already covered; the gap was
  Three.js only.)

## Everything else — original

- Pebbles the penguin, the red scarf, the sunset/snow/floating-ice
  look, all platforms, fish, crabs, flags, pines and the snowman:
  modelled and textured in code in `app/index.html`. No copied assets.
- Soundtrack and ambient wind: synthesized live with the Web Audio API
  in `app/index.html` (original 16-step pentatonic loop). No audio
  files, no licensed music.
- Fonts: system fonts only (Verdana/Geneva/sans-serif). No webfonts.

No network requests are made by the game at runtime: Three.js is
bundled locally and there is no CDN, analytics or telemetry.
