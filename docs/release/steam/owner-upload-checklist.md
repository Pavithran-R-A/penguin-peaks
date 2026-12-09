# Penguin Peaks — Steam owner upload & submission checklist

**Status: OWNER-ONLY from here.** Everything engineering could
prepare is in this kit. Do not start this checklist until the owner
acceptance playtest (`../OWNER_ACCEPTANCE_GUIDE.md`) is done — a
store submission with an unplayed build is how bad launches happen.

## 1. Steamworks account (owner action 12)

- [ ] Sign in to https://partner.steamgames.com with the owner's
      Steam account and complete Steam Direct onboarding: digital
      paperwork, identity verification, tax information, bank
      information. Valve states this takes **15–30 days**.
- [ ] Pay the **Steam Direct fee: $100 USD per app** (non-refundable;
      recoupable once the game reaches $1,000 Adjusted Gross
      Revenue). Pay with a Steam-supported payment method **except**
      Steam Wallet. Only an Admin on the partner account can pay it.
- [ ] Wait out Valve's release waiting period (21–30 days from fee
      payment, per Valve's current terms — confirm in the account;
      the figure differs between Valve pages).
- [ ] Note the assigned **app ID** and **depot ID**; fill them into
      `app_build.vdf` (`APPID`) and `depot_build.vdf` (`DEPOTID`).

## 2. Store page (owner, in Steamworks)

- [ ] Create the app page; paste the short + long descriptions from
      `store-descriptions.md` verbatim (do not add features).
- [ ] Upload real capsule / header / library / hero art (owner
      action 16; specs in `artwork-specs.md`). No placeholder art.
- [ ] Upload the six genuine screenshots from `screenshots/`
      (1279×719). Add the trailer once recorded (`trailer-plan.md`).
- [ ] Set system requirements from `system-requirements.md`; set
      languages (English only); set controller support to **Partial**
      (see `languages-controller-accessibility.md`).
- [ ] Complete the content survey from
      `content-survey-and-ai-disclosure.md`; complete the AI-content
      disclosure with the drafted text.
- [ ] Set the price (owner decision — no price was invented in this
      kit). Confirm the release date / "Coming Soon" plan.
- [ ] Submit the store page for review (Valve: ~3–5 business days).
      Fix whatever review asks for; do not argue a listing claim the
      game cannot support.

## 3. Build upload (owner, with the kit)

- [ ] Download the frozen candidate CI artifact
      (`penguin-peaks-win32-x64`) and verify its SHA-256 against
      `dist/SHA256SUMS.txt` (see `../OWNER_ACCEPTANCE_GUIDE.md` §2).
- [ ] Unzip to the content root named in `app_build.vdf`.
- [ ] Run the SteamPipe app build (`steamcmd
      +run_app_build_http app_build.vdf`) from the Steamworks SDK
      ContentBuilder directory.
- [ ] In Steamworks, verify the uploaded build, set it live on the
      intended branch, and launch the game **through the Steam
      client** at least once: title → play → save → quit → relaunch
      (save still there). This Steam-client launch check cannot be
      done by engineering without the account.
- [ ] Submit the build for review; wait for approval; release
      manually on the chosen date (do not auto-release).

## 4. Approvals (owner action 10 — required before ANY submission)

- [ ] Final publish/submit approval given explicitly by the owner.
      No store submission happens on engineering say-so alone.
- [ ] Every defect found in owner testing has entered the
      autonomous correction loop and been fixed + re-verified before
      the build is uploaded (see the acceptance guide §12).
