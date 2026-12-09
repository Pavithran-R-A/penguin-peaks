# Penguin Peaks — Phase N Security & Dependency Report

**Branch:** `ws-security` (worktree `pp-security`) · **Base commit:** `98ddc0e`
(mission branch `release/penguin-peaks-commercial-v1`; suite 17/17 green at base)
**Date:** 2026-12-04 · **Author:** WS-N (Phase N security + dependency agent)
**Scope:** `main.js`, `app/index.html` (= `index.html` byte-for-byte, PP-09),
`package.json` + `package-lock.json`, `THIRD_PARTY_NOTICES.md`, `scripts/`,
`tests/` (read-only, for the `__game` test boundary).
**Method:** source review against the current official Electron security
checklist (https://www.electronjs.org/docs/latest/tutorial/security/,
fetched 2026-12-04) and the Electron fuses doc; `npm audit` attempted;
public advisory sources checked via web search; injection path reproduced
in Node from the exact validation/render code. No game code was changed.

## Verdict summary

- **Critical: 0 · High: 1 · Medium: 5 · Low: 4** (10 findings, SEC-01..SEC-10).
- **Single most important gap: SEC-01 (PP-25)** — a saved key-binding string
  is rendered with `innerHTML` without escaping. The injection path is
  **confirmed working** (proof below). Exploitability is honestly bounded:
  it requires a hand-edited local save (or another local process writing the
  profile) — **no remote vector was found**. The game makes zero network
  requests, loads no remote content, has no IPC, no `shell`, no webviews and
  no permission-requesting APIs, so there is nothing remote to attack. But
  once script runs in the renderer, the Electron docs' own warning applies:
  `file://` pages can be used to load arbitrary local files — which is why
  this stays **High** rather than being dismissed as "local only".
- The Electron shell itself is in good shape: `nodeIntegration: false`,
  `contextIsolation: true`, `sandbox: true`, `devTools: false`,
  single-instance lock, no menu, `loadFile` of a local page only.
- **Gate status (mission §24 "Security"):** NOT met yet — 1 High finding
  (SEC-01) is unresolved. WS-B owns the PP-25/PP-26 fixes; this report
  verifies and documents, it does not fix.

## Re-verification (WS-PROD, 2026-12-07, base `4ea3f36`, suite 109/109 green)

Every finding below was re-checked against current source, the live
Linux probe pack (`tests/prod-pack-probe.cjs`) and public sources
(checked 2026-12-07). Status changes since the WS-N audit:

- **SEC-01 (PP-25) CLOSED** (WS-B; re-verified: allowlist + escaping
  in source, `tests/test-pp25.js` green in the full suite).
- **SEC-02 (PP-33, CSP) CLOSED** (WS-B; meta tag present in
  `app/index.html` + root demo, `tests/test-pp33.js` green; the live
  probe confirms the tag is present in the packed build and
  `three.min.js` loads under it).
- **SEC-03 (navigation / new windows) CLOSED** (WS-B; `main.js:108-109`
  `setWindowOpenHandler` deny + `will-navigate` preventDefault).
- **SEC-04 (`file://` protocol) DISPOSITIONED — residual risk
  accepted, see below.** A custom protocol was NOT implemented; the
  fuse that would have mitigated it (`GrantFileProtocolExtraPrivileges`
  off) is unusable — PP-123 proves it breaks the shipped game
  (file:// asar fails to load). Compensating controls: sandboxed
  renderer with no Node, no remote content, CSP `connect-src 'none'`,
  SEC-01 fixed, no IPC/`shell`/webviews, `devTools: false`.
- **SEC-05 (fuses) CLOSED (revised PP-123).** Four fuses flip at pack
  time and read back correctly on the probe binary; the fifth
  (`GrantFileProtocolExtraPrivileges`) is deliberately not flipped.
- **SEC-06 (PP-26, `window.__game`) CLOSED** (WS-B; gate in source,
  `tests/test-pp26.js` green; the live probe confirms a production
  launch exposes no hook).
- **SEC-07 (permission handler) CLOSED** (WS-B; `main.js:111` denies all).
- **SEC-08 (packaging hygiene) CLOSED** (WS-F93, PP-100; revised
  WS-PROD, PP-122: `--asar` + `--ignore` incl. `node_modules`, asar
  allowlist enforced by `verify-package.cjs`).
- **SEC-09 (Electron version) CLOSED** (WS-PROD: 45.6.1 installed and
  pinned, verified the latest stable 45.x as of 2026-12-07 —
  endoflife.date + npm; 46.0.0 stable is due 2027-01-05. Supported
  to 2027-04-27. Re-check at release time.)
- **SEC-10 (Three.js r186) DISPOSITIONED — deferred to release time,
  see below.** No advisories for r186; r187 (latest, 2026-10-30)
  removes code deprecated in r177 and changes environment lighting /
  viewport / shader APIs, so rebuilding the UMD bundle needs the
  migration guide + a full re-verification — out of scope for a
  production pack check. The `THIRD_PARTY_NOTICES.md` licence-pointer
  fix (trailer, not header) is DONE.
- **New in this re-verification: PP-122** (pack shipped ~540
  `node_modules/` files — Medium, RESOLVED) and **PP-123** (fifth fuse
  breaks the shipped game — High, RESOLVED); both in
  `DEFECT_REGISTER.md`. `npm audit` is STILL blocked by the sandbox
  registry policy (403 `policy_denied`, re-confirmed 2026-12-07) —
  the one open dependency-check item, outside this sandbox's control.
- **Gate status after re-verification:** the §24 security gate's
  blocking findings are all closed or explicitly dispositioned with
  recorded rationale (SEC-04, SEC-10); the remaining open items are
  `npm audit` outside the sandbox (PP-37/RC-09) and the first real
  Windows `dist/` + boot confirmation from the CI artifact (run
  47818765855, Windows packaging passed, artifact uploaded; the
  `dist/` listing is still owed as evidence). Whether the gate is MET is the coordinator's call
  against §24, not this workstream's — this report records the
  evidence.

## Addendum — PP-130/PP-131 (WS-SEC2, 2026-12-07, base `ef33348`, suite 114/114 green at base)

### PP-130 — extract-zip 2.0.1 High advisories: REMOVED by migration

- **Advisories (re-checked 2026-12-07, OSV API + npm registry):**
  GHSA-7pqw-9j4j-h8q3 / CVE-2026-19693 (symlink archive entries →
  arbitrary file writes, CVSS 8.1) and GHSA-jmr9-qjv8-65gv /
  CVE-2026-56876 (unvalidated symlink path traversal, CVSS 8.1).
  Both OSV ranges end at `last_affected: 2.0.1`, no fixed version;
  `npm view extract-zip version` still returns **2.0.1** and the
  version list still ends at 2.0.1 — no patched release exists.
  The GitHub advisory pages confirm the same (fetched 2026-12-07).
- **Paths (base lockfile):** exactly one — `electron-packager`
  17.1.2 (deprecated) → `extract-zip ^2.0.0` → 2.0.1. The runtime
  chain never contained it: `electron` 45.6.1 depends on
  `@electron-internal/extract-zip ^1.0.1` (locked 1.0.10).
- **`npm audit` locally:** re-attempted 2026-12-07, still fails
  with `403 policy_denied` on
  `POST /-/npm/v1/security/audits/quick`
  (`zz_managed_internal_spaces_package_registries`) — a sandbox
  registry-access block, recorded honestly, NOT a vulnerability
  finding and NOT evidence of a clean audit.
- **Remediation — migration to `@electron/packager` 20.3.1:**
  the maintained successor (electron-packager is deprecated on npm:
  "Please use @electron/packager moving forward"). Its declared
  dependencies (verified via `npm view @electron/packager@20.3.1
  dependencies`) contain NO `extract-zip`; extraction is via
  `@electron-internal/extract-zip ^1.0.1`. OSV returns **no
  advisories** for `@electron-internal/extract-zip` 1.0.10 or 1.0.11,
  nor for `@electron/packager` 20.3.1 itself. Verified in a scratch
  install (`@electron/packager@20.3.1` + `electron@45.6.1`):
  `npm ls extract-zip` empty; only
  `@electron-internal/extract-zip@1.0.11` present. The regenerated
  lockfile (66 packages) contains **no** `node_modules/extract-zip`
  entry and no `extract-zip-2.0.1.tgz` resolution. Full OSV
  querybatch sweep of the new lockfile: exactly **one** applying
  advisory — glob 7.2.3 GHSA-c6wh-w8c3-cv3g, Medium (CVSS 4.0),
  fixed only in glob 14. It is below the `--audit-level=high` bar
  and is NOT fixable within glob 7.x, which `@electron/asar` 3.4.1
  requires — same disposition as the 2026-12-06 triage, carried
  forward deliberately. (Note on method: OSV querybatch returns
  minimal vuln entries without `affected` ranges; presence in the
  result IS the range match — an earlier sweep script that
  re-checked ranges on the minimal response wrongly reported 0
  and was corrected before recording this count.)
- **Companion changes required by the migration (all verified
  against the 20.3.1 package source):** `pack:win32` metadata
  flags `--version-string.*` → `--win32metadata.*` plus
  `--app-copyright` (v20 dropped `--version-string`; LegalCopyright
  is fed from `--app-copyright`, ProductName/FileDescription/
  CompanyName from `--win32metadata.*`; the binary name stays
  `electron-packager`). `@electron/asar` stays a direct 3.4.1
  devDependency: v4 is `"type": "module"` (ESM-only) and
  `scripts/verify-package.cjs` + `tests/test-pp122.js` use
  `require('@electron/asar')` — the packager's own asar 4.3.4 nests
  under it and is used by the packager itself. Alternatives
  rejected: waiting for a patched extract-zip (none exists, no ETA);
  an npm `overrides` fork (no reviewed compatible patched fork
  exists); disabling/suppressing the audit (forbidden).
- **Packaging verification on the migrated tip:** Linux win32 probe
  pack attempted 2026-12-07 (see PACKAGING_POLICY.md for the
  outcome; first attempt failed on tmpfs exhaustion, not on the
  packager — `/tmp` is a 512 MB tmpfs and the template extraction
  needs more; retried with TMPDIR on the home volume). The Windows
  CI `package-win` job is unchanged in purpose and still the
  authoritative Windows build.
- **Residual risk (formal assessment):** with extract-zip gone, the
  only applying advisory in the tree is the glob Medium above.
  Its exploitability in this repo is negligible: glob runs only
  inside `@electron/asar` during packaging, over ignore patterns
  that are constants in `package.json` (no untrusted input, no
  network, no shipped code path). The replacement extractor
  (`@electron-internal/extract-zip`, Electron's own fork) has no
  known advisories as of 2026-12-07, but it is a fork of the same
  lineage — if a future advisory lands on it, the same OSV sweep
  must be re-run at release time; the sweep commands are recorded
  in `tests/test-pp130.js`'s header and in this section. The
  build-time archive-extraction threat (a malicious Electron
  release zip) is mitigated by `@electron/get` checksum
  verification (`sumchecker`) of the downloaded zip before
  extraction, unchanged by this migration. **What would unblock
  green CI:** nothing further is needed from upstream — the
  vulnerable package is out of the tree. Green CI now requires the `npm audit --audit-level=high` step to
  pass on the final candidate — run 47818765855 executed and CI
  fails on that step (extract-zip CVEs, PP-130); the audit step
  itself is unchanged and still fails on any High/Critical.
- **Gate status:** PP-130 RESOLVED (defect) / BLOCKED (gate) — the
  defect is fixed in source; the gate stays red until a real CI run
  executes green. No audit output was fabricated; no finding was
  suppressed; no exit status was manipulated.

### PP-131 — smoke job separated from the audit job

- **Problem:** CI run 47818765855 — the audit step failed inside the
  single Linux job, so the smoke step never ran and the run
  collected no application diagnostics.
- **Fix:** `test`, `security-audit`, `smoke` and `package-win` are
  now separate jobs with no `needs` between them; `release-gate`
  needs all four with `if: always()` and exits 1 unless every
  required job succeeded. The gate still fails when security fails.
  The smoke script (`tests/live-electron-check.cjs`) now also
  asserts a real save operation in the 720p viewport: `persist()`
  writes `penguinPeaksSaveV1`, the page reloads, and the save is
  still present and parses as JSON. Verified: YAML parses (5 jobs);
  `tests/test-pp131.js` asserts the separation + gate semantics +
  that the audit step was not weakened; live-electron-check re-run
  on the migrated tip **exit 0, errorCount 0**
  (`tests/evidence/m2-live-electron.json`): gameplay 640x400
  playing (fish 0, hearts 3), slide speed 7.2, settings 720p
  visible, `save720` persisted (688 bytes), `saveReload720`
  present + parses, start 1080p fits. FPS samples 1.0 / 0.7 are
  SwiftShader-under-load floors, NOT hardware performance claims.
- **Flakes found and fixed while re-running the smoke check
  (recorded honestly, not hidden):** the first two re-runs on this
  tip were inconclusive under extreme VM load (load avg up to
  19.77, other workstreams running): run 1 — the Electron page
  never appeared within the 30 s launch poll; run 2 — the gameplay
  eval threw `window.__game` undefined after the Start click. An
  instrumented probe then proved the game itself stays playing
  with `__game` present for 40 s after Start — the failure was the
  harness's fixed waits against a script that takes 10-30 s to
  (re-)evaluate under load. Fix, same pattern WS-CI used at launch:
  a `waitForGame()` poll (up to 60 s) after each Start click, plus
  per-viewport progress logging so an interrupted run leaves a
  trail. Run 3 then ended with exit 0 reported by the shell but an
  empty log and no report file — inconclusive, cause not
  established, NOT counted as a pass; run 4 (above) is the clean
  evidence. The smoke check is timing-sensitive under load by
  construction; on the GitHub runner it runs without the competing
  workstreams.
- **Owner-side follow-up (not a file change):** mark
  `release-gate` as the required status check in branch
  protection.

### Dependency table — update (2026-12-07, WS-SEC2)

| Dependency | Version (declared → installed) | Advisory status (checked 2026-12-07) |
|------------|-------------------------------|----------------------------------------|
| `@electron/packager` | `^20.3.1` → **20.3.1** | No applying advisories (OSV). Maintained successor to deprecated electron-packager; extracts via @electron-internal/extract-zip. |
| `electron-packager` | REMOVED | Was 17.1.2 (deprecated); sole introducer of extract-zip 2.0.1. |
| `extract-zip` | REMOVED from tree | Was 2.0.1, 2 High advisories (GHSA-7pqw-9j4j-h8q3, GHSA-jmr9-qjv8-65gv), no patched version. No longer present (lockfile + installed tree + `npm ls`). |
| `@electron-internal/extract-zip` | `^1.0.1` → **1.0.10** (lockfile) | No OSV advisories for 1.0.10 or 1.0.11. |
| `@electron/asar` (direct, for scripts/tests) | `^3.4.1` → **3.4.1** | No applying advisories; kept at 3.x because v4 is ESM-only and CJS scripts require() it. Brings glob 7.2.3 (1 Medium, below audit bar — see below). |
| `glob` | 7.2.3 (via @electron/asar 3.4.1) | **1 Medium:** GHSA-c6wh-w8c3-cv3g, fixed only in glob 14. Below the `--audit-level=high` bar; packaging-only use over constant ignore patterns. Residual, dispositioned. |
| `electron` | `^45.6.1` → **45.6.1** | No applying advisories. Unchanged. |

## Findings

| ID | Sev | File:line | Finding | Recommended fix | Owner | Status |
|----|-----|-----------|---------|-----------------|---------------|
| SEC-01 | **High** | `app/index.html:816-820, 931-936, 945, 958-960` | **PP-25 — stored XSS via saved key bindings.** `loadSave()` accepts any array of strings as bindings (only `typeof c==='string'` is checked). `prettyKey()` does substring replaces only, no escaping. `bindingLabel()` output is interpolated into `innerHTML` in `renderControlsHelp()` (:945) and the settings panel `row()` (:958-960). A crafted binding executes script on next render. **Proof (exact code, Node):** save `bindings.forward=["</b><img src=x onerror=alert(document.domain)>"]` → validation accepts it → `prettyKey` returns it unchanged → sink receives `<b></b><img src=x onerror=alert(document.domain)></b> Move`. In-app rebinding cannot plant this (keydown handler stores only real `e.code` values, :1037-1042); only a hand-edited `localStorage` save or another local process writing the profile can. All other saved fields are safe: numbers are type/range-checked and clamped (:796-815), `ach` only accepts `===true` flags and is only read against the hardcoded `ACHIEVEMENTS` list, `unlockedWorld` is clamped 1..3. All other `innerHTML` sites use constants or clamped numbers only (`renderPanels` :886-900, `renderLevelSelect` :1219, `medalLines`/`winGame`/`gameOver` :1263-1310, `elLevel` :737). | Validate bindings against an allowlist of real `KeyboardEvent.code` values (and a length cap) on load; render binding labels with `textContent` (or an escape function) instead of `innerHTML`. | WS-B (PP-25) | CLOSED (WS-B; see the re-verification section) |
| SEC-02 | Medium | `app/index.html:1-8` (head) | **No Content Security Policy.** No `<meta http-equiv="Content-Security-Policy">` and no `webRequest.onHeadersReceived` CSP in `main.js` (checklist #7). **Important nuance:** a naive `script-src 'self'` CSP would break the game, because the whole game is one large inline `<script>` (:197). And with `'unsafe-inline'` added to keep it working, an `img onerror` payload like SEC-01 would still execute. So CSP is defense-in-depth here, **not** a complete fix for SEC-01 — the real fix is escaping/allowlisting. A durable CSP needs the game JS moved to an external file (or a `sha256-…` hash of the inline script). | Move game JS to an external local file, then add `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; media-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">` (tighten after testing; `style-src 'unsafe-inline'` is needed today because styles are inline). | WS-B | CLOSED (WS-B; see the re-verification section) |
| SEC-03 | Medium | `main.js` (whole file — handler absent) | **No navigation / new-window limits** (checklist #13/#14). No `will-navigate` handler and no `setWindowOpenHandler`. Today there is no live trigger: zero `<a>` tags, zero `window.open`/`location=` calls in `app/index.html`, no links of any kind. The gap matters in combination with SEC-01: an XSS payload could navigate the window or open a new window to remote content. | In `main.js`, add `app.on('web-contents-created', …)` with a `will-navigate` handler that `preventDefault()`s everything except the local `file://` game page, and a `setWindowOpenHandler` returning `{action:'deny'}`. ~15 lines, no behaviour change for legitimate play. | WS-B | CLOSED (WS-B; see the re-verification section) |
| SEC-04 | Medium | `main.js:92` | **`file://` protocol instead of a custom protocol** (checklist #18). `mainWindow.loadFile(...)` serves the game from `file://`. Per the Electron docs, `file://` pages "have unilateral access to every file on your machine", so an XSS (SEC-01) can be escalated to reading local files. The `grantFileProtocolExtraPrivileges` fuse is also at its default **Enabled** (see SEC-05). | Serve the game from a custom protocol via `protocol.handle` (e.g. `app://`) limited to the `app/` directory, or at minimum disable the `grantFileProtocolExtraPrivileges` fuse at packaging time. | WS-B / Phase Q | DISPOSITIONED 2026-12-07 (WS-PROD, PP-123) — neither mitigation is available: a custom protocol was not implemented, and the fuse flip BREAKS the shipped game (file:// asar fails to load, ERR_FILE_NOT_FOUND, reproduced 4/4). Residual risk accepted with compensating controls (sandboxed renderer, no Node, no remote content, CSP connect-src 'none', SEC-01 fixed, no IPC/shell/webviews). Revisit only if the game stops loading from file://. |
| SEC-05 | Medium | `package.json:10` (`pack:win32`), `main.js` (no fuse step) | **Production fuses not flipped** (checklist #19). No `@electron/fuses` step exists anywhere in the repo. Defaults (verified against the Electron fuses doc, fetched 2026-12-04): `runAsNode` **Enabled**, `nodeOptions` **Enabled**, `nodeCliInspect` **Enabled** — so a local script that can launch the binary with `ELECTRON_RUN_AS_NODE=1`, `NODE_OPTIONS`, or `--inspect` gets a Node/inspector process with the user's privileges. Precondition is local execution; this is a living-off-the-land hardening gap, not a remote hole. (`cookieEncryption` default Disabled is N/A — the game stores no cookies; `onlyLoadAppFromAsar`/`embeddedAsarIntegrityValidation` are moot without asar, see SEC-08.) | At packaging time, flip `RunAsNode`, `EnableNodeOptionsEnvironmentVariable` and `EnableNodeCliInspectArguments` off (and `EnableEmbeddedAsarIntegrityValidation` on once asar is enabled) with `@electron/fuses`, and verify with `npx @electron/fuses read`. Do NOT flip `GrantFileProtocolExtraPrivileges` — PP-123 proves it breaks the shipped game. | Phase Q (packaging) | CLOSED 2026-12-06 (WS-F93, PP-100); REVISED 2026-12-07 (WS-PROD, PP-123 — four fuses, not five) |
| SEC-06 | Medium | `app/index.html:1733` | **PP-26 — `window.__game` ships in the production build.** No production/test build flag exists; there is no build step at all (`app/index.html` is shipped as-is, see SEC-08). The hook exposes the live game state and full control: `G`, `save` (the live `saveData` object), `winGame()`, `gameOver()`, `unlockAch()`, `setBinding()`, `startGameAtWorld()`, `hurtPlayer()`, `persist()`, `loadSave()`, `platforms`, `enemies`, `penguin`, `renderer`, `camera`. Anyone who can run JS in the renderer can grant wins/achievements and rewrite saves. **Honest scope:** this is a local cheat surface, NOT a remote exploit — `devTools: false` (`main.js:85`), no menu, no IPC, sandboxed renderer with no Node access. The only in-app way to execute renderer JS is the SEC-01 injection or launching the binary with a CDP port (local user action; the test drivers do exactly this). Tests depend on it (`tests/harness.js:309-310` requires `__game`; `tests/test-pp10.js:70,78` calls `winGame()` directly), so the fix must keep a test-build path. | Add a build flag (e.g. `PP_TEST_BUILD=1` env at packaging, or a `window.__PP_TEST__` gate stripped by a pack-time transform) so the shipped build omits `__game` while test builds keep it. Do not just delete it — the regression suite needs it. | WS-B (PP-26) | CLOSED (WS-B; see the re-verification section) |
| SEC-07 | Low | `main.js` (handler absent) | **No permission-request handler** (checklist #5). The docs state Electron **auto-approves all permission requests by default** unless a handler is set. No permission-requesting API is used anywhere (`getUserMedia`/`geolocation`/`Notification`/`requestPermission`: zero hits in `main.js` + `app/index.html`), so nothing can be requested today; this is defense-in-depth for a future/compromised renderer. | Add `session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(false))` after `app.whenReady()`. One line, zero behaviour change today. | WS-B | CLOSED (WS-B; see the re-verification section) |
| SEC-08 | Low | `package.json:10` (`pack:win32`); `.gitignore` | **Pack script ships test/dev artefacts and uses no asar.** Verified against the installed electron-packager 17.1.2 source: `prune` defaults to `true` (`src/platform.js:19-21`, `src/cli.js:34`), so devDependencies are pruned — good. But `DEFAULT_IGNORES` (`src/copy-filter.js:10-16`) exclude only `package-lock.json`, `.git`, `node_modules/.bin`, `.o/.obj` and junk files; the pack script adds no `--ignore`. So a naive `npm run pack:win32` copies `tests/` (harness + drivers that document exactly how to drive `__game`), `docs/`, `AUDIT_*.md`, `VERIFICATION.md`, `STATUS.md`, `scripts/`, the root web-demo `index.html` + duplicate `assets/three.min.js` into `resources/app`. And `asar` defaults to `false` (`src/common.js:41-52`), so the shipped game source is plain editable files — a user or local process can edit `app/index.html` and the game runs the modified code, which also makes SEC-06 unstrippable by packaging alone. **Not verified by an actual pack run** (not this workstream's scope; WS-Q owns packaging) — confirm on the first real `dist/` listing. | Add `--asar --ignore="^(/(tests|docs|scripts|src|assets|node_modules|\\.github|dist)|/(index\\.html|AUDIT_.*|VERIFICATION\\.md|STATUS\\.md|README\\.md|THIRD_PARTY_NOTICES\\.md|\\.gitignore))"` (or equivalent) to `pack:win32`, and verify the `dist/` contents on the first packaging run. Enforce an asar ALLOWLIST in `verify-package.cjs` — a denylist misses `node_modules/` (PP-122). | Phase Q (packaging) | CLOSED 2026-12-06 (WS-F93, PP-100); REVISED 2026-12-07 (WS-PROD, PP-122 — `node_modules` excluded outright, allowlist enforced) |
| SEC-09 | Low | `package.json:3`, `package-lock.json` | **Electron current.** Pinned `^45.6.1`, installed `45.6.1` (Chromium 156.0.8078.129, Node 24.22.3), latest stable in the 45 line (2026-12-07). 45.x is supported until 2027-04-27. History: the finding was filed when the pin was 45.5.0 (2026-11-24, Chromium 156.0.8078.109); no known advisories were found for 45.5.0 (Vulert lists it as unaffected; the Oct-2026 Electron GHSA batch — e.g. GHSA-2P8C-GR87-2676, GHSA-3QXV-5XGR-Q7W9, GHSA-997Q-GVVC-JWMX, GHSA-X562-297C-G43G — affects pre-45.0.0-alpha / early-45 ranges and is fixed before 45.5.0). The `^` range means a fresh install already resolves to 45.6.x. | Done — bumped to `45.6.1` and re-pinned (PP-37 CLOSED 2026-12-07); re-run the full suite + a live Electron win at release time. Do not jump major versions without the breaking-changes review. | WS-B / coordinator at release time | CLOSED 2026-12-07 (WS-PROD) — 45.6.1 installed + pinned (`package.json` `^45.6.1`, lockfile 45.6.1), verified latest stable 45.x (endoflife.date + npm, 2026-12-07); suite 109/109 green + live probe boots on it. 46.0.0 stable due 2027-01-05; re-check at release time. |
| SEC-10 | Low | `app/assets/three.min.js`, `assets/three.min.js` | **Three.js r186 is one minor behind latest (r187, 2026-10-30) and the bundle includes unused addons.** `Wd="186"` confirmed in the minified source; both copies are byte-identical (md5 `64991b18d67d8173ca63b69723a61016`, 865,452 bytes). Known three.js CVEs predate r186 by years (CVE-2020-28496 ReDoS fixed in 0.125.0; CVE-2022-0177 was rejected and in any case fixed in 0.137.0); no advisories found for r186. The bundle also ships addons the game never uses (`OrbitControls`, `GLTFLoader`, `EffectComposer`, `RoomEnvironment`, `CSS2DRenderer`, …) — dead code in the shipped file. THIRD_PARTY_NOTICES.md is accurate except for one detail: it says the MIT licence is in "the license header inside `three.min.js`" — there is no header comment (file starts with the minified IIFE); the licence lives in a `/*! Bundled license information … SPDX-License-Identifier: MIT */` trailer at the end of the file. | Rebuild from three r187 (or latest) at release time and re-run the suite; prefer a bundle with only the modules used, or accept the dead code and note it. Fix the one inaccurate sentence in THIRD_PARTY_NOTICES.md (licence is in the file trailer, not a header). | WS-B (docs fix) | DISPOSITIONED 2026-12-07 (WS-PROD) — r186 KEPT for this build: no advisories for r186; r187 (latest, 2026-10-30) removes code deprecated in r177 and changes environment lighting/viewport/shader APIs, so rebuilding the UMD bundle needs the migration guide + full re-verification. The THIRD_PARTY_NOTICES.md licence-pointer fix is DONE. Rebuild decision is a release-time item, not a production-pack item. |

## Post-audit resolutions (2026-12-06, WS-F93, PP-100)

- **SEC-05 CLOSED.** `pack:win32` now runs `scripts/flip-fuses.mjs`
  (`@electron/fuses` 2.1.3) after electron-packager: `RunAsNode`,
  `EnableNodeOptionsEnvironmentVariable`,
  `EnableNodeCliInspectArguments` and
  `GrantFileProtocolExtraPrivileges` off,
  `EnableEmbeddedAsarIntegrityValidation` on, verified by read-back
  (and re-verified with `--check`). Proven on a Linux probe pack
  (Electron 45.6.1): all five read back at their production values
  and the flipped binary launches. Checklist #19 is now compliant in
  the packaged build.
- **SEC-08 CLOSED.** `pack:win32` now passes `--asar` plus the
  `--ignore` list (tests/docs/scripts/src/assets/.github/dist, root
  web-demo `index.html`, root md files, `.gitignore`); the
  minimal-file policy is documented in
  `docs/release/PACKAGING_POLICY.md` and enforced by
  `scripts/verify-package.cjs` (inspects the actual asar contents).
  Proven on a Linux probe pack: `resources/app.asar` (8 entries, the
  shipping set only), no loose `resources/app/`, zero non-shipping
  entries. The first real Windows `dist/` listing is still owed as evidence
  from the CI artifact (run 47818765855, Windows packaging passed,
  artifact uploaded) — the Linux probe proves the mechanism, not
  the Windows binary.

## Post-audit resolutions (2026-12-07, WS-PROD, PP-122/PP-123)

- **SEC-05 REVISED (PP-123).** The five-fuse policy above is
  corrected to FOUR fuses: `GrantFileProtocolExtraPrivileges` is
  **not** flipped — disabling it makes Electron 45.6.1 refuse to
  load the game's own `file://…/app.asar/app/index.html`
  (`ERR_FILE_NOT_FOUND`, reproduced 4/4 in a controlled single-fuse
  matrix; restoring the fuse makes the same packs load). The other
  four flip and read back correctly on the probe binary. The
  WS-F93 "all-five loads" observation is superseded (recorded in
  `PACKAGING_POLICY.md`).
- **SEC-08 REVISED (PP-122).** `pack:win32` `--ignore` now also
  excludes `node_modules` outright: the first probe pack on
  2026-12-07 shipped a 14,185,846-byte, 548-entry asar — ~540 files
  from the `electron` npm package's production dependencies — and the
  old denylist verifier PASSED it. `verify-package.cjs` now enforces
  an ALLOWLIST (exactly the 5 shipping files); the strengthened
  verifier fails the old bloated asar, and the re-packed asar is
  1,307,917 bytes / 7 entries with verification PASSED.
- **SEC-04 DISPOSITIONED (PP-123).** The fuse mitigation is
  unavailable (see above) and a custom protocol was not
  implemented; residual risk accepted with compensating controls
  (sandboxed renderer, no Node, no remote content, CSP
  `connect-src 'none'`, SEC-01 fixed, no IPC/shell/webviews).
- **SEC-09 CLOSED.** 45.6.1 installed + pinned, verified the latest
  stable 45.x (endoflife.date + npm, 2026-12-07); suite green, live
  probe boots on it. Re-check at release time.
- **SEC-10 DISPOSITIONED.** r186 kept; r187 rebuild deferred to
  release time (migration-guide review + full re-verification
  needed). The `THIRD_PARTY_NOTICES.md` licence-pointer fix is DONE.

## Electron security checklist (official tutorial, fetched 2026-12-04)

16 compliant · 3 N/A · 0 non-compliant · 1 dispositioned (#18, file:// — PP-123). Evidence is `main.js` unless noted. (Was 10 compliant · 3 N/A · 6 non-compliant · 1 partial at the WS-N audit, 2026-12-04; updated by WS-B, WS-F93 and WS-PROD through 2026-12-07.)

| # | Recommendation | Verdict | Evidence |
|---|----------------|---------|----------|
| 1 | Only load secure content | ✅ Compliant | `main.js:92` `loadFile(app/index.html)` only; zero `http://`/`https://` strings in `app/index.html` (grep count 0); no CDN, analytics or telemetry |
| 2 | Do not enable Node integration for remote content | ✅ Compliant | `main.js:82` `nodeIntegration: false`; no remote content exists at all |
| 3 | Enable context isolation | ✅ Compliant | `main.js:83` `contextIsolation: true` |
| 4 | Enable process sandboxing | ✅ Compliant | `main.js:84` `sandbox: true` |
| 5 | `ses.setPermissionRequestHandler()` for sessions loading remote content | ✅ Compliant | `main.js:111` denies all permission requests (WS-B; SEC-07 CLOSED) |
| 6 | Do not disable `webSecurity` | ✅ Compliant | Not set anywhere → default `true` |
| 7 | Define a Content Security Policy | ✅ Compliant | CSP meta tag in `app/index.html` head (SEC-02/PP-33 CLOSED); honest limit recorded: `'unsafe-inline'` is required while the game JS is inline, so the CSP alone would NOT neutralise an injected inline handler — PP-25's allowlist + escaping is the real fix |
| 8 | Do not enable `allowRunningInsecureContent` | ✅ Compliant | Not set → default `false` |
| 9 | Do not enable experimental features | ✅ Compliant | `experimentalFeatures` never set |
| 10 | Do not use `enableBlinkFeatures` | ✅ Compliant | Never set |
| 11 | `<webview>`: do not use `allowpopups` | N/A | No `<webview>` anywhere |
| 12 | `<webview>`: verify options before creation | N/A | No webviews; no `will-attach-webview` handler needed |
| 13 | Disable or limit navigation | ✅ Compliant | `main.js:109` `will-navigate` handler prevents all navigation (WS-B; SEC-03 CLOSED) |
| 14 | Disable or limit creation of new windows | ✅ Compliant | `main.js:108` `setWindowOpenHandler` returns `{action:'deny'}` (WS-B; SEC-03 CLOSED) |
| 15 | Do not use `shell.openExternal` with untrusted content | ✅ Compliant | `shell` never imported or used in `main.js` or the renderer |
| 16 | Use a current version of Electron | ✅ Compliant | 45.6.1 installed + pinned, verified the latest stable 45.x on 2026-12-07 (WS-PROD; SEC-09 CLOSED); supported to 2027-04-27 |
| 17 | Validate the `sender` of all IPC messages | N/A | No IPC at all: no `ipcMain`/`ipcRenderer`/`preload`/`contextBridge` anywhere |
| 18 | Avoid `file://`, prefer custom protocols | ⚠️ Dispositioned | Still `file://` (`main.js` `loadFile`); custom protocol not implemented and the fuse mitigation is unusable (PP-123: flipping `GrantFileProtocolExtraPrivileges` breaks asar loading). Residual risk accepted with compensating controls — see SEC-04 disposition (SEC-04) |
| 19 | Check which fuses you can change | ✅ Compliant | Four production fuses flip at pack time and read back correctly on the probe binary (SEC-05 CLOSED, revised PP-123 — the fifth fuse is deliberately not flipped because it breaks the game) |
| 20 | Do not expose Electron APIs to untrusted web content | ✅ Compliant | No preload, no `contextBridge`, no IPC; the only renderer global is first-party `window.__game` (game state, not Electron APIs) |

Other main-process hardening observed (not in the 20, all good): single-instance
lock (`main.js:26-38`), `Menu.setApplicationMenu(null)` + `autoHideMenuBar`
(`main.js:88-89`), `devTools: false` (`main.js:85`), GPU diagnostics logged only
to stdout. Environment-controlled test hooks are local-only and off by default:
`PP_SOFTWARE_RENDERING`/`PP_COMPAT_MODE` (`main.js:17-23`, appends
`enable-unsafe-swiftshader` only when opted in) and `PP_TEST_USER_DATA`
(`main.js:30-32`, redirects the profile dir for tests). `PP_WIDTH`/`PP_HEIGHT`
(`main.js:76-77`) only size the window. None of these is reachable from the game
or from any remote party.

## Dependency table

| Dependency | Version (declared → installed) | Role | Licence | Advisory status (checked 2026-12-04) |
|------------|-------------------------------|------|---------|----------------------------------------|
| `electron` | `^45.6.1` → **45.6.1** | Production runtime (only prod dep) | MIT | No known advisories for 45.6.1 found. **Latest stable 45.x as of 2026-12-07** (endoflife.date + npm, checked by WS-PROD; supported to 2027-04-27; 46.0.0 stable due 2027-01-05). Chromium 156.0.8078.109, Node 24.22.3 |
| `three` (bundled file, not an npm dep) | **r186** (`Wd="186"`, md5 `64991b18…`, 865,452 B) | 3D rendering, local file `app/assets/three.min.js` + identical `assets/three.min.js` | MIT (SPDX trailer at end of file; `THIRD_PARTY_NOTICES.md` slightly misstates its location — SEC-10) | No advisories for r186 found; known three CVEs fixed in ≤0.137.0. One minor behind r187. Provenance: `scripts/sync-web-demo.js` (PP-09) keeps the two copies in sync; the file was **not** line-audited (minified vendor bundle) |
| `electron-packager` | `^17.1.2` → **17.1.2** | devDependency only (packaging tool, pruned from the shipped app) | BSD-2-Clause | No known vulnerabilities in 17.1.2 (Vulert/Snyk: unaffected). **Deprecated on npm** — registry message says use `@electron/packager` (≥18, latest 20.3.1). Dev-only, so this is hygiene, not a shipped risk. Only known historical advisory is CVE-2016-10534 (low, ≤7.0.0) |
| Transitive (lockfile) | 164 packages, `package-lock.json` v3 | Build/dev only | — | **Not individually reviewed: `npm audit` could not run** — the sandbox registry policy returns `403 policy_denied` on `POST /-/npm/v1/security/audits/quick` (attempted 2026-12-04, both `--omit=dev` and full). Integrity hashes are present in the lockfile (spot-checked: `electron` entry has an `integrity` hash). Re-run `npm audit` outside this sandbox before release. |

## Runtime network behaviour — VERIFICATION.md claim check

**Claim (VERIFICATION.md:30,149):** "exactly 2 `file://` requests, both 200 —
zero external hosts", observed with a CDP driver (`driver/route-v3.mjs`,
285 s winning run, 20/20 fish).

**Source-level corroboration (this workstream):** the claim is exactly what
the code predicts. `app/index.html` contains **zero** occurrences of `http`
(grep count 0), no `fetch`/`XMLHttpRequest`/`WebSocket`/`EventSource`, no
`navigator.sendBeacon`, no `<a>`/`<link>` to remote targets, no
`window.open`, no `location` navigation, no `shell.openExternal`, no IPC.
The only subresource is the local `<script src="assets/three.min.js">`
(:196) plus the inline game script (:197) and a `data:,` favicon (:7).
So a cold load is precisely 2 `file://` requests: `index.html` itself and
`three.min.js` — matching the CDP observation. `main.js` performs no network
calls (it only logs the local save path and GPU diagnostics to stdout).

**Caveat (do not overstate):** the CDP driver scripts (`driver/route-v3.mjs`,
`cdp.mjs`) are **not in this repo** — `VERIFICATION.md:14` references a
`driver/` directory that does not exist in this worktree, and the test logs
under `tests/logs/` contain no network capture. I did **not** re-run the CDP
observation in this workstream, so the "2 requests, 200, zero external
hosts" figure is corroborated by code inspection but not independently
re-measured here. Nothing in the code can fetch remotely: there is no code
path — not even a dormant one — that could access the network at runtime.
The only network-adjacent behaviour in the repo is build-time: `npm audit`
(registry) and electron-packager downloading the Electron binary at pack time.

**Re-measurement (WS-PROD, 2026-12-07):** the caveat above is now partly
lifted. `tests/prod-pack-probe.cjs` re-measures the network behaviour
against the PACKED binary (Electron 45.6.1, CDP Network domain): after
cold boot + a reload (the reload is what makes the 2 local fetches
observable), the probe records exactly **2 `file://` requests**
(`index.html`, `three.min.js`), **zero `http(s)://` requests**, zero
external hosts, before and after play + a real settings persist. This
is a live measurement on the production pack, not the web demo —
evidence: `tests/evidence/prod-pack-probe.json`.

## Secrets, personal data, and saved-data handling

- **Secrets/credentials:** none found. Repo-wide grep for
  `api[_-]?key|secret|password|token|bearer|private[_-]?key|BEGIN … PRIVATE
  KEY|ghp_|AKIA…` (excluding `node_modules` and the lockfile) returned zero
  hits. No `.env`, no credentials files, no tokens in code, docs or tests.
- **Personal data:** only the author's name/handle `Pavithran-R-A`
  (`package.json` author field, `THIRD_PARTY_NOTICES.md`). No player PII is
  collected: saves are local-only game progress (`localStorage` key
  `penguinPeaksSaveV1`, stored under the app's `userData` folder on desktop),
  no account, no analytics, no telemetry. The settings panel honestly states
  this (`app/index.html:974`).
- **Saved-data validation (PP-25 surface):** `loadSave()` (:778-823) validates
  well everywhere except bindings — see SEC-01. Numbers are type-checked,
  finite-checked and clamped (`bestZone` 0..8, counters ≥0, `bestTime` ≥0,
  `unlockedWorld` 1..3); `ach` only accepts `===true` flags and is only read
  against hardcoded achievement definitions, so arbitrary keys are inert;
  malformed JSON shows a visible error instead of silently wiping progress
  and sets `G.saveError`. `persist()` reports write failures visibly too.
  A corrupt/hand-edited save can therefore inflate progress numbers only
  within the clamped ranges (e.g. `bestZone` maxes at 8/world) — a local
  cheat, not a security issue — except for the bindings string path, which
  is code execution, not number inflation.

## `window.__game` — what it can mutate

`app/index.html:1733` exposes, unconditionally, in every build:

- **Live mutable state:** `G` (entire game state object), `save` (live
  `saveData`), `settings` (live settings object), `keys`, `platforms`,
  `enemies`, `fishes`, `checkpoints`, `penguin`, `camera`, `renderer`.
- **Game-flow control:** `winGame()`, `gameOver()`, `startGame()`,
  `resetGame()`, `startGameAtWorld(n)`, `hurtPlayer()`, `unlockAch(id)`,
  `openPanel()`/`closePanels()`, `showTeach()`, `setBinding()`,
  `applySettings()`, `loadSave()`, `persist()`, `pollGamepad()`,
  `musicTick()`, `spawnBurst()`, `platformAt()`, plus input internals
  (`_input`, `clearAllInput`, `handleFocusLoss`, `clearTransientInput`,
  `clearQueuedActions`) and read-only getters (`slideHeld`, `toneCalls`,
  `shake`, `rebinding`, `gamepadActive`, `achQueueLen`).
- **Assessment:** full local cheat/debug control. It is **not** a remote
  exploit: there is no remote party, no IPC, and the sandboxed renderer has
  no Node access, so the worst case is a local user granting themselves
  wins/achievements — the same thing editing the localStorage save already
  allows. It must still be compiled out of production (PP-26, SEC-06)
  because it is the documented production/test boundary, it trivialises
  any future competitive records (speedrun times, medals), and it is the
  first thing the shipped test files teach a reader to use (SEC-08).

## Production vs test build boundaries

- **No production/test flag exists.** There is no build step, no bundler,
  no `NODE_ENV` check, no pack-time transform: the shipped
  `app/index.html` is the same file the tests execute. `__game` is present
  in every build (SEC-06).
- Test-only hooks are environment-gated and off by default, but they are
  **not** compiled out either: `PP_TEST_USER_DATA` (`main.js:30-32`) and
  `PP_SOFTWARE_RENDERING`/`PP_COMPAT_MODE` (`main.js:17-23`) are honoured
  by the shipped binary whenever the launching environment sets them. A
  local user can already do equivalent things by launching the binary, so
  this is noted, not scored — but a hardened release build should ignore
  test env vars unless built as a test build.
- `devTools: false` (`main.js:85`) is set in all builds, and the pack
  script (`package.json:10`) passes no `--remote-debugging-port` or
  debug flags. The CDP-based test drivers launch the app themselves with
  debugging enabled; that is a test-launch property, not a shipped one.
- The CI pipeline (`.github/workflows/ci.yml`) exists and has executed
  (run 47818765855); the automated gate fails on the security audit
  (PP-130), so a debug hook or a vulnerable dependency slipping into
  a release candidate is still caught by the gate — the gate is red,
  not absent.

## Limitations of this audit

1. `npm audit` is blocked by the sandbox registry policy (`403
   policy_denied` on the audit endpoint) — transitive dev-dependency
   advisories were not checked; re-run outside this sandbox before release.
2. The CDP network observation was corroborated from source, not re-run
   (driver scripts not in repo — see above).
3. `three.min.js` was version/licence/hash-verified, not line-audited
   (minified vendor code; reviewed via version, provenance and advisory
   sources instead, per mission §4).
4. No Windows execution was performed in this workstream; fuse states and
   packaged-app contents are as documented/defaulted, to be confirmed on
   the first real `dist/` listing (WS-Q).
5. Advisory checks are as of 2026-12-04 from public sources (Vulert,
   Snyk, endoflife.date, Electron release notes, GitHub Advisory Database
   entries surfaced via search). Re-check at release time; Electron ships
   a new patch roughly weekly.

## What must happen before the §24 security gate passes

1. ~~SEC-01 fixed by WS-B (PP-25) and re-verified with a regression test
   that loads a save containing a crafted binding and asserts no script
   execution (e.g. `onerror` handler never fires, label renders as text).~~
   **DONE** — WS-B fix, re-verified 2026-12-07 (`tests/test-pp25.js`
   green in the full suite).
2. ~~SEC-06 fixed by WS-B (PP-26): production builds omit `__game`; test
   builds keep it; verify by grepping the packaged `app/index.html`.~~
   **DONE** — WS-B fix; live probe confirms no `window.__game` in the
   packed build.
3. ~~SEC-02/03/04/05/07 addressed (CSP + navigation/window guards +
   permission handler + custom protocol or fuse flips) — or explicitly
   deferred with a recorded owner decision and a re-check date.~~
   **DONE except SEC-04, which is DISPOSITIONED** — SEC-02/03/05/07
   closed (CSP, navigation/window guards, permission handler, four
   fuses); SEC-04 dispositioned as accepted residual risk (PP-123:
   custom protocol not implemented, fuse mitigation unusable).
4. `npm audit` re-run clean outside this sandbox; Electron bumped to the
   latest 45.x patch with the suite green — **STILL OPEN (audit
   blocked: 403 `policy_denied`, re-confirmed 2026-12-07); Electron
   bump DONE (45.6.1, latest 45.x, suite green).**
5. ~~First `dist/` listing verified: asar on, `tests/`/`docs/`/`scripts/`
   excluded, fuses read back as flipped.~~ **PARTIALLY DONE** — Linux
   probe pack verified (asar 1,307,917 B / 7 entries, allowlist
   PASSED, 4 fuses read back, binary boots). **Windows `dist/`
   listing + boot still owed** (the CI `package-win` step HAS run —
   run 47818765855, artifact uploaded; the listing is still owed
   as evidence from that artifact).
