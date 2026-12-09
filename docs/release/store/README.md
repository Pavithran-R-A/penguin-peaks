# Penguin Peaks — Microsoft Store Preparation Kit (MSIX route)

**Version:** 1.1.0 · **Branch:** `release/penguin-peaks-commercial-v1`
**Prepared:** 2026-12-08 (WS-STORE) · **Status:** ENGINEERING PREPARED —
owner Partner Center actions remain (see `owner-checklist.md`).

The MSIX route is the preferred initial approach, subject to
compatibility testing. Everything account-independent is prepared
here. Nothing here buys a signing certificate, creates a Partner
Center identity, or submits anything. Every account-specific value
is a clearly marked placeholder (`YOUR-...`) — no Partner Center
identity value is invented.

## Contents

| File | What it is |
|---|---|
| `AppxManifest.xml` | Manifest template (Identity / Publisher are placeholders) |
| `msix-config.md` | MSIX packaging configuration + build commands |
| `assets-spec.md` | Store asset sizes (tiles, splash, screenshots) |
| `privacy-policy-draft.md` | Privacy policy draft — accurate to actual behaviour |
| `support-info-draft.md` | Support information draft |
| `store-descriptions.md` | Store descriptions (shared text with the Steam kit) |
| `screenshots.md` | Screenshots — reuses the genuine Steam-kit shots |
| `age-rating-prep.md` | Age-rating questionnaire preparation |
| `wack-instructions.md` | Windows App Certification Kit instructions + available checks |
| `owner-checklist.md` | The owner-side Partner Center steps, in order |
| `save-location-compatibility.md` | Save-location behaviour under the MSIX container + PP-135 note |

## What is honestly declared — and what is NOT claimed

- **No Microsoft certification is claimed.** The package has not
  been through WACK or the Store certification process. The WACK
  instructions here describe the checks; passing them locally is not
  Store certification.
- **No signing certificate exists.** MSIX packages for the Store are
  signed by Microsoft through Partner Center after submission; a
  self-signed certificate for local testing is a separate owner
  decision (do not buy one on this kit's say-so).
- **Architecture:** x64 only. No ARM64 build exists.
- **Version mapping:** 1.1.0 → `1.1.0.0` in the manifest (MSIX
  versions are four-part).
- **Capabilities:** `runFullTrust` is required — this is a Win32
  desktop-bridge app (Electron), not a UWP app. That is declared
  openly in the manifest; it is the standard capability for
  desktop-bridge submissions.
- **Saves:** local only, no cloud. See `save-location-compatibility.md`.
- **Price:** not set here (owner decision).

## Official references used

- Store readiness checklist:
  https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist
- Distribute a Win32 app through the Microsoft Store:
  https://learn.microsoft.com/en-us/windows/apps/distribute-through-store/how-to-distribute-your-win32-app-through-microsoft-store
