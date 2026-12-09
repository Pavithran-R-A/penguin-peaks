# Penguin Peaks — Microsoft Partner Center owner checklist

**Status: OWNER-ONLY from here.** Everything engineering could
prepare is in this kit. Do not start this checklist until the owner
acceptance playtest (`../OWNER_ACCEPTANCE_GUIDE.md`) is done.

## 1. Partner Center account (owner action 13)

- [ ] Sign in to Partner Center
      (https://partner.microsoft.com/dashboard) with the owner's
      Microsoft account and enrol in the **Microsoft Store**
      developer programme. (Microsoft charges a one-time developer
      registration fee — the owner pays it; the amount is set by
      Microsoft at enrolment time and is **not** stated here because
      it was not verified for this kit. Confirm the current fee in
      Partner Center before paying.)
- [ ] Reserve the app name **Penguin Peaks** in Partner Center.
- [ ] Copy the assigned **package Name** and **Publisher ID**
      exactly into `AppxManifest.xml` (`YOUR-PACKAGE-NAME`,
      `YOUR-PUBLISHER-ID`, `YOUR-PUBLISHER-DISPLAY`). Never invent
      these values and never reuse another app's identity.
- [ ] Complete the IARC age-rating questionnaire from
      `age-rating-prep.md`.
- [ ] Publish the privacy policy (`privacy-policy-draft.md`) at a
      public URL and paste the URL into the listing (the Store
      requires it).
- [ ] Fill in support information (`support-info-draft.md`).

## 2. Store listing (owner, in Partner Center)

- [ ] Paste the descriptions from `store-descriptions.md`.
- [ ] Upload real tile / splash / logo art (owner action 16; specs
      in `assets-spec.md`). No placeholder art.
- [ ] Upload the six genuine screenshots from
      `../steam/screenshots/` (see `screenshots.md`). Add the
      trailer once recorded (`../steam/trailer-plan.md`).
- [ ] Set the price (owner decision — no price was invented here),
      the release date, and availability (Windows 10/11, x64).

## 3. Package build, test, and submit (owner)

- [ ] Build the `.msix` from the frozen candidate CI artifact per
      `msix-config.md` (Route A or B).
- [ ] Run WACK per `wack-instructions.md` and fix every failure.
- [ ] Install the `.msix` on a real Windows machine and run the
      MSIX save tests in `save-location-compatibility.md`
      (launch → play → quit → relaunch; container save path;
      uninstall → reinstall starts fresh).
- [ ] Upload the package in Partner Center and submit for
      certification. Do **not** claim Microsoft certification until
      Microsoft has certified it.
- [ ] No signing certificate purchase is needed for Store
      submission — Microsoft signs the package. Do not buy a
      certificate unless a sideloading scenario explicitly requires
      it, and then only with the owner's explicit approval.

## 4. Approvals (owner action 10 — required before ANY submission)

- [ ] Final publish/submit approval given explicitly by the owner.
- [ ] Every defect found in owner testing has entered the
      autonomous correction loop and been fixed + re-verified before
      the package is uploaded.
