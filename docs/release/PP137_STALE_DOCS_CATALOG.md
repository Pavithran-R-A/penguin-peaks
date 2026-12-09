# PP-137 — Stale release documentation catalog (WS-REPRO125)

Reproduction-only catalog. No doc was fixed in this wave; the fix
wave owns the updates. Base: `ef33348` (2026-12-07). "Current
evidence" means: the shipped source on this tip (`package.json`
Electron `^45.6.1`; 8 worlds / 24 levels / 207 fish;
`validate-release.js` PASS; suite 114/114), the WS-PROD Linux
probe pack, and the owner brief §2 checkpoint — GitHub Actions
run **47818765855** HAS executed (remote regression step passed,
remote architecture step passed, Windows packaging passed,
package verification passed, Windows artifact uploaded,
artifact SHA-256 `4402d3cb…`; overall CI failed on the **security
audit**, not on billing; no published GitHub releases).

## Method

A claim is catalogued as **STALE-LIVE** when a doc presents it in
the present tense as the current state. Dated historical records
(CHANGELOG entries, TEST_MATRIX dated run records, DEFECT_REGISTER
reproduction sections, RELEASE_VERIFICATION §2–§8 rows that carry
their own commit/date, and currency notes explicitly dated to an
earlier tip) are legitimate history and are NOT catalogued as
stale — they are listed under "Checked, not stale" so the fix wave
does not "fix" history. Superseded currency-note layers are
catalogued only where a reader scanning the doc meets the old
figure before the current one with no "superseded" marker.

Proving test: `tests/test-pp137-repro.js` asserts the STALE-LIVE
strings below are absent; it fails on the base tip and passes
once the fix wave updates the docs.

## A. GitHub Actions / billing — contradicted by run 47818765855

| # | File:line | Stale claim (verbatim gist) | Current evidence |
|---|---|---|---|
| A1 | `docs/release/RELEASE_CHECKLIST.md:21-22` | "no GitHub Actions run has ever executed (billing block, PP-38); the CI gate stays BLOCKED" (2026-12-05 currency note, never corrected by later notes) | Run 47818765855 executed; regression + architecture + Windows packaging passed; CI fails on the security audit (extract-zip CVEs, PP-130), not billing |
| A2 | `docs/release/RELEASE_CHECKLIST.md:89-93` (§1, "CI passing on exact release commit") | "no Actions run has ever executed: the account's Actions allowance is exhausted (billing block — do NOT touch billing). BLOCKED." | Same as A1 |
| A3 | `docs/release/RELEASE_CHECKLIST.md:246-248` | "first real CI `package-win` run (billing block pending) must confirm the win32 `dist/` listing" | The `package-win` step HAS run (run 47818765855, Windows packaging passed, artifact uploaded); the win32 `dist/` listing is owed as evidence, not as a first run |
| A4 | `docs/release/RELEASE_VERIFICATION.md:14-15` | "no GitHub Actions run has ever executed (billing block, PP-38)" | Same as A1 |
| A5 | `docs/release/RELEASE_VERIFICATION.md:70` (PP-38 row) | "No Actions run has executed (allowance exhausted — BLOCKED, not a test failure)" | Same as A1 |
| A6 | `docs/release/RELEASE_VERIFICATION.md:106` (packaged `dist/` row) | "no Actions run has ever executed (BLOCKED), so the step is validated locally only" | The CI packaging step HAS run; the row must cite run 47818765855 instead |
| A7 | `docs/release/SECURITY_REPORT.md:311` | "No CI pipeline exists in the repo (no GitHub Actions)" | `.github/workflows/ci.yml` exists since `0736fcd` and has executed (run 47818765855) |
| A8 | `docs/release/SECURITY_REPORT.md:87-88,128,360` | "Windows `dist/` + boot confirmation (CI `package-win`, billing block pending)" (three occurrences) | Same as A3 |
| A9 | `docs/release/PACKAGING_POLICY.md:251` | "(billing block pending)" for the Windows `dist/` listing | Same as A3 |
| A10 | `docs/release/REQUIREMENTS_TRACEABILITY.md:32,35` | "the CI *gate* stays BLOCKED on the exhausted GitHub Actions allowance"; "No Actions run has ever executed: the account's Actions allowance is exhausted (billing block)" | Same as A1; the gate now fails on the security audit |
| A11 | `docs/release/M4_QUALIFICATION.md:16-17` | "no GitHub Actions run has ever executed (billing block, PP-38)" | Same as A1 |

## B. Previous Electron versions — 45.5.0 presented as current

| # | File:line | Stale claim | Current evidence |
|---|---|---|---|
| B1 | `docs/release/ASSET_LICENSES.md:12` | "One third-party runtime: Electron 45.5.0 (MIT)" (summary) | `package.json`: `"electron": "^45.6.1"`; lockfile 45.6.1 (PP-37 closed 2026-12-07) |
| B2 | `docs/release/ASSET_LICENSES.md:40,44-48` (§1b) | "Electron 45.5.0 — MIT"; Declared `^45.5.0`; Installed 45.5.0 (Chromium 156.0.8078.109, Node 24.22.3); "One patch behind latest stable 45.6.1 — open defect PP-37"; "the lockfile pins 45.5.0. Bump + re-pin … required before release (PP-37)" | 45.6.1 installed + pinned; PP-37 CLOSED (see SECURITY_REPORT.md SEC-09 disposition, which already says so — the §1b table body was never updated to match its own disposition) |
| B3 | `docs/release/SECURITY_REPORT.md:104` (SEC-09 table row) | Body still states "Pinned `^45.5.0`, installed `45.5.0` … the lockfile pins 45.5.0" as the finding | Same as B1; the row's own disposition already records the 45.6.1 close |
| B4 | `docs/release/TEST_MATRIX.md:24` | "(Electron pinned 45.5.0, behind 45.6.1)" in the PP-38 context line | Same as B1 (verify the surrounding section's date when updating; the line reads as a current pin) |

## C. Wine required for Windows packaging — native Windows CI exists

| # | File:line | Stale claim | Current evidence |
|---|---|---|---|
| C1 | `docs/release/OWNER_ACTIONS.md:6` (item 1) | "Wine install approval — to stamp FileVersion metadata into the Windows exe. `wine64` 9.0 is available in Ubuntu noble/universe; the install confirmation timed out on 2026-11-27 and was not retried. Without this, the packaged exe ships with no version metadata." | `.github/workflows/ci.yml` runs `pack:win32` on `windows-latest`: electron-packager stamps win32 metadata natively on Windows, no Wine needed. The owner action is now "verify stamping on the CI artifact", not "approve a Wine install" |
| C2 | `docs/release/RELEASE_CHECKLIST.md:274` | "Wine install approval (exe version stamping) — owner-only." | Same as C1 |
| C3 | `docs/release/PACKAGING_POLICY.md:61-62` | "FileVersion/ProductVersion are NOT stamped — that needs Wine, owner-gated (`OWNER_ACTIONS.md` #1)" | Same as C1; also note the pack script DOES pass `--version-string.ProductName/FileDescription/CompanyName/LegalCopyright` — the unstamped part is only FileVersion/ProductVersion, which Windows CI stamping covers |
| C4 | `scripts/build-info.js:14-16` (comment, not one of the six docs) | "stamping the exe on Linux needs Wine … until a Windows (or Wine) packaging run" | A Windows packaging run now exists (run 47818765855); the "(or Wine)" fallback is obsolete as the primary route |

## D. Old campaign dimensions / previously incomplete worlds

| # | File:line | Stale claim | Current evidence |
|---|---|---|---|
| D1 | `docs/release/RELEASE_CHECKLIST.md:18-19` | Re-based to `96c4bb7` "(69/69, 6 worlds / 12 levels / 99 fish)" | Superseded re-base layer; current is 114/114, 8 worlds / 24 levels / 207 fish (WS-FIX4 note, same doc). A reader scanning the header meets 6/12/99 first |
| D2 | `docs/release/RELEASE_CHECKLIST.md:27-28` | Re-based to `fadec89` "(71/71, 6 worlds / 12 levels / 99 fish)" | Same as D1 |
| D3 | `docs/release/RELEASE_CHECKLIST.md:34,39` | Re-based to the `ws-camp123` tip "(6 worlds / 18 levels / 153 fish)"; "PP-84 gate still FAILS by design (18/24 levels, 6/8 worlds — Worlds 7–8 pending with WS-CAMP78)" | Worlds 7–8 landed (WS-CAMP78B); campaign complete 8/24/207; PP-84 gate PASSES |
| D4 | `docs/release/RELEASE_VERIFICATION.md:10-11,20-21` | Re-based to `96c4bb7` "(69/69, 6 worlds / 12 levels / 99 fish)"; re-based to `fadec89` "(71/71, 6 worlds / 12 levels / 99 fish)" | Same as D1 |
| D5 | `docs/release/ASSET_LICENSES.md:17-20` | "Worlds 6–8 art is designed but NOT yet built. There are no art assets for Worlds 6–8 to license yet" | Worlds 6–8 built (W6 WS-W6 2026-12-05; W7–8 WS-CAMP78/78B 2026-12-07); campaign complete |
| D6 | `docs/release/ASSET_LICENSES.md:140,162` (§6) | "Worlds 6–8 art — World 6 BUILT …; Worlds 7–8 NOT yet built"; "Worlds 7–8 are designed only" | Same as D5 |
| D7 | `docs/release/ASSET_LICENSES.md:187` | "[ ] Worlds 6–8 art provenance recorded here as each world lands (§6)" | Worlds 6–8 have landed; the provenance is still unrecorded (open item, not a stale dimension — keep as an open checkbox) |

## E. Obsolete test counts (presented as current rows, not dated history)

| # | File:line | Stale claim | Current evidence |
|---|---|---|---|
| E1 | `docs/release/RELEASE_CHECKLIST.md:74-76` (§1) | "`node tests/run-all.js` 71/71 green at `fadec89`" as the row's base figure | Row carries a WS-FIX4 update (114/114) — the 71/71 base is dated evidence, but the row's headline figure is still the old count; collapse to the current count with the old run as history |
| E2 | `docs/release/RELEASE_CHECKLIST.md:84,111,145` | "green within the 71/71 run" / "within the 71/71 run" (three rows) | Same as E1 — the 114/114 update is appended, the headline still reads 71/71 |
| E3 | `docs/release/TEST_MATRIX.md:149` | "`node tests/run-all.js` — exit 0, 86/86 test files passed, ALL GREEN" (section headline for a dated run — verify section date; retained here because the matrix presents per-section "current" totals with no single current total) | Current suite is 114/114 (`tests/run-all.js` ALL list); the matrix needs one current-total line |

## Checked, not stale (do not "fix" these)

- `docs/release/CHANGELOG.md` dated entries (e.g. `:192,194,200,206,215,400`):
  old counts/versions inside dated workstream entries are history.
- `docs/release/TEST_MATRIX.md:123,125,191,194,216,229,303,326`:
  dated run records (71/71, 69/69, 86/86, 12/24, 18/24) with their
  own timestamps/tips — history, not current claims. (E3 above is
  the exception: a section headline that reads as a current total.)
- `docs/release/RELEASE_VERIFICATION.md:66,67,78`: §1 rows whose
  "Prior:" clauses cite 71/71 / 69/69 runs — dated evidence; and
  the System 1 row already marked "STALE BY DESIGN (PP-53)".
- `docs/release/DEFECT_REGISTER.md:506,1309` and
  `docs/release/RELEASE_MISSION.md:46,60,64,78,139`:
  reproduction/workstream rows dated 2026-12-05/06 stating the
  billing block and Wine need as they stood then — history.
- `docs/release/M3_REVALIDATION.md:27,138-139,219`,
  `docs/release/PP47_61_REPRODUCTION.md:42,345,401`: dated
  revalidation/reproduction reports — history; the LIVE claims in
  §A above are the ones to fix, not these reports.
- `docs/release/RELEASE_CHECKLIST.md:44-55,77-78` and
  `docs/release/RELEASE_VERIFICATION.md:28-38`: the WS-FIX4
  currency notes (114/114, 8/24/207) — current and correct.
- `.github/workflows/ci.yml:47-48,138,151` comments: "win32 pack
  needs Wine on Linux" — true on Linux; the Windows job needs no
  Wine. Not stale, but worth a clarifying line when C1–C4 are fixed.
- `scripts/build-info.js` procedure (PP-58) and `STATUS.md:8`:
  dated build notes — history.

## Fix-wave instruction (not done here)

For each STALE-LIVE item: replace the claim with the current
evidence cited above (run 47818765855, Electron 45.6.1,
8 worlds / 24 levels / 207 fish, 114/114, Windows CI stamping),
keep the old wording only inside an explicitly dated "History"
note where the audit trail needs it, and re-run
`tests/test-pp137-repro.js` — it must go green. Do not delete
dated history to make the test pass; qualify it instead.
