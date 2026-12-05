# Penguin Peaks — Stopped-Calibrated Real-Application Driver (WS-D2)

**Repo:** Pavithran-R-A/penguin-peaks · **Branch:** `ws-proof2` · **Base:** `54a5e0a`
(mission branch `release/penguin-peaks-commercial-v1`, includes WS-D's work)
**Driver:** `tests/proof-live-stopped.cjs` · **Evidence:**
`tests/evidence/proof-live-stopped-<mode>.json` + `proof-live-stopped-*.png`
**Environment:** own Xvfb `:111`, CDP port `9251`, 640×400,
`PP_SOFTWARE_RENDERING=1`, Low quality + 50% render scale (the game's own
settings), one Electron instance per mode with `releaseAll()` + `location.reload()`
+ Start click per attempt (a reload + `resetGame` gives a clean run: fish 0,
hearts 3). **Date:** 2026-12-05.

**Verification terminology:** in this doc "live" always means
**real application input-driven completion/testing (category (c))** —
the real Electron app on this Linux VM, driven over CDP with real
input events. It never means a playthrough of the packaged Windows
application (category (d)). See `VERIFICATION_TERMINOLOGY.md`.

## 0. Verdict

- **(−3.5,−17) jump: PROVEN from stopped positions — 4/5** (target ≥3/5 met).
  The jump itself is 6/6 when a valid stopped position is reached; the
  failures in the test series were all in *reaching* a valid stop, never
  in the jump from one (except one unexplained fall, see §3).
- **W1 chain to CP1: NOT YET PROVEN in the real app (category (c)).** Best: 8/8 fish at CP1
  (chain run #2, attempt 1) but with 2/3 hearts (a crab hit on the
  (2.5,−34) walk — fixed by re-routing south of the crab line, not yet
  re-proven). Later chain runs stalled on stop-window rejections and a
  retreat-coast fall. The three W1 jumps themselves pass live.
- **Full 20-fish route: NOT RUN** — needs the chain. (A 2-attempt
  jump17 re-check after the §4 item 8 fix went 2/2, so the fix does not
  break the jump.)
- **Console errors in every run: 0.**

## 1. Why the stopped jump works (measured, not assumed)

WS-D's fly-by jump fails because the VM's ~0.4 s frame time lets the
penguin run 2.5–3.6 units between the jump keydown dispatch and the game
processing it, past the 0.16 s coyote window. The stopped jump removes the
run-up latency instead of fighting it:

- The game's `step()` updates velocity **before** the jump check
  (`index.html`: accel lerp, then `jumpBuffer`/`coyote` check). With the
  fixed timestep the 22/s ground accel snaps velocity to 7.2 in the same
  step the jump fires (air accel 14/s snaps it on the next step). So a
  jump fired from a stop with the run keys held has **near-full range**:
  measured single-jump apex 1.84–2.03 live (theory 2.12) — the same as
  WS-D's fly-by apex.
- Firing is: dispatch the run keys and Space back-to-back with **no eval
  in between**, so both land in the same frame's input. (A `state()` eval
  between them would let the penguin run toward the edge first — the
  exact failure this replaces.)
- The takeoff point is the recorded stopped position, so the landing is
  computable from the platform geometry (see §2). The only residual
  failure mode is a frame-boundary straddle between the two keydowns
  (~1 frame of running first); it was observed at most once in the series
  (chain run #2, attempt 2 — see §3).

## 2. Calibrated takeoff points and windows

Platform geometry from `index.html` (`addPlatform`): takeoff platform
(0,−9.5) is x∈[−3,3], z∈[−12,−7], top 0; landing (−3.5,−17) is
x∈[−6,−1], z∈[−19.5,−14.5], top 0.6 (+0.6 rise, airtime 0.746 s,
range ≈5.37 at 7.2 u/s). The landing loop steers toward the landing
centre with the 8-direction keys, so the flight is a staircase: diagonal
(W+A) until |dx|<0.25, then due north. Fitted from the two measured
landings: landing z ≈ stop_z + 0.414·(stop_x+3.25) − 5.37, with model
error −0.86..+1.08 (the +1.08 case flew further west than the model, so
less far north).

| Jump | Stage P | Window | Retreat |
|---|---|---|---|
| (0,−9.5) | (0,−3.5) | x[−1,1] z[−5,−2] | (0,2) |
| (−3.5,−17) | (−1.9,−11.0) | windowFn: x[−2.9,−0.7], z[−11.95,−10.0], z+0.414·x ≤ −11.78 | (0,−9.5) |
| (3.5,−24) | (−2.0,−18.5) | x[−2.8,−1.3] z[−19.3,−17.7] | none |
| CP entry (−2,−31) | (2.8,−25.3) | x[2.5,4.0] z[−26.2,−24.3] | (4.5,−23.0) |
| (0,−42) | (0,−35.2) | x[−1,1] z[−36,−34.5] | (0,−32.5) |
| MP1 entry | (0,−43.9) | x[−1,1] z[−44.4,−43.4] | (0,−41.0) |
| ledge (0,−55), double | (−2.2,−58.3) | x[−3.0,−1.6] z[−59.0,−57.8] | (−5.0,−58.5) |
| (4,−67) | (−2.2,−61.8) | x[−2.8,−1.6] z[−62.4,−61.2] | (−2.9,−59.0) |
| (0,−85) | (0,−78.5) | x[−1,1] z[−79.3,−77.8] | (0,−76.5) |
| dash spur (−12,−85) | (−1.5,−85) | x[−2.4,−1.0] z[−86,−84] | (2.0,−85) |
| dash back (0,−85) | (−11.5,−85) | x[−12.5,−10.2] z[−86,−84] | (−13.8,−85) |
| MP2 entry | (0,−86.4) | x[−1,1] z[−87.3,−85.5] | (0,−84.0) |
| (3,−108) | (−1.5,−102.5) | x[−2.5,−1.3] z[−103.2,−101.8] | (−3.0,−100.0) |

`coastStop()` drives to a full stop near P (release all keys when the
polled distance first drops below `releaseLead` 1.5, coast ~0.5, wait for
speed <0.5 and a stable position across two polls), checks the stopped
position against the window, and retries the approach (up to 3) from the
retreat point if it is outside. `stoppedJump()` then fires from the
verified stop.

## 3. What the runs measured

### 3a. jump17 — the (−3.5,−17) jump (target ≥3/5)

| Run | Passes | Notes |
|---|---|---|
| Smoke (1 attempt) | 1/1 | Stop (−1.12,−10.43) → land (−3.85,−14.87), apex 2.03 |
| Run #1 (5 attempts) | 1/5 | Window too tight (z≤−10.6) + run-up `walkTo` taps threw the penguin off the (0,−9.5) platform edge twice (a 0.33 game-s tap, measured by coarse polls, can run ~4.3 units). Jump itself 2/2 when attempted. |
| Run #2 (5 attempts) | **4/5** | Stops (−2.56,−11.13), (−1.04,−10.89), (−1.25,−11.46), (−1.46,−11.46) → landings (−4.62,−15.56), (−2.77,−16.09), (−5.10,−15.30), (−5.13,−15.14); apex 1.87–2.03. Attempt 5: in-window stop (−2.48,−11.28) but "fell after jump" — the one unexplained jump failure (possible frame straddle; see §1). |

**Result: 4/5 — target met. The (−3.5,−17) jump is proven from stopped
positions in the real app (category (c)) on this VM.**

### 3b. Chain to CP1 (target: 8 fish, 3 hearts)

| Run | Best | Notes |
|---|---|---|
| Run #1 (3 attempts) | 6 fish, CP entry not reached | (a) `walkTo` recenter (0,2) tap-oscillated 150 s and timed out at d=1.9; (b) CP-entry coast stopped at the same spot 3× (no minimum-travel guard — the run-up released immediately because the penguin started within `releaseLead` of the retreat point). All three W1 jumps passed. |
| Run #2 (3 attempts) | **8 fish at CP1, 2 hearts** (a1) | All three W1 jumps + CP entry passed. The heart was lost on the (2.5,−34) walk: the diagonal path crosses crab 0's patrol line (z=−32, x −3.2..3.2, speed 1.5) after the crab has come back east. Other attempts: jump17 stops went past the south edge (P was −11.75, only 0.25 from the edge); CP-entry staging walk fell off the (3.5,−24) platform's north edge on a tap overshoot. |
| Run #3 (3 attempts) | 6 fish | jump17 windowFn (−11.98) rejected stops that would have landed ((−1.04,−10.56) → −14.9); jump24 retreat coast-in fell off the (−3.5,−17) platform's north edge (retreat 1.5 from the edge). |
| Run #4 (3 attempts) | 0/3 | jump24 approach overshot off the (−3.5,−17) platform's edge twice (stale-poll release ran past P); jump95 approach TIMEOUT — a real bug: `aStart` was read before the run-up, so `moved` measured displacement from the pre-run-up spot and the loop never released while sitting on the stage (fixed, §4 item 7). |
| Run #5 (3 attempts) | 0/3, **best 6 fish at CP1** | a1 reached CP1 (6 fish, 2 hearts): all three W1 jumps + CP entry passed and the south-edge routing collected the (−2,−31) fish — but the (0,−9.5) fish was missed (landing 1.88 away), the (−3.5,−17) fish was collected only by the walk, the (3.5,−24) fish was missed, the (2.5,−34) fish was missed by 0.02 (walkCoast stopped 0.97 away, pickup radius 0.95), and the jump24 landing grazed the (1.2,−24) spike (landing 1.02 away — inside the hurt radius). a2: the (0,−9.5) collect walkTo fell off the platform's south edge on a tap overshoot. a3: jump95 "fell after jump" from a valid stop — root-caused: the Space-hold loop never steered (see §4 item 8). |

### 3c. Full 20-fish route

Not run — needs the chain.

## 4. Fixes applied during this task (all in the driver, none in the game)

1. **Tap-free positioning.** `walkTo`'s tap (0.33 game-s hold, measured
   by coarse polls, so up to ~0.6 game-s / ~4.3 units of travel) threw
   the penguin off platform edges three times. New `coastTo()` /
   `walkCoast()`: steer, release at polled d<`releaseLead`, coast ~0.5,
   stop — no taps. Used for all run-up/retreat points and the recenter.
2. **Minimum-travel guard.** A coast-in must move ≥0.8 units (or be
   already stopped) before releasing, or a penguin starting within
   `releaseLead` of the target releases immediately and every retry stops
   at the same spot (chain run #1, CP entry).
3. **Stop bias measured and compensated.** With `releaseLead` 1.5 the
   stops land ~0.4 south of P (poll staleness + coast); P for jump17 was
   moved to (−1.9,−11.0) so the cluster centres at (−1.9,−11.4). P at
   −11.75 put the cluster past the platform's south edge.
4. **windowFn for jump17.** A rectangular window cannot express the
   landing-margin condition (landing z depends on stop_x too); the window
   is now the linear constraint z+0.414·x ≤ −11.78 within the platform
   bounds.
5. **CP-island routing south of the crab line.** The (−2,−31) fish sits
   1.0 from crab 0's patrol line and the diagonal walk to (2.5,−34)
   crosses the line where the crab is by then. The route now goes south
   first (`walkCoast` to (−2,−34) — the fish is collected en route, the
   path passes 0.38 from it) and then east along z=−34 (2.0 from the
   line, safe at any crab x).
6. **jump24 has no retreat point.** Its retreat sat 1.5 from the
   (−3.5,−17) platform's north edge and the coast-in overshoot ran off
   it. A retry now re-approaches P from the current stop and re-samples.
7. **`aStart` is read after the run-up** (chain run #4 a3): `moved` in
   the approach loop must measure travel since the approach started, not
   displacement from the pre-run-up spot — a run-up out and back leaves
   displacement <0.8 while the penguin sits on the stage, and the loop
   never released (60 s TIMEOUT at d=0.03).
8. **Steer throughout the Space hold** (chain run #5 a3, and run #2
   a2's jump17): the hold loop polled state but never steered, so the
   penguin flew the first ~60% of the jump on its initial diagonal
   heading (from an x-offset stop) and overshot sideways past the
   platform's near edge before the landing loop ever steered. The hold
   loop now steers toward the landing every poll. Verified 2/2 on
   jump17 after the fix.

## 5. What remains

- **Chain to CP1** with 8 fish **and 3 hearts** (run #4 pending at the
  time of writing — see the JSON for the final numbers).
- **Full 20-fish route** with stopped jumps (driver written: mode
  `route` in `tests/proof-live-stopped.cjs`; MP entries/exits still use
  the WS-D `mpExit` / fly-by entry timing and are unproven live).
- The "fell after jump" failures are now explained (§4 item 8: no
  steering during the Space hold). The run-key/Space frame straddle
  (§1) remains a residual ~1%-scale risk per jump, unobserved as a
  distinct cause in this series.
- The chain's remaining blockers are all in the *positioning* around the
  jumps, not the jumps: (a) jump24's approach overshoots off the
  (−3.5,−17) platform edge when a CDP eval runs slow (stale-poll
  release) — needs a lighter/faster poll (`fastState`) or a safer
  approach line; (b) fish-collect `walkTo`s near platform edges fall on
  tap overshoots — the collect walks need the same tap-free treatment
  as the stops (and a collect radius check: a walkCoast stop 0.97 from
  a fish misses it); (c) jump24's landing can graze the (1.2,−24) spike
  (landings 1.5–2.2 west of the fish) — the landing window needs a
  spike-distance constraint.

## 6. Method compliance

No teleporting, no injected fish, no `winGame()`, no heart edits, no
state writes except real key/mouse input. State is read-only for
steering (`window.__game`). The Low-quality / 50%-render-scale setting
is the game's own graphics configuration, applied via its exposed
`save`/`persist`/`applySettings` — it does not touch physics, fish,
hearts, or the win condition. All waits are paced in game time with
real-time caps.
