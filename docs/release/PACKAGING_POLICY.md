# Penguin Peaks — Minimal-File Distribution Policy (PP-100)

**Status:** in force from 2026-12-06 (WS-F93, PP-100); revised
2026-12-07 (WS-PROD, PP-122/PP-123; WS-SEC2, PP-130); revised
2026-12-07 (WS-FIX6, PP-134/PP-136/PP-138 — 6-file shipping set,
launch acceptance, explicit version flags). Closes SEC-05 (revised — see
fuses) and SEC-08 (`docs/release/SECURITY_REPORT.md`).
**Scope:** the production Windows package built by `npm run pack:win32`
(`dist/PenguinPeaks-win32-x64/`). The Linux probe pack below is the same
policy exercised on Linux — it proves the mechanism (asar + ignore +
fuses), not Windows execution.

## What ships

The packaged app is a single asar archive (`resources/app.asar`) plus the
Electron runtime. Inside the asar, exactly:

| Path | Why it ships |
|------|--------------|
| `main.js` | Electron main process (loads `app/index.html`) |
| `package.json` | App metadata Electron reads at launch |
| `build-info.json` | Build provenance (exact source commit, PP-58) |
| `app/index.html` | The whole game (level data + save module inlined) |
| `app/assets/three.min.js` | The only subresource the game loads |
| `THIRD_PARTY_NOTICES.md` | The full Three.js MIT license text (PP-136): the vendored bundle carries only the SPDX copyright line, so this file is the document that satisfies the MIT notice condition in the distribution. It ships at the asar root. |
| `node_modules/` | Ships NOTHING. The `--ignore` list excludes it outright (PP-122) — `main.js` requires only the runtime-internal `electron` and builtin `path`, so no npm package is needed at runtime. Older packs may contain an empty `node_modules/` directory entry; that is harmless. |

Nothing else. In particular the game source is **not** loose editable
files: `resources/app/` does not exist.

## What never ships (and why)

| Excluded | Reason |
|----------|--------|
| `tests/` (21 MB) | Harness + drivers that document how to drive `window.__game` (SEC-08) |
| `docs/` | Audit reports, defect register, security report — internal |
| `scripts/` | Build/dev tooling (inliners, validators, fuse/verify scripts) |
| `src/` | Sources are **inlined** into `app/index.html` at authoring time (level JSONs, `saveStore.js`, input/loader modules); nothing reads `src/` at runtime (no `fetch`, no `<script src>` to it) |
| `assets/` (root) | Web-demo duplicate of `three.min.js`; the game loads `app/assets/three.min.js` only |
| `.github/` | CI workflow (runs on the runner, not in the game) |
| `index.html` (root) | The web-demo copy of the game (same bytes as `app/index.html`); the desktop app loads `app/index.html` |
| Root `*.md` (`README.md`, `AUDIT_*.md`, `VERIFICATION.md`, `STATUS.md`) | Docs, not game files — except `THIRD_PARTY_NOTICES.md`, which DOES ship (PP-136, see the table above) |
| `.gitignore`, `package-lock.json`, `.git` | Build/repo metadata (lockfile + `.git` are also in @electron/packager's `DEFAULT_IGNORES`) |
| `dist/` | Previous build output (also excluded by the packager's out-dir handling) |
| `node_modules/` | **PP-122:** the `electron` npm package's production dependencies (`@electron/get` + `undici` + `semver` + `sumchecker` + `@types/node`, `@electron-internal/extract-zip` with multi-platform native binaries) are installer tooling, not game code — and they carry `.js.map` source maps, `.d.ts` files and READMEs. Prune does NOT remove them: @electron/packager's prune keeps every production dependency of the root, and `electron` is one. Excluded outright by `--ignore`, enforced by the asar allowlist (below). |

## Mechanism

`pack:win32` (in `package.json`) runs:

1. `npm run build:info` — stamps `build-info.json` from the exact commit.
2. `@electron/packager` (20.3.1 since WS-SEC2, PP-130 — the deprecated
   `electron-packager` 17.1.2 was removed because it was the sole
   introducer of the vulnerable `extract-zip` 2.0.1; see
   SECURITY_REPORT.md) with:
   - `--asar` — the app is packed into `resources/app.asar` (no loose
     `resources/app/`). `prune` defaults to `true`, so devDependencies
     are pruned (verified against @electron/packager 20.3.1 source) —
     but prune does NOT empty `node_modules/`: it keeps the production
     dependencies of the `electron` npm package (PP-122). The
     `--ignore` exclusion below is what keeps `node_modules/` out.
   - `--ignore="^(/(tests|docs|scripts|src|assets|node_modules|\.github|dist)|/(index\.html|AUDIT_.*|VERIFICATION\.md|STATUS\.md|README\.md|\.gitignore))"` — the
     exclusion list above, anchored at the app root so `app/assets/`
     is kept while root `assets/` is dropped. `THIRD_PARTY_NOTICES.md`
     is NOT excluded (PP-136 — it ships in the asar).
   - `--app-version="1.1.0" --build-version="1.1.0.0"` — explicit
     Windows version stamping (PP-138): `ProductVersion` =
     `--app-version`, `FileVersion` = `--build-version`; the app
     version tracks the `package.json` version exactly and the
     build version is the same number in 4-part Windows form (see
     `docs/release/VERSION_POLICY.md`). The old rcedit-era
     `--version-string.FileVersion` / `.ProductVersion` flags are
     NOT v20 flags and are silently ignored — do not re-add them.
   - `--win32metadata.*` + `--app-copyright` — Windows product
     metadata stamping (ProductName, FileDescription, CompanyName,
     LegalCopyright). v20 stamps metadata with pure-JS `resedit`
     (no rcedit, no Wine) and dropped the old `--version-string.*`
     flags. **WS-SEC2
     (2026-12-07): the Linux win32 probe pack now SUCCEEDS without
     Wine** — the old "win32 pack needs Wine on Linux" rule was a
     property of electron-packager 17's rcedit step, not of the pack
     itself. The CI `package-win` job still builds on Windows: the
     shipped artifact must be built where it runs.
3. `node scripts/flip-fuses.mjs dist/PenguinPeaks-win32-x64/PenguinPeaks.exe`
   — flips the production fuses (below) and verifies by read-back.

## Production fuses (SEC-05, revised PP-123)

Flipped by `scripts/flip-fuses.mjs` (`@electron/fuses` 2.1.3) on the
packaged binary, verified by read-back (`--check` mode). FOUR fuses,
not five:

| Fuse | Value | Why |
|------|-------|-----|
| `RunAsNode` | Disabled | No `ELECTRON_RUN_AS_NODE=1` Node process from the shipped binary |
| `EnableNodeOptionsEnvironmentVariable` | Disabled | No `NODE_OPTIONS` injection |
| `EnableNodeCliInspectArguments` | Disabled | No `--inspect` / `--inspect-brk` inspector |
| `EnableEmbeddedAsarIntegrityValidation` | Enabled | Asar integrity validation (enforced on macOS; harmless on Windows/Linux) |

`GrantFileProtocolExtraPrivileges` is **deliberately NOT flipped**
(left at its Electron default Enabled) — **PP-123:** disabling it
makes Electron 45.6.1 refuse to load the game's own
`file://…/app.asar/app/index.html` (`ERR_FILE_NOT_FOUND`), so the
shipped game never boots. Reproduced 4/4 on the Linux probe pack
(single-fuse isolation matrix + full-five flip, two packs; restoring
the fuse makes the same packs load). The fuse's security benefit
(`file://` without extra privileges, SEC-04 mitigation) is therefore
unavailable to a `file://`-loaded asar app; the residual risk is
bounded by the sandboxed renderer, no Node, no remote content, CSP
`connect-src 'none'` and the SEC-01 fix (see `SECURITY_REPORT.md`
SEC-04 disposition). **Do NOT re-add this fuse without a Windows boot
test** — the asar-URL mechanism is platform-independent in Electron,
so Windows is expected to break the same way; the first real Windows
run (CI `package-win`) must confirm the game boots with the four-fuse
policy.

All other fuses stay at their Electron defaults (INHERIT).
`OnlyLoadAppFromAsar` is deliberately **not** set: SEC-05 does not
require it, and the loose-app fallback is already gone once asar is
the only app in `resources/`. Revisit if a future Electron version
changes the default.

## Verification (enforcement)

The pack flags are the mechanism; these checks are the enforcement.
Both run in CI (`package-win` job) and are reproducible locally.

1. **`node scripts/verify-package.cjs <packaged-app-dir>`** — inspects
   the actual distribution contents: `resources/app.asar` exists, no
   loose `resources/app/`, and the asar contains **exactly** the
   shipping set above (6 files) and nothing else — an ALLOWLIST
   (PP-122): any `node_modules/` file, `.map` source map or stray
   file fails verification. The old denylist (tests/docs/scripts/src/
   assets/.github/dist + root md files) missed the `node_modules/`
   subtree entirely, so a 548-entry asar "passed" while shipping ~540
   files that must never ship. The verifier also READS
   `build-info.json` from the asar and compares version + gitSha
   against the candidate (PP-134), asserts `THIRD_PARTY_NOTICES.md`
   carries the full Three.js MIT text (PP-136), and — by default —
   runs packaged launch acceptance (`scripts/verify-package-launch.cjs`):
   the packaged binary boots, the renderer initialises, real KeyW
   input moves the penguin and advances `G.time`, a real Space
   keypress jumps, `persist()` creates a v3 save that survives a
   reload, no critical errors occur, and the process exits cleanly.
   `--static-only` skips the launch step (fixture tests only — CI
   and the probe pack always run the full verifier). A Linux probe
   is NOT Windows proof; the launch acceptance runs on Windows CI
   for the Windows artifact, where it is the authoritative Windows
   check. Exits non-zero on any violation.
2. **`node scripts/flip-fuses.mjs --check <path-to-binary>`** — reads
   the fuses back from the packaged binary and fails unless the four
   production fuses are at their values (and, by the EXPECTED map,
   `GrantFileProtocolExtraPrivileges` is not flipped).

## Evidence (Linux probe pack, 2026-12-07, WS-PROD)

The Windows job is the first real `pack:win32` run (no Windows machine
is available locally; CI note 2). The mechanism was proven on Linux
with the identical flags (`--platform=linux`, same `--asar` +
`--ignore` + fuse step), on base `4ea3f36` (suite 109/109 green).
Probe pack: `~/workspace/penguin-peaks-audit/pp-pack-probe/ws-prod/`
(artifact + SHA-256 + provenance note there; NOT committed).

- **PP-122 found and fixed in this probe.** First pack (before the
  fix): `resources/app.asar` 14,185,846 bytes, **548 entries** — the 5
  shipping files + ~540 `node_modules/` files; the strengthened
  verifier correctly FAILS that asar (472 non-shipping files listed).
  After adding `node_modules` to `--ignore`: asar **1,307,917 bytes,
  7 entries** (5 files + `app/`, `app/assets/` dirs),
  `verify-package.cjs` PASSED.
  Shipping set with sizes (this probe):
  `app/assets/three.min.js` 865,452 · `app/index.html` 434,517 ·
  `build-info.json` 196 · `main.js` 5,131 · `package.json` 1,285.
  Asar SHA-256:
  `6356c52ba3cfe4c1e85928e8115db8e7b37c7cf3297acb2bce5398b5c0c82999`.
  Binary SHA-256:
  `f2f7175761680fc776b608fdf757b0ce716b8c4b0b47bf0b6f15ce7b413e77f8`.
  (The asar hash is not reproducible across packs:
  `build-info.json` embeds a build timestamp, so two packs from
  identical source differ in that one field. Size and file list are
  stable.)
- **PP-123 found and fixed in this probe.** The five-fuse flip made
  the packed binary fail to load (`ERR_FILE_NOT_FOUND` for
  `app.asar/app/index.html`), reproduced on two packs. Single-fuse
  isolation matrix (each fuse alone to its production value):
  RunAsNode off LOADS OK; NodeOptions off LOADS OK; Inspect off
  LOADS OK; AsarIntegrity on LOADS OK; FileProtocol off BROKEN
  (3/3: matrix + 2 retests). Restoring FileProtocol on the
  fully-flipped binary makes it LOAD OK. Policy corrected to four
  fuses; `flip-fuses.mjs --check` passes on the probe binary.
- **Live probe** (`tests/prod-pack-probe.cjs`, evidence
  `tests/evidence/prod-pack-probe.json`): ALL CHECKS PASSED on the
  fresh pack — packed binary boots under Xvfb (title, THREE, canvas,
  0 console errors); production build exposes no `window.__game`
  (PP-26); a reload fetches exactly the 2 local files
  (`index.html` + `three.min.js`), zero network requests before/after
  play + persist; a seeded v2 save survives a boot untouched and,
  after a real settings persist, is stored as v3 with its progress
  intact (`lifetimeFish` 42, `wins` 1, `unlockedWorld` 3). Probe fix
  found during the run: the probe must wait for the load event after
  a reload before counting requests — the subresource fetch is slow
  to start under Xvfb/software rendering (a fixed 3 s sleep caught
  only the document request; the page fully recovers by ~4 s).
- **Environment repair found during the probe:** the shared
  `node_modules/` was missing the declared devDependency
  `@electron/fuses` 2.1.3 (lockfile declares it), so the pack failed
  at the prune step (`Failed to locate module "@electron/fuses"`).
  Restored from the registry (`npm install @electron/fuses@2.1.3`
  into /tmp, copied into the shared `node_modules/`); no repo file
  was touched. `npm audit` is still blocked by the sandbox registry
  policy (403 `policy_denied`, re-confirmed 2026-12-07).

## Evidence (Linux probe pack, 2026-12-07, WS-FIX4 — fresh pack from the fixed tip)

Probe pack: `~/workspace/penguin-peaks-audit/pp-pack-probe/ws-fix4/`
(artifact tarball + SHA-256 + provenance note there; NOT committed).
Built from the worktree with the WS-FIX4 changes (F-01 snapshot fix,
F-05 title-card CSS, PP-124 oracle fix), base `8f6f3a1`, suite
114/114 green, with the identical `pack:win32` flags
(`--platform=linux` for the probe). Tarball
`penguin-peaks-1.1.0-linux-x64-probe.tar.gz` 124,607,915 bytes, SHA-256
`4c5cc126d38fe199ae02f2d7773f77147b4f30f4f523d4fc62bd5500c8e4ef5c`.

- Asar **1,315,711 bytes, 7 entries** (5 files + `app/`,
  `app/assets/` dirs), `verify-package.cjs` PASSED. Shipping set:
  `app/index.html` 442,311 · `app/assets/three.min.js` 865,452 ·
  `main.js` 5,131 · `package.json` 1,285 · `build-info.json` 196.
  Asar SHA-256:
  `7b86d70d687ec158d0f224e91ee90e4b40d37105d6d51c4e4ee5cb0a7963af63`.
  Binary SHA-256:
  `f2f7175761680fc776b608fdf757b0ce716b8c4b0b47bf0b6f15ce7b413e77f8`
  (IDENTICAL to WS-PROD's — same Electron 45.6.1 runtime + same four
  fuse flips; the binary contains no game code). The asar is 7,794
  bytes larger than WS-PROD's (1,307,917) — the F-01 snapshot code +
  F-05 CSS in `app/index.html` (434,517 → 442,311).
- `flip-fuses.mjs --check`: PASSED — RunAsNode/NodeOptions/Inspect
  Disabled, AsarIntegrity Enabled; `GrantFileProtocolExtraPrivileges`
  deliberately NOT flipped (PP-123).
- Live probe (`tests/prod-pack-probe.cjs`, evidence
  `tests/evidence/prod-pack-probe.json`): ALL CHECKS PASSED — boots
  (title/THREE/canvas, 0 console errors), no `window.__game`, CSP
  present, reload = exactly 2 `file://` requests (zero network), v2
  save survives boot, UI persist stores v3 with progress intact.
  This is a Linux probe only — it does NOT verify Windows execution.

## Evidence (Linux probe pack, 2026-12-06, WS-F93 — superseded in part)

- Probe pack: `electron-packager` 17.1.2, Electron 45.6.1, linux-x64 —
  succeeded; `resources/app.asar` (1.2 MB, 8 entries:
  `app/index.html`, `app/assets/three.min.js`, `main.js`,
  `package.json`, `build-info.json`, plus `app/`, `app/assets/`,
  `node_modules/` dirs).
- `scripts/verify-package.cjs` on the probe output: **PASSED**
  (all required files present, zero non-shipping entries).
- Fuse flip on the probe Linux binary: read-back before flipping
  showed all five at defaults (Enabled/Enabled/Enabled/Disabled/
  Enabled); after `flip-fuses.mjs` all five read back at their
  production values; `--check` in a fresh process passed.
- The flipped probe binary launches and stays running under Xvfb
  (software rendering); an early `ERR_FILE_NOT_FOUND` for the asar
  on one launch was a transient (the all-five fuse combination was
  re-tested twice on a fresh copy and loaded both times, and each
  fuse alone also loads — the fuses do not break asar loading).
- **Correction (WS-PROD, PP-123):** the "all-five loads" observation
  is superseded. The controlled single-fuse matrix on 2026-12-07
  shows the fifth fuse (`GrantFileProtocolExtraPrivileges` off)
  reproducibly breaks asar loading; the WS-F93 launches most likely
  ran a binary whose flip had not applied, or a different asar
  state. The WS-F93 8-entry asar is also superseded as a size claim
  by PP-122: the same flags now produce a 548-entry asar on the
  current installed tree, and the fix (node_modules `--ignore`) is
  what makes the outcome tree-independent. The WS-F93 evidence is
  kept here for the record, not deleted.

## What this policy does NOT cover

- **SEC-06 (`window.__game` ships in production):** resolved —
  `__game` is test-build gated (PP-26); the probe confirms a
  production launch exposes no hook.
- **Code signing / MSIX / Store submission:** the pack produces an
  unsigned `dist/` tree. Signing, MSIX packaging and Store/Steam
  submission are separate release steps (owner-gated).
- **Windows execution:** the fuse flip and the `dist/` listing on
  Windows are verified by the CI `package-win` run, which HAS run
  (run 47818765855, Windows packaging passed, artifact uploaded);
  the `dist/` listing is still owed as evidence from that artifact.
  The Linux probe proves the mechanism, not the Windows binary. The
  Windows run must additionally confirm the game boots with the
  four-fuse policy (PP-123 re-check) and that `verify-package.cjs`
  (allowlist + identity + launch acceptance, PP-134) passes on the
  win32 asar.
- **App icon:** no icon file exists in the repo; the pack ships
  Electron's default icon. A real icon is a design/owner decision,
  not a pack-flag fix — see `RELEASE_CHECKLIST.md` §5.

## Evidence (Linux win32 probe pack, 2026-12-07, WS-SEC2 — PP-130 migration)

- Probe pack: `@electron/packager` 20.3.1, Electron 45.6.1,
  win32-x64, run on Linux — **SUCCEEDED with no Wine installed**
  (v20 stamps metadata with pure-JS `resedit`; the old Wine
  requirement died with electron-packager 17's rcedit step).
  First attempt failed on tmpfs exhaustion (`/tmp` is a 512 MB
  tmpfs; the template extraction needs more) — retried with
  `TMPDIR` on the home volume. `dist/` was removed after
  verification; it is gitignored build output, not a commit.
- `resources/app.asar` 1,314,782 bytes / 7 entries — exactly the
  shipping set (`app/index.html` 442,311 bytes, `main.js`,
  `package.json`, `app/assets/three.min.js`, `build-info.json`).
  `scripts/verify-package.cjs`: **PASSED**. `flip-fuses.mjs
  --check`: **PASSED** (RunAsNode/NodeOptions/Inspect Disabled,
  AsarIntegrity Enabled; `GrantFileProtocolExtraPrivileges`
  deliberately not flipped, PP-123).
- EXE metadata verified in the packed binary (UTF-16LE strings):
  CompanyName `Pavithran-R-A`, ProductName `Penguin Peaks`,
  LegalCopyright `Copyright (c) 2026 Pavithran-R-A`, version
  `1.1.0` present (FileVersion/ProductVersion). The FileDescription
  `Penguin Peaks` prefix is present; its em-dash suffix was not
  separately isolated — recorded honestly, not overstated.
- This is a Linux probe only — it does NOT verify Windows execution
  (the .exe cannot run here). The Windows CI run remains the
  authoritative Windows build + boot check.

## Evidence (Linux probe pack, 2026-12-07, WS-FIX6 — PP-134/PP-136/PP-138)

- Probe pack: `@electron/packager` 20.3.1, Electron 45.6.1,
  linux-x64, built with the `pack:win32` flags (`--platform=linux`,
  same `--asar` + `--ignore` + `--app-version` / `--build-version`
  + fuse step) on the `ws-fix6` worktree (base `16adaea` + the
  WS-FIX6 fixes, uncommitted at pack time). Probe pack:
  `~/workspace/penguin-peaks-audit/pp-pack-probe/ws-fix6/`
  (artifact + SHA-256 + provenance note there; NOT committed).
- `resources/app.asar` **1,318,704 bytes, 8 entries** (6 files +
  `app/`, `app/assets/` dirs) — the 6-file shipping set, now
  including `THIRD_PARTY_NOTICES.md` (PP-136). Asar SHA-256:
  `9a555aec39b75d8e6e861511cc8d029c50c2dd409074a604e2fbaf97fa9597c7`.
  Binary SHA-256:
  `f2f7175761680fc776b608fdf757b0ce716b8c4b0b47bf0b6f15ce7b413e77f8`
  (IDENTICAL to WS-PROD's — same Electron 45.6.1 runtime + same four
  fuse flips; the binary contains no game code).
- `scripts/verify-package.cjs`: **PASSED** — static checks (6-file
  allowlist, build identity `1.1.0` / `16adaeaf5f24`, notices file
  carries the full Three.js MIT text) PLUS packaged launch
  acceptance (PP-134, `scripts/verify-package-launch.cjs`): all 10
  launch checks green — boot, production isolation (no
  `window.__game` on the cold boot), renderer init, game loop steps
  (`G.time` advances), real Space jump (maxY 1.89), real KeyW
  movement (z 2 → −3.73, time 2.35), save creation (v3, 688 bytes),
  save reload after a full page reload, zero critical errors, clean
  termination. Evidence: `tests/evidence/verify-package-launch.json`.
  Two probe-design findings on the way: software rendering on this
  VM runs at ~0.11 fps at 1280x720, so the driver shrinks the page
  to 640x400 and polls gameplay checks off game time (fixed sleeps
  fail the good pack by luck); and a CDP-session teardown race made
  the probe exit 0 without running the termination check — fixed by
  rejecting pending evals on socket close and by requiring the
  launch summary line, not just exit 0.
- `flip-fuses.mjs --check`: **PASSED** — RunAsNode/NodeOptions/Inspect
  Disabled, AsarIntegrity Enabled; `GrantFileProtocolExtraPrivileges`
  deliberately NOT flipped (PP-123).
- **Win32 version stamping read-back (PP-138, same wave):** a Linux
  win32 probe pack (`npm run pack:win32` on Linux, 2026-12-07) was
  built with the explicit `--app-version="1.1.0"`
  `--build-version="1.1.0"` flags; the version resource was read
  back from `PenguinPeaks.exe` via `objcopy --dump-section .rsrc`:
  binary FILEVERSION **1.1.0.0**, PRODUCTVERSION **1.1.0.0**, string
  values `FileVersion` / `ProductVersion` = `1.1.0`,
  `InternalName` = `PenguinPeaks`, LegalCopyright present. (The
  string form is `1.1.0`, not `1.1.0.0` — the `.0` exists only in
  the binary DWORDs.) `dist/` was removed after verification; it is
  gitignored build output, not a commit.
- **Follow-up (2026-12-09, CI run #97):** the Windows CI read-back
  step compares the *string* values and failed on `1.1.0` vs the
  expected `1.1.0.0` — the Dec-7 probe had recorded the string
  gap but the pack still passed a 3-part `--build-version`. The
  fix has two parts: `--build-version="1.1.0.0"` (fixes the
  `FileVersion` string) and the post-pack step
  `scripts/fix-exe-version-strings.mjs` (sets the
  `ProductVersion` string to `1.1.0.0` — the packager ties it to
  `--app-version`, which must stay semver `1.1.0`). The read-back
  step itself was NOT relaxed. Verified on a Linux probe pack:
  both strings read back `1.1.0.0` and the fuse check still
  passes after the rewrite.
- This is a Linux probe only — it does NOT verify Windows execution.
  The Windows CI run remains the authoritative Windows build + boot
  check, and the launch acceptance runs there for the Windows
  artifact.
