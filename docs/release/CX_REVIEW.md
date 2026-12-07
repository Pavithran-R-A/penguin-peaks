# Penguin Peaks — Customer Experience Review (WS-CX)

Workstream: WS-CX, mission §10 (Loop 2: PLAY → OBSERVE → CRITIQUE →
IMPROVE → REPLAY → COMPARE). Branch `ws-cx`, base `40c8b05`
(24 levels / 207 fish, suite 106/106 green, release gate PASS).
Date: 2026-12-07.

## Method

Repeated reviews from a paying customer's perspective, played through
the REAL inline game JavaScript — first in the Node `vm` harness
(`tests/harness.js`, seeded RNG, fixed 60 Hz steps, keyboard/touch
input only), then in the real Electron app under Xvfb via CDP
(screenshots + DOM measurements, 1280×720). No scores on any
made-up scale: every claim below is an observable fact (what happens,
what the player sees/does, timings, counts) with the probe that
produced it. A scratch driver bug found during this review (arrival
radius 0.9 > auto-jump radius 0.6, so the driver "arrived" at a
platform edge without jumping the gap) is documented in §6 — it
affected the review's own probes, never the game.

## 1. First five minutes (fresh profile → title → L1 → first fish → first goal)

What a new player sees, in order:

- Title screen: visible at boot; Start Adventure button at y 455–503
  of 720 (visible without scrolling); intro names Pebbles, the red
  scarf, 207 fish, 24 levels, 8 worlds; keys line lists WASD/arrows,
  Space, X slide, P pause, R restart. Canvas renders; 0 console
  errors (live probe, tag `base`).
- On Start: state `playing`, level `world1-level1`, objective line
  "World 1 — Sunset Shallows: collect 8 fish, then reach Checkpoint 1
  · 🐟 0/8", HUD "0 / 8 required". **Before this review there was no
  in-level teach at all on W1-L1** (teach opacity 0, title empty —
  live + harness): the only jump instruction was the static title
  keys line and the bottom help bar.
- The first gap (1.5 u, z≈-5.5) needs a jump ~2 s of walking from
  spawn. A player who only walks forward falls off at the second gap
  (z≈-12), loses a heart ("Splash! Back to the checkpoint. −1 ♥"),
  and can repeat that three times into a GAME OVER before ever
  pressing Space — reproduced in the harness (walk-forward-only
  driver: 2 fish, then `state: 'over'`). The short-of-fish goal
  warning itself works: arriving at the goal with 2/8 fish shows
  "🏁 You need 6 more fish in this level before the goal counts!"
  (throttled, 2.2 s toast).
- **Fixed (PP-118):** W1-L1 now carries a welcome teach
  ("🐧 Welcome to Penguin Peaks! — Move with WASD or the arrow keys —
  press Space to jump the gaps and collect all 8 fish, then reach the
  checkpoint flag!"), shown on adventure start, world-mode start and
  R restart, never on the title screen. After the fix the harness
  shows teach opacity 1 with the welcome title at adventure start
  (`tests/test-pp118.js`, 6/6 checks).

## 2. Middle of the campaign (W4–W6)

- W5-L1 world-mode run (harness, unlocked save): teach "🌬️ NEW
  WORLD — Blizzard Ridge!" shows on start; first fish collected
  2.63 s in with toast "🐟 Fish 1 / 7 in this world"; first
  checkpoint reached 6.88 s in with toast "✅ Checkpoint saved! First
  Gust" and the respawn moved to the checkpoint (−2, 11.6, −612);
  hearts 3 throughout. Movement, jump and checkpoint feedback all
  fire as the player would expect.
- Checkpoint fairness (measured from the level data, all W4–W6
  levels): the first checkpoint sits 53–69% of the way from spawn to
  goal (W4-L2 is the exception at 17% — deliberately early, before
  its descent bridge, per its own level notes). A fall before the
  first checkpoint costs roughly half a level — 10–20 s of replay at
  the provers' par times (15–33 s/level). Recorded as an observation,
  not a defect: the levels are short, the pars are fair, and moving
  checkpoints is level-content change, out of scope for a minimal CX
  fix. No change made.
- Teach persistence applied here too: the W4-L1/W5-L1/W6-L1 "NEW
  WORLD" teaches (fired mid-level at `teach.atZ`) never dismissed
  before the fix — see §5 / PP-117.

## 3. Advanced gameplay + ending (W7/W8)

- Ending verified with the established prover, not the review's
  scratch driver (the scratch driver could not finish W8-L3's ice
  gaps — see §6): `node tests/proof-w8.cjs ending` on this tip —
  adventure-mode run through W8, PASS. State `won`; win title
  "🏆 You Win!"; win text "Pebbles reached The Summit in The Last
  Summit — the whole campaign, all 8 worlds, complete!";
  `ACH_FIRST_WIN` and `ACH_LAST_SUMMIT` unlocked; `wins` 2. The
  finale names the summit, the world and the campaign, and the
  win/achievement records land in the save.
- Game-over screen (observed when the review's own driver fell three
  times on W8-L3): title "💔 Out of Hearts", exact shortfall line
  ("You needed 8 fish in The Summit … you collected 1. 7 fish
  short!"), "You reached World 8 of 8 — the final world. So close!",
  collection "25/207 · 12%". Play Again restarts at the world's
  first level (W8-L1) — the documented PP-51 restart rule, not a
  defect; the button does not say which level it restarts at, which
  is worth a copy note for the owner but no code change was made.
- The Summit is deliberately a victory lap (level notes: no enemy on
  the last two islands, generous checkpoints); the challenge is the
  climb behind the player. Whether that landing feels earned is a
  human-playtest judgement — owner-gated, see §7.

## 4. Menu navigation + settings

- Pause (P): state `paused`, pause screen visible with fish/time/
  collection ("0 / 8 required", "0/207 · 0%"); game time frozen
  while paused (0.00 s over 2 s of frames); resume returns to
  `playing`. Escape with the settings panel open closes the panel
  and leaves the run `playing`.
- Settings: panel renders (3,648 chars of settings body in the
  harness; live: card 634 px tall, Quality + rebind-jump present).
  Rebind works end-to-end (jump rebound Space → KeyJ, restored to
  Space). Sliders persist on a 250 ms debounce (PP-99, unchanged).
- Controller navigation: the D-pad list covers every menu (PP-22/
  PP-85/PP-91/PP-95, unchanged); keyboard Arrow keys do NOT move
  menu focus — arrows are movement bindings, and menu navigation for
  keyboard is Tab. **Before this review, Tab focus was invisible:**
  the stylesheet's only focus ring was the gamepad-only
  `.pad-focus` class; live, after two Tabs the focused button
  (`collBtn`) showed the browser default outline (1 px, `auto`,
  grey `rgb(238,238,238)`) — no gold ring. **Fixed (PP-119):** a
  `:focus-visible` rule (3 px solid `#ffd166`, 2 px offset) for
  buttons and inputs; the gamepad ring is untouched. Live after-fix
  check in §5.
- Touch (harness input path only — a real phone tap is still
  owner-gated): holding the forward touch button 1 s moved Pebbles
  6.99 u (z 2 → −4.99); releasing stops the hold; the touch jump
  button lifts the penguin (vy 6.17, y 0 → 1.35 in 10 frames). The
  input path works in the harness; this is NOT a claim about a real
  phone — the earlier "touch controls look broken at phone width"
  observation still needs a human tap (OWNER_ACTIONS.md #4).

## 5. Fixes (before → after, measured)

| ID | Finding | Before | After |
|---|---|---|---|
| PP-117 (Medium) | Level teach banners never dismiss (`maybeShowTeach` passed ms=0; `showTeach` only arms its timer when ms is truthy) | W1-L3 "Shallows Crossing" still opacity 1 after 10 s of play (harness); W1-L2 "Sunset Stroll" still opacity 1 after 9 s (live, 560×82 px banner at top 138, x 360–920) | `maybeShowTeach` passes `TEACH_AUTO_HIDE_MS` = 10 s: L2 teach opacity 1 on entry, 0 after 13 s wall time (`tests/test-pp117.js`, 3/3). Live (tag `fixed2`, final tip): opacity 0 at 11 s. New-move grant teaches keep ms=0 (persist until the move is used — control check passes) |
| PP-118 (Medium) | W1-L1 has no in-level teach; first gap needs a jump ~2 s in | Teach opacity 0, title "" at adventure start (live + harness); walk-forward-only driver reaches GAME OVER | `world1-level1.json` gains a welcome teach (data only, re-inlined); `resetGame(true)` shows the run's first level's teach directly (not via `maybeShowTeach`, so the restart still leaves `teachShown` cleared — the w4/w5/w6 wiring tests pin that). Teach opacity 1, title "🐧 Welcome to Penguin Peaks!" at start (`tests/test-pp118.js`, 6/6). Title screen stays teach-free |
| PP-119 (Low) | Keyboard Tab focus invisible in menus | No `:focus-visible` rule; live focused button outline 1 px `auto` grey | `:focus-visible` rule, 3 px solid `#ffd166`, 2 px offset, buttons + inputs (`tests/test-pp119.js`, 3/3). Live (tag `fixed2`, final tip): focused button computed outline 3 px solid `rgb(255,209,102)` — the gold ring |

Live after-fix evidence (`node /tmp/cx-live.cjs fixed2`, 1280×720,
final tip, 0 console errors): title start button visible (top 455,
bottom 503); L1 start teach opacity 1 with the welcome title (and
the banner renders readably in the screenshot — Pebbles, red scarf,
HUD "0 / 8 required", objective line all visible); L2 teach opacity
1 on show, 0 at 11 s; Tab focus on `collBtn` — outlineWidth 3 px,
outlineStyle solid, outlineColor `rgb(255, 209, 102)`; settings panel
visible with Quality + rebind-jump. (Full JSON in the push manifest
report; screenshots in `/tmp/cx-shots/` — scratch, not committed.)

Process note: the first `fixed`-tag live run stalled (the VM was
saturated by two concurrent full-suite runs; the probe hung after
its second screenshot and was killed after ~45 min with no result).
It was re-run cleanly as `fixed2` on the idle VM against the final
tip in ~105 s. The stalled run produced no numbers and none of its
partial output is used above.

Changes are minimal by design: one 10 s constant + one call-site
argument (PP-117), one JSON `teach` object + one `resetGame` hook
gated on `startPlaying` (PP-118), one CSS rule (PP-119). No level
geometry, mechanics, pars, saves or gates touched. No test, gate or
exit code disabled; PP-84 untouched.

Loop-2 catch: the first version of the PP-118 hook called
`maybeShowTeach(first)` from `resetGame`, which re-marked the level
as taught — the full suite then failed `w4wire`/`w5wire`/`w6wire`
("teachShown not cleared" after a restart). The hook was corrected
to show the banner directly (`showTeach`, not `maybeShowTeach`), so
a restart still leaves `teachShown` cleared; all three wiring tests
pass again and `test-pp118.js` still passes 6/6. No existing test
was changed to accommodate the fix.

Ordering note (pinned by a PP-118 control check): W2-L1 and W3-L1
must keep having NO level teach — their double-jump/dash grant
banners are shown by `completeLevel`, and a level teach on those
levels would overwrite the move banner on entry. The data already
avoids it; the test now pins it.

## 6. Reviewer mistakes found and fixed (process notes)

- The review's first scratch driver used an arrival radius (0.9)
  larger than the auto-jump radius (0.6), so it "arrived" at a
  platform edge without ever jumping the gap — the W8-L3 ending
  probe then reported fish 0 with all waypoints "reached". The
  proof drivers use 0.45 for exactly this reason; the scratch driver
  (and the `test-pp117.js` driver) were corrected to 0.45 and the
  W8-L3 ending was re-verified with the established prover
  (`proof-w8.cjs ending`, PASS) instead of the scratch driver.
  Lesson: a probe that reports success without the game's own
  collection counters moving is reporting its own arrival logic,
  not the game.
- The first touch probe ran after `returnToTitle()`, i.e. on the
  title screen, and measured nothing (z unchanged, touch held but
  state `start`). Re-run while `playing`: forward hold moves 6.99 u
  in 1 s. Lesson: check `G.state` before trusting an input probe.
- The first live probe's 9 s teach wait was shorter than the 10 s
  fix timer; the after-fix run waits 11 s.

## 7. Owner-gated / not fixed (no guessing)

- **Human playtest (feel/fun/addictiveness, sound by ear, 60 FPS
  feel on hardware, real gamepad, real phone touch tap)** —
  OWNER_ACTIONS.md #3–#7. In particular: whether the Summit
  victory lap feels earned, whether the 10 s teach duration reads
  comfortably, and whether the welcome banner's wording lands.
  (The 10 s timer is real time, not game time: pausing inside the
  10 s still lets the banner hide behind the pause screen. The
  banner does not re-show — `teachShown` is per-run. Acceptable;
  noted, not fixed.)
- **Checkpoint placement (W4–W6 first checkpoint at 53–69% of the
  level)** — observation only; moving checkpoints is level-content
  change and the current placement is playable at fair pars.
- **"Play Again" copy** — after a game over it restarts at the
  world's first level (PP-51); the button does not say so. Copy
  suggestion for the owner, no code change.
- **Achievement toast queue** — each toast shows 3.4 s in order, so
  several simultaneous unlocks queue for 10 s+. Observed, not
  changed (queue behaviour is PP-19-era design).

## 8. Verification on this tip

- `node tests/run-all.js` — exit 0, 109/109 (106 + pp116/117/118).
- `node tests/run-arch.js` — exit 0, all 9 arch files green.
- `node scripts/validate-levels.js` — all 24 levels valid.
- `node scripts/validate-release.js` — RELEASE GATE: PASS.
- `node scripts/inline-levels.cjs --check` — in sync;
  `cmp app/index.html index.html` — byte-identical.
- `node tests/proof-w8.cjs ending` — PASS (campaign won in
  adventure mode; see §3).
- Live Electron probe (tag `fixed2`, final tip) — 0 console errors.

Suite side effects restored before commit (`git checkout --
build-info.json`, `tests/evidence/*` regenerations); newly
generated `tests/logs/*.log` files left untracked, never committed.
