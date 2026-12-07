'use strict';
/* PP-97 (WS-REVAL, High) — Physical location vs authoritative campaign
 * progression can disagree (bypassing goals, backtracking).
 *
 * Two progression sources exist and they are not the same thing:
 *  - POSITION: levelAtZ(G.pos.z) + the PP-28 "level from z" fallback
 *    advance G.level the moment the penguin crosses a level's z-band,
 *    and the checkpoint island trigger unlocks the next world — even
 *    when the level's goal was never completed.
 *  - AUTHORITY: G.levelId advances ONLY through completeLevel(), which
 *    requires standing on the CURRENT level's goal with its fishRequired.
 *    The step() goal block (app/index.html ~4463) always tests
 *    levelById(G.levelId) — the level the player has NOT finished —
 *    never the level they are standing in.
 * So a player can walk north past World 1's goal short of its 8 fish
 * (the goal only warns, it does not gate), stand in World 2, collect
 * all 8 World 2 fish, and stand on World 2's goal — and nothing
 * happens: World 2's goal never counts because the goal block still
 * tests World 1's goal, 40+ units south. Walking back south, G.level
 * never decreases (by design), so the HUD/world number then disagrees
 * with the position too. The checkpoint still unlocks World 2 in the
 * save, so the player holds a World 2 unlock for a World 1 they never
 * finished.
 *
 * Wired into tests/run-all.js (WS-F93, 2026-12-06).
 * Run: node tests/test-pp97-repro.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-97 — physical location vs authoritative campaign progression');

/* World 2 fish spots, from the level data (same coords as test-pp11.js). */
const ZONE2 = [[0, 2.7, -137], [0, 3.2, -146], [-4, 3.6, -155], [4, 4.0, -162],
  [-2.5, 4.1, -169], [3, 4.1, -172], [0, 6.4, -150], [-2, 3.6, -157]]; // WS-REZ: W2-L1 re-zed −95
function collectSpots(h, spots) {
  h.game.G.invuln = 999; // keep stray crabs out of this progression test
  for (const s of spots) {
    h.game.G.pos.set(s[0], s[1] - 0.9, s[2]);
    h.runFrames(2, 1 / 60);
  }
}

check('walking past the W1 goal with 0 fish: position and progression must agree', () => {
  const h = loadGame();
  h.game.startGame(); // adventure, 0 fish
  h.runFrames(5, 1 / 60);
  // Walk north across the Checkpoint 1 island at its east edge (x=5),
  // exactly the PP-28 crossing — the goal only warns (0/8 fish).
  h.game.G.pos.set(5, 1.2, -28);
  h.keyDown('KeyW');
  let guard = 0;
  while (h.game.G.pos.z > -35.5 && guard++ < 150) h.runFrames(1, 1 / 60);
  h.keyUp('KeyW');
  assert.ok(h.game.G.pos.z <= -35.5, 'setup failed: did not cross the island (z=' + h.game.G.pos.z + ')');
  // Invariant: the position-derived world (G.level — set by the
  // checkpoint activation at app/index.html:4416 and the level-from-z
  // fallback) must equal the authoritative current level's world.
  const authWorld = h.game.levelById(h.game.G.levelId).world;
  console.log('  (G.level=' + h.game.G.level + ' by position, G.levelId=' + h.game.G.levelId +
    ' (world ' + authWorld + '), unlockedWorld=' + h.game.save.unlockedWorld +
    ', W1 done=' + !!h.game.G.levelsDone['world1-level1'] + ')');
  assert.equal(h.game.G.level, authWorld,
    'position says World ' + h.game.G.level + ' but authoritative progression is still ' +
    h.game.G.levelId + ' (World ' + authWorld + '): the checkpoint advanced G.level without the goal completing');
  assert.ok(h.game.G.levelsDone['world1-level1'] || h.game.save.unlockedWorld < 2,
    'World 2 is unlocked in the save although World 1 was never completed');
});

check('standing on the W2 goal with all 8 W2 fish completes nothing', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  // Bypass W1 the same way, then stand in World 2 and collect its fish.
  h.game.G.pos.set(5, 1.2, -28);
  h.keyDown('KeyW');
  let guard = 0;
  while (h.game.G.pos.z > -35.5 && guard++ < 150) h.runFrames(1, 1 / 60);
  h.keyUp('KeyW');
  h.game.G.pos.set(0, 1.7, -137); // W2 platform #1 (0,−137), inside the W2 z-band — WS-REZ: was −42
  h.runFrames(3, 1 / 60);
  collectSpots(h, ZONE2);
  assert.equal(h.game.G.levelFish['world2-level1'], 8,
    'setup failed: W2 fish collected=' + h.game.G.levelFish['world2-level1']);
  // Stand on World 2's goal (Checkpoint 2 island, the W2 goal) with all its fish.
  h.game.G.pos.set(3.8, 3.1, -167); // W2-L1 goal (3.8,−167) — WS-REZ: was −72
  h.runFrames(5, 1 / 60);
  const at = h.game.levelAtZ(h.game.G.pos.z);
  assert.equal(at && at.id, 'world2-level1', 'setup failed: position is not in World 2 (levelAtZ=' + (at && at.id) + ')');
  // Invariant: the goal block must test the level the player is standing
  // in, and standing on that level's goal with its fishRequired met must
  // complete it. Today the goal block tests levelById(G.levelId) — still
  // World 1, 40+ units south — so nothing happens here.
  assert.equal(h.game.G.levelId, 'world2-level1',
    'standing in World 2 but the authoritative level is still ' + h.game.G.levelId +
    ' — the goal block tests the wrong level');
  assert.ok(h.game.G.levelsDone['world2-level1'],
    'standing on the World 2 goal with all 8 World 2 fish completed nothing (state=' +
    h.game.G.state + ', levelId=' + h.game.G.levelId + ')');
});

check('backtracking south leaves G.level disagreeing with the position', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.game.G.pos.set(0, 1.7, -137); // stand in the W2 band — WS-REZ: was −42
  h.runFrames(3, 1 / 60);
  assert.equal(h.game.G.level, 2, 'setup failed: G.level=' + h.game.G.level + ' in the W2 band');
  h.game.G.pos.set(0, 0, -9.5); // walk/teleport back south into the W1 band
  h.runFrames(3, 1 / 60);
  const at = h.game.levelAtZ(h.game.G.pos.z);
  assert.equal(at && at.id, 'world1-level1', 'position is not back in World 1 (levelAtZ=' + (at && at.id) + ')');
  assert.equal(h.game.G.level, 1,
    'G.level stayed ' + h.game.G.level + ' after walking back south into World 1 (level never decreases)');
});

/* PP-97 follow-up (WS-PROD, 2026-12-07): crossing an end checkpoint
 * restarts the medal timer for the new level. The medal timer measures
 * the current continuous stay in the level (band entry resets it, and
 * the checkpoint island IS the next level's entry pad), so crossing an
 * end checkpoint must restart it for the new level — otherwise
 * completing the next level before the current one records a time that
 * includes the previous level's play. The old behaviour was
 * conservative (never fake-fast), never wrong in the player's favour,
 * but it is still the wrong timer.
 * WS-FIX4 (F-01, 2026-12-07): the restart must NOT eat the level
 * being completed. The goal test calls completeLevel() AFTER the
 * checkpoint reset, so the pre-reset start is snapshotted in
 * G._levelStartById[cpLevel.id] and completeLevel() reads it back —
 * the completed level records its full time while the next level's
 * timer still restarts at the entry pad. Removing the restart instead
 * was rejected on evidence: band entry does NOT cover the next
 * level's timer when the level was bypassed (the checkpoint already
 * advanced G.levelId, so entering the next band sees no level change
 * and performs no reset). The check below still pins the restart;
 * the F-01 check after it pins the completed level's full time. */
check('PP-97 follow-up: crossing an end checkpoint restarts the medal timer for the new level', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.runSeconds(2, 60); // play World 1 for ~2s so G.time is well past the start
  const t0 = h.game.G.time;
  assert.ok(t0 > 1, 'setup failed: G.time did not advance (t0=' + t0 + ')');
  assert.equal(h.game.G.levelStartTime, 0, 'setup failed: levelStartTime was not 0 at run start');
  h.game.G.pos.set(5, 1.2, -28);
  h.keyDown('KeyW');
  let guard = 0;
  while (h.game.G.pos.z > -35.5 && guard++ < 150) h.runFrames(1, 1 / 60);
  h.keyUp('KeyW');
  assert.equal(h.game.G.levelId, 'world1-level2',
    'setup failed: checkpoint did not advance the level (levelId=' + h.game.G.levelId + ')');
  console.log('  (t0=' + t0.toFixed(2) + 's, G.time=' + h.game.G.time.toFixed(2) +
    's, levelStartTime=' + h.game.G.levelStartTime.toFixed(2) + 's)');
  assert.ok(h.game.G.levelStartTime > t0,
    'medal timer was not restarted on the checkpoint advance: levelStartTime=' +
    h.game.G.levelStartTime.toFixed(2) + 's is still the run start, not the crossing (t0=' +
    t0.toFixed(2) + 's) — the next level would inherit World 1 play time');
  assert.ok(h.game.G.levelStartTime <= h.game.G.time,
    'levelStartTime is in the future: ' + h.game.G.levelStartTime + ' > G.time ' + h.game.G.time);
});

/* F-01 (WS-FIX4, 2026-12-07): completing a level after crossing its
 * end checkpoint records the FULL level time, not the final leg after
 * the crossing. Regression: the WS-PROD checkpoint-advance reset
 * restarted G.levelStartTime on the level being completed, and the goal
 * test calls completeLevel() after that reset — so W1-L1 recorded
 * 1.55 s gold for a 30.33 s level (FINAL2 live re-run) and W2-L2
 * flipped bronze -> gold (4.7 s for 21.2 s). The fix snapshots the
 * level's start in G._levelStartById before the reset; completeLevel()
 * reads it back. This check plays ~20 s, collects all 8 W1-L1 fish
 * south -> north (as a real player walks — the island fish last), and
 * completes at the goal: the recorded bestTime must include the
 * pre-play, not just the crossing-to-goal leg. Fails on the old code
 * (bestTime ~0.1 s). W1-L1 has no par (default gold 120 s), so the
 * medal is not asserted here — the time is the defect. */
check('F-01: completing W1-L1 after crossing its end checkpoint records the full level time', () => {
  const h = loadGame();
  h.game.startGame();
  h.runFrames(5, 1 / 60);
  h.game.G.invuln = 999;
  h.runSeconds(20, 60); // ~20 s of play before the fish run
  const t0 = h.game.G.time;
  assert.ok(t0 > 15, 'setup failed: G.time did not advance (t0=' + t0 + ')');
  // W1-L1 fish spots, south -> north (src/levels/world1-level1.json).
  const spots = [[-5, 1, 4], [5, 1, 0], [0, 1, -4], [0, 1, -9.5],
    [-3.5, 1.6, -17], [3.5, 2.1, -24], [-2, 2.2, -31], [2.5, 2.2, -34]];
  collectSpots(h, spots);
  assert.equal(h.game.G.levelFish['world1-level1'], 8,
    'setup failed: W1 fish collected=' + h.game.G.levelFish['world1-level1']);
  // Walk south back onto the goal (3.8,-29) from the island fish.
  h.game.G.pos.set(2.5, 2.2, -34);
  h.keyDown('KeyS');
  let guard = 0;
  while (!h.game.G.levelsDone['world1-level1'] && guard++ < 600) h.runFrames(1, 1 / 60);
  h.keyUp('KeyS');
  assert.ok(h.game.G.levelsDone['world1-level1'], 'setup failed: W1-L1 did not complete');
  const rec = h.game.save.levels['world1-level1'];
  console.log('  (pre-play t0=' + t0.toFixed(2) + 's, G.time=' + h.game.G.time.toFixed(2) +
    's, recorded bestTime=' + rec.bestTime.toFixed(2) + 's, medal=' + rec.medal + ')');
  assert.ok(rec.bestTime > 15,
    'recorded bestTime=' + rec.bestTime.toFixed(2) + 's is only the final leg after the ' +
    'checkpoint crossing, not the full ~' + h.game.G.time.toFixed(0) + ' s level (F-01)');
  assert.ok(rec.bestTime <= h.game.G.time + 0.01,
    'recorded bestTime=' + rec.bestTime.toFixed(2) + 's exceeds the run time ' +
    h.game.G.time.toFixed(2) + 's');
});

/* PP-97 follow-up (WS-PROD, 2026-12-07): the world-mode checkpoint
 * unlock is removed (see the checkpoint block). Guard: in world mode,
 * activating an end checkpoint must never unlock a world or move the
 * run's level — a world unlock is earned only by completing the level
 * (completeLevel / winWorld). On shipped data the old branch was dead
 * (every end checkpoint's next level is in the same world — no L3
 * carries a goal checkpoint — and the run's world is already
 * unlocked), so this passes before and after the removal; it pins the
 * invariant so a future level with a cross-world end checkpoint cannot
 * re-open the bypass. */
check('PP-97 follow-up: a world-mode end checkpoint never unlocks a world or moves the run', () => {
  const h = loadGame();
  h.game.startGameAtWorld(1);
  h.runFrames(5, 1 / 60);
  assert.equal(h.game.save.unlockedWorld, 1, 'setup failed: unlockedWorld=' + h.game.save.unlockedWorld);
  h.game.G.pos.set(3.8, 1.2, -29); // W1-L1 goal checkpoint island
  h.runFrames(5, 1 / 60);
  assert.equal(h.game.save.unlockedWorld, 1,
    'world-mode checkpoint activation unlocked World ' + h.game.save.unlockedWorld + ' without completing World 1');
  assert.equal(h.game.G.level, 1,
    'world-mode checkpoint activation moved the run to World ' + h.game.G.level);
  assert.equal(h.game.G.levelId, 'world1-level1',
    'world-mode checkpoint activation moved the run level to ' + h.game.G.levelId);
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
