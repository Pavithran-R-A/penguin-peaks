'use strict';
/* PP-136 (WS-REPRO125; fix wave owns the fix) — Distributed license compliance.
 *
 * The production ASAR allowlist (scripts/verify-package.cjs) ships
 * exactly 5 files: app/index.html, main.js, package.json,
 * app/assets/three.min.js, build-info.json. THIRD_PARTY_NOTICES.md
 * is excluded twice over: the pack script's --ignore lists it
 * explicitly, and the verifier allowlist has no notices entry.
 * A package.json SPDX field ("license": "MIT") is NOT sufficient:
 * the MIT license requires the copyright + permission notice to be
 * included in all copies / substantial portions of the software.
 *
 * INSPECTION (base ef33348, this workstream):
 *   - app/assets/three.min.js ends with a bundled-license block
 *     containing ONLY "@license / Copyright 2010-2026 Three.js
 *     Authors / SPDX-License-Identifier: MIT" — no permission
 *     text ("Permission is hereby granted...") anywhere in the file.
 *   - THIRD_PARTY_NOTICES.md says "License: MIT (see the bundled
 *     license notice at the end of three.min.js)" — but that
 *     bundled notice is only the SPDX line, and the notices file
 *     itself reproduces NO full MIT license text either.
 *   - Therefore NO full Three.js MIT license text ships in the
 *     distribution at all (neither in the asar nor alongside it).
 *   - Electron side: COVERED, not part of the gap. The
 *     electron-packager output copies the Electron distribution's
 *     own LICENSE (full MIT text: "Copyright (c) Electron
 *     contributors / Copyright (c) 2013-2020 GitHub Inc. /
 *     Permission is hereby granted...") and LICENSES.chromium.html
 *     at the app root, outside the asar — verified in the WS-PROD
 *     Linux probe pack listing (pp-pack-probe/ws-prod/dist/
 *     PenguinPeaks-linux-x64/{LICENSE,LICENSES.chromium.html}).
 *     LICENSES.chromium.html contains no three.js entry (grep for
 *     "three.js": no match) — Chromium's notices do not cover the
 *     bundled Three.js.
 *   Verdict for PP-136 is therefore PARTIAL as a defect (the
 *   Three.js gap is confirmed; the Electron side is compliant),
 *   and every check below targets the Three.js gap.
 *
 * WHAT THE FIX CONTAINS (WS-FIX6): the compliance vehicle is the
 * SHIPPED notices file, not the bundled three.min.js — the vendored
 * bundle is intentionally left byte-identical to upstream r186 (it
 * carries only the SPDX copyright line "Copyright 2010-2026
 * Three.js Authors / SPDX-License-Identifier: MIT"), and the full
 * MIT text is reproduced in THIRD_PARTY_NOTICES.md, which now ships
 * inside the production asar (allowlist + pack script) and is
 * asserted by verify-package.cjs. The MIT notice condition is
 * satisfied by the distributed notices file accompanying the copy,
 * not by editing the vendored bundle. Check 1 below pins this
 * disposition: bundle attribution unchanged, notices file carries
 * the full text.
 * Run: node tests/test-pp136.js
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-136 — distributed license compliance (Three.js full MIT text missing from the distribution)');

const repo = path.join(__dirname, '..');
const threeJs = fs.readFileSync(path.join(repo, 'app', 'assets', 'three.min.js'), 'utf8');
const notices = fs.readFileSync(path.join(repo, 'THIRD_PARTY_NOTICES.md'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
const verifySrc = fs.readFileSync(path.join(repo, 'scripts', 'verify-package.cjs'), 'utf8');

check('the distributed Three.js copy satisfies the MIT notice condition via the shipped notices file (bundle left byte-identical to upstream)', () => {
  /* The vendored bundle is NOT edited: upstream three.min.js r186
     carries only the SPDX copyright line. The MIT notice condition
     ("the above copyright notice and this permission notice shall
     be included in all copies") is satisfied by the notices file
     that ships WITH the copy inside the asar. */
  assert.ok(/Three\.js Authors/.test(threeJs), 'setup: three.min.js has no Three.js copyright line at all');
  assert.ok(/SPDX-License-Identifier: MIT/.test(threeJs), 'setup: three.min.js lost its SPDX attribution');
  assert.ok(!/Permission is hereby granted, free of charge/.test(threeJs),
    'three.min.js was edited to carry the permission notice — the vendored bundle must stay byte-identical to upstream r186; the notices file is the compliance vehicle');
  assert.ok(/Permission is hereby granted, free of charge/.test(notices),
    'the notices file does not reproduce the full MIT permission notice — no distributed document satisfies the MIT notice condition');
  assert.ok(/THIRD_PARTY_NOTICES\.md/.test(verifySrc) && /allowedFiles/.test(verifySrc),
    'the verifier does not require the notices file in the asar — the full text would not ship');
});

check('the third-party notices file reproduces the full MIT license text for Three.js', () => {
  assert.ok(/Three\.js/.test(notices), 'setup: THIRD_PARTY_NOTICES.md does not mention Three.js');
  assert.ok(/Permission is hereby granted, free of charge/.test(notices),
    'BUG REPRODUCED: THIRD_PARTY_NOTICES.md only says "License: MIT (see the bundled license notice...)" and reproduces no full MIT license text — there is no document anywhere in the repo carrying the complete Three.js MIT text for distribution');
});

check('a notices file ships in the production asar (allowlist + pack script)', () => {
  assert.ok(/NOTICES/i.test(verifySrc) && /allowedFiles/.test(verifySrc) && /NOTICES/i.test(verifySrc.split('allowedFiles')[1] || ''),
    'BUG REPRODUCED: the production asar allowlist (scripts/verify-package.cjs) has no notices entry — only the 5 shipping files are allowed, so no license text can ship inside the asar');
  assert.ok(!/THIRD_PARTY_NOTICES/.test(pkg.scripts['pack:win32']),
    'BUG REPRODUCED: pack:win32 --ignore explicitly excludes THIRD_PARTY_NOTICES.md from the packaged app');
});

check('CONTROL: the Electron side is covered by the distribution (not part of the gap)', () => {
  // Grounded in the WS-PROD Linux probe pack listing, not in repo
  // source: dist/PenguinPeaks-linux-x64/{LICENSE,LICENSES.chromium.html}
  // ship at the app root (electron-packager copies the Electron
  // distribution verbatim). The probe pack is outside this repo, so
  // this check pins the repo-side fact that the pack mechanism does
  // not strip them: the pack script has no --ignore covering LICENSE*.
  assert.ok(!/LICENSE/.test(pkg.scripts['pack:win32']) || !/--ignore[^"]*LICENSE/.test(pkg.scripts['pack:win32']),
    'pack:win32 excludes LICENSE files from the packaged app — the Electron license would be missing too');
});

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
