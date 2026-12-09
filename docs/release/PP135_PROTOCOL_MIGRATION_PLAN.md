# PP-135 — Secure custom application protocol: design + migration plan

**Status: DESIGNED, NOT IMPLEMENTED — recorded as a designed
limitation.** (WS-FIX6, 2026-12-07.) The origin change is NOT
shipped in this wave. The fuse `GrantFileProtocolExtraPrivileges`
stays deliberately unflipped, `main.js` still loads the game with
`loadFile()` (file://), and no partial protocol work lands. This
document is the complete design + migration plan that a future
wave implements; `tests/test-pp135.js` pins this disposition.

## 1. Why the origin change is not shipped now

The protocol change itself is straightforward (see §3). The
blocking problem is **save continuity across the origin change**,
and no safe migration path can be proven in this wave:

- Saves live in `window.localStorage` under key
  `penguinPeaksSaveV1` (schema v3). `localStorage` is
  **origin-scoped**: a page at `penguin-peaks://bundle/...` cannot
  read storage written by a page at `file://...`, and the renderer
  cannot read another origin's storage at all.
- The only sound migration is a **two-release transition build**
  (§4), but its ordering is **unenforceable**: a player who
  upgrades straight from the current file:// release to the
  protocol release — skipping the transition build — loses their
  save with no recovery path. There is no mechanism in the
  protocol build to read the old origin's storage.
- Reading Chromium's Local Storage LevelDB directly from the main
  process is fragile and version-dependent (undocumented internal
  format, key encoding tied to the Chromium version) and cannot
  be proven safe across Electron upgrades. It is NOT a migration
  path.
- Therefore the honest disposition is: design + plan now, implement
  only when the transition is accepted as a deliberate,
  owner-approved release sequence (see §6, owner decision), with
  the empirical verification in §5 done first.

## 2. Current state (verified in source, 2026-12-07)

- `main.js` loads the game with `mainWindow.loadFile(...app/index.html)`
  — a `file://` page inside `resources/app.asar`.
- `scripts/flip-fuses.mjs` flips four fuses (RunAsNode,
  EnableNodeOptionsEnvironmentVariable, EnableNodeCliInspectArguments,
  and the fourth production fuse — see the file) and deliberately
  leaves `GrantFileProtocolExtraPrivileges` unset: PP-123 proved
  flipping it off breaks the file:// asar load
  (`ERR_FILE_NOT_FOUND`, 4/4 boot attempts).
- No custom protocol exists in `main.js` or `app/index.html`.
- Per the Electron security tutorial (§18): `file://` pages "have
  unilateral access to every file on your machine", so an XSS in
  the game page could load arbitrary local files. A custom protocol
  limits serving to a specific set of files. That is the risk this
  plan closes — SEC-04.

## 3. Protocol design (to implement)

- **Scheme**: `penguin-peaks` (lowercase, app-specific; not a
  generic name that could collide with another app's scheme).
- **Registration** (in `main.js`, BEFORE `app.whenReady()` —
  `registerSchemesAsPrivileged` is callable only once, before
  ready):
  ```js
  protocol.registerSchemesAsPrivileged([{
    scheme: 'penguin-peaks',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
  }]);
  ```
  `standard: true` is mandatory: relative URLs must resolve, and
  — critically — **web storage APIs (localStorage, sessionStorage)
  are disabled for non-standard schemes**, so a non-standard scheme
  would break saves entirely.
- **Serving**: `protocol.handle('penguin-peaks', handler)` with an
  explicit **path-traversal guard** — the handler resolves the
  requested path against the bundle root (`app.asar/app/`) and
  rejects any path that escapes it (`..`, absolute paths, encoded
  separators), serving only `app/index.html` and
  `app/assets/three.min.js` (the 6-file shipping set). Serve via
  `net.fetch(pathToFileURL(...))`, which works for files inside an
  asar archive. Alternative: the newer experimental
  `protocol.registerSource()` serving the scheme from the bundle
  directory on disk — evaluate at implementation time; `handle`
  with a guard is the documented, stable path.
- **Load**: `mainWindow.loadURL('penguin-peaks://bundle/app/index.html')`
  instead of `loadFile()`. Keep the existing `will-navigate` /
  `window-open` denial and the permission handler unchanged.
- **Fuses (flip TOGETHER with the protocol, never before)**:
  flip `GrantFileProtocolExtraPrivileges` OFF only in the same
  build that ships the protocol — PP-123 proves the current
  file:// build never boots with it off. Re-verify the four
  existing flips by read-back (`flip-fuses.mjs --check`). Evaluate
  `OnlyLoadAppFromAsar` ON together with
  `EmbeddedAsarIntegrityValidation` (only validated asar code can
  load) — evaluate, don't assume: the asar-integrity fuse needs
  the packager to embed the integrity data, which the current
  pack does not.
- **CSP / subresources**: audit the page CSP and the relative asset
  loads (`three.min.js`, any fonts) under the new origin; re-run
  the security checklist §18 + fuses read-back + live probe
  (`tests/live-electron-check.cjs` against the migrated build,
  then the packaged launch acceptance in
  `scripts/verify-package-launch.cjs`).

## 4. Save-continuity transition design (two releases)

Release **N** (transition build, still `file://`):
- On first run, the file:// page exports the current save to the
  main process via a one-time IPC channel (context-isolated,
  `ipcMain.handle('pp:export-save')`): the renderer sends its
  `penguinPeaksSaveV1` string; main writes it to a file in
  `app.getPath('userData')` (e.g. `save-export-v3.json`) and marks
  the export done (a flag file, so it runs once).
- N also shows an in-app notice that a storage upgrade is coming
  and that saves will carry over — no user action required.
- N ships and stays current long enough for the installed base to
  pick it up (the transition window is an owner/coordinator
  decision; see §6).

Release **N+1** (protocol build):
- On first boot under the new origin, main checks for the export
  file in `userData`; if present, the renderer imports it into the
  new origin's `localStorage` (same key, same schema v3 — the
  existing schema migration still applies), then main deletes (or
  archives) the export file so it runs once.
- If no export file exists (player skipped N), the game starts
  fresh and shows an in-game notice explaining that saves from
  versions before N could not be carried over, with the reason.
  **This loss path is the accepted cost of the transition and must
  be an explicit owner decision (§6), not a silent default.**

## 5. Required pre-implementation verification (empirical)

Before any protocol code lands, verify the isolation premise and
the transition path on the target build — do not assume:

1. **Origin-isolation probe** (small Electron test app in /tmp,
   same profile): a `file://` page writes a
   `penguinPeaksSaveV1` value; a `penguin-peaks://` page in the
   same profile reads `localStorage` — expected: **NOT visible**.
   If it IS visible, the premise is wrong and the plan must be
   revised before relying on it.
2. **Transition end-to-end**: build N, create a save, upgrade to
   N+1 in the same profile, assert the save (progress, best
   times, settings) survives byte-identical in content.
3. **Skip-N case**: install the old file:// build, jump straight
   to N+1, assert the game starts cleanly with the fresh-save
   notice (no crash, no corrupted save).
4. **Traversal guard**: request `penguin-peaks://bundle/../../etc/passwd`
   (and encoded variants) — must be rejected, never served.
5. **Fuse read-back** on the migrated build + **live probe** +
   **Windows CI** launch acceptance for the Windows artifact.
6. **Save-migration tests** in the `test-prod-save-upgrade.js`
   pattern must cover the ORIGIN move, not just schema v3.

## 6. Owner decisions required before implementation

1. Accept the two-release transition (§4) and the skip-N save-loss
   path, OR accept a fresh start with notice (no transition
   build). This is a product decision, not an engineering one.
2. The transition window (how long N stays the current release
   before N+1 ships).
3. Whether to evaluate `OnlyLoadAppFromAsar` + asar integrity in
   the same release or a later one.

## 7. References

- Electron security tutorial (serve local content via a custom
  protocol, §18): https://www.electronjs.org/docs/latest/tutorial/security/
- Electron fuses tutorial (GrantFileProtocolExtraPrivileges,
  OnlyLoadAppFromAsar):
  https://www.electronjs.org/docs/latest/tutorial/fuses
- Electron protocol API (`registerSchemesAsPrivileged`,
  `protocol.handle`, `registerSource`):
  https://www.electronjs.org/docs/latest/api/protocol
- PP-123 evidence: flipping GrantFileProtocolExtraPrivileges off
  breaks the file:// asar load (ERR_FILE_NOT_FOUND, 4/4).
- `docs/release/SECURITY_REPORT.md` §18 (SEC-04), `main.js`,
  `scripts/flip-fuses.mjs`.
