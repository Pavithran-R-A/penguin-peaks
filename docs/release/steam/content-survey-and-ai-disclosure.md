# Penguin Peaks — Content-survey preparation + AI-content disclosure

**Version:** 1.1.0. Drafts for the owner to enter in Steamworks and
in the Microsoft Store age-rating questionnaire. Nothing here is a
rating — ratings are assigned by the rating bodies after the
questionnaire is submitted.

## What is in the game (answer these the same way on both stores)

- **Violence:** cartoon fantasy only. Pebbles can be hurt by crabs
  (patrolling enemies), spikes, and falls. There is no blood, no
  gore, no death animation — Pebbles loses a heart, flashes, and
  respawns at the last checkpoint. Crabs are not killed; they are
  avoided or jumped over.
- **Language:** none. No profanity in any game text.
- **Sexual content / nudity:** none.
- **Drugs / alcohol:** none.
- **Gambling:** none. No loot boxes, no random purchases, no
  currency. In-game achievements are earned by playing.
- **Chat / user-generated content / online interaction:** none. The
  game is fully offline; there is no multiplayer, no chat, no
  sharing, no account.
- **Purchases:** none in this build. The full 24-level campaign is
  included; there are no in-app purchases.
- **Scary content:** mild. Darker caves (World 4) and a blizzard
  (World 5) with wind audio; nothing horror-themed, no jump scares.
- **Advertising:** none. No ads, no analytics, no tracking.

Expected outcome (NOT a claim): ESRB **E (Everyone)** / PEGI **3**
is the honest expectation from the above, but the rating is whatever
IARC/ESRB/PEGI assign — the owner enters the questionnaire answers,
not a rating.

## AI-content disclosure (Steamworks "AI Content Disclosure")

Steam asks whether AI was used to generate content **in the game**.
The accurate disclosure for Penguin Peaks:

> **AI-assisted development; no generative-AI media assets ship.**
> The game's level data and code were produced with AI coding
> assistance under the owner's direction (autonomous AI agents
> built the game across this mission) — that assistance is disclosed
> here plainly rather than described as "hand-authored". No
> generative-AI image or audio assets ship: all art is procedural
> geometry drawn by original code at runtime (no image assets at
> all, AI or otherwise); all music and sound effects are synthesized
> in code with the WebAudio API (oscillator-based chiptune + wind
> ambience). The only third-party content is the Three.js rendering
> library (MIT, see `THIRD_PARTY_NOTICES.md`).

Development note (for the owner, not the store form): the level
data and code were produced by autonomous AI agents under the
owner's direction — that provenance is now stated in the
disclosure above instead of being described as hand-authored.
Whether agent-authored level data counts as "AI-generated content"
for Steam's disclosure is a judgment call; the re-wording discloses
the assistance plainly so the owner/legal reviewer can make the
final call before submission (owner action 18 — final sign-off
before submission is the owner's). If Steamworks ever asks about
AI use in development, answer it the same way, honestly, rather
than leaving it blank.

## Microsoft Store age-rating questionnaire

Same answers as above. The Store's IARC questionnaire will ask about
the same categories; the answers do not change between stores. The
owner completes the questionnaire in Partner Center (owner action
13) — the answers are drafted here so the owner does not have to
re-derive them from the game.
