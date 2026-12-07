'use strict';
/**
 * Phase D — System 1: deterministic simulation verification.
 *
 * Runs the REAL inline game JS (tests/harness.js: Node vm, seeded RNG,
 * controlled 60 Hz fixed-step clock) and drives it ONLY through the
 * game's own keyboard input path (keydown/keyup events -> activeCodes ->
 * recomputeKeys -> step()). No teleporting, no injected fish, no
 * winGame() calls, no heart edits, no direct G.pos writes anywhere in
 * this file. State is READ (G, fishes, platforms) for steering and
 * evidence only.
 *
 * Coverage:
 *  A) full 73-fish W1-3 route (9 levels, adventure mode, chains to
 *     W4-L1 — no campaign win here, that is W6-L3's), seeds 12345 / 7 / 999
 *     (different moving-platform phases + crab phases)
 *  B) single-jump apex, double-jump apex, dash distance (measured live
 *     inside the run, from real key input)
 *  C) death + checkpoint recovery (3 falls after CP1 -> game over)
 *  D) per-world challenge (PP-11): World 2/3 starts play their 3
 *     levels (26 fish each) and win the world; adventure records
 *     untouched (the old 20-fish-flag block died with the expansion)
 *  E) belly-slide control (separate micro-run)
 *
 * Usage: node tests/proof-system1.cjs
 * Output: tests/evidence/proof-system1.json + console summary.
 * Exit 0 only if A (at least the primary seed) + C + D + E pass.
 */
const fs = require('fs');
const path = require('path');
const { loadGame } = require('./harness');
// WS-PROVER 2026-12-07: the L2/L3 leg lists delegate to proof-w123.cjs
// (see the LEGS override below) — w123 does not require system1, so
// there is no cycle.

const EVIDENCE = path.join(__dirname, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });
const FPS = 60;
const out = {
  generatedAt: new Date().toISOString(),
  method: 'harness vm, real inline game JS, seeded RNG, fixed 60Hz steps, keyboard events only',
  runs: [], micro: {}, death: null, world2: null, world3: null, slide: null,
};

function fmt(n) { return +n.toFixed(2); }
/* WS-REZ: entity lookups by (levelId, local index). The old global
 * game.platforms[N] indices were computed for the 12-level layout and
 * went stale when the expansion levels landed (+54 platforms) and
 * again when WS-REZ added the two entry pads. Local indices are the
 * 0-based position within the level's own list. */
function platById(game, id, i) { return game.platforms.filter((p) => p.levelId === id)[i]; }
function cpById(game, id, i) { return game.checkpoints.filter((c) => c.levelId === id)[i]; }
function enemyById(game, id, i) { return game.enemies.filter((e) => e.levelId === id)[i]; }


/* ---------------- driver: keyboard-only steering ---------------- */
function makeDriver(h) {
  const game = h.game;
  const G = game.G;
  const held = new Set();
  const log = [];
  let frames = 0;
  let maxY = -296;
  let maxSpeed = 0;
  // A fall is invisible in a single frame() call: step() decrements
  // hearts AND respawns in the same step, so y is never observed <-9.
  // Detect it here: hearts dropped while the penguin is suddenly back
  // at its spawn point AND it was far from spawn (or far below) just
  // before. A crab hit AT the spawn point drops hearts without moving
  // — that is not a fall (world starts spawn on a crab patrol line).
  let fellCount = 0;
  function nearSpawn() {
    return Math.hypot(G.pos.x - G.spawn.x, G.pos.z - G.spawn.z) < 0.1 &&
      Math.abs(G.pos.y - G.spawn.y) < 0.15;
  }

  function hold(code) { if (!held.has(code)) { h.keyDown(code); held.add(code); } }
  function release(code) { if (held.has(code)) { h.keyUp(code); held.delete(code); } }
  function releaseAll() { [...held].forEach(release); }
  function frame(n) {
    for (let i = 0; i < n; i++) {
      const hBefore = G.hearts;
      const px = G.pos.x, py = G.pos.y, pz = G.pos.z;
      h.runFrames(1, 1 / FPS); frames++;
      if (G.hearts < hBefore && nearSpawn() &&
          (py < -5 || Math.hypot(px - G.spawn.x, pz - G.spawn.z) > 3)) fellCount++;
      if (G.pos.y > maxY) maxY = G.pos.y;
      const s = Math.hypot(G.vel.x, G.vel.z);
      if (s > maxSpeed) maxSpeed = s;
      if (G.state === 'over' || G.state === 'won') return false;
    }
    return true;
  }
  function state() {
    return {
      x: fmt(G.pos.x), y: fmt(G.pos.y), z: fmt(G.pos.z),
      fish: G.fish, hearts: G.hearts, time: fmt(G.time),
      state: G.state, level: G.level, grounded: G.grounded,
      hasDoubleJump: G.hasDoubleJump, hasDash: G.hasDash,
      sliding: G.sliding, speed: fmt(Math.hypot(G.vel.x, G.vel.z)),
    };
  }
  function platAt(x, z, footY) {
    return game.platformAt(x, z, footY); // real platform object or null
  }
  // steer toward (tx,tz); returns horizontal distance. No jumping here.
  // The deadband is module state so walkTo can tighten it (0.05) for
  // precision lanes — the default 0.25 deadband + momentum oscillates
  // ±0.3, wider than the 0.15-wide x=-2.9 golden lane (spike dx 1.1 /
  // crab dx 1.1).
  let steerDB = 0.25;
  function steer(tx, tz) {
    const dx = tx - G.pos.x, dz = tz - G.pos.z;
    if (dz < -steerDB) hold('KeyW'); else release('KeyW');
    if (dz > steerDB) hold('KeyS'); else release('KeyS');
    if (dx < -steerDB) hold('KeyA'); else release('KeyA');
    if (dx > steerDB) hold('KeyD'); else release('KeyD');
    return Math.hypot(dx, dz);
  }
  // Stand still for half a second: zeroes residual velocity so the
  // next walk starts from rest (no momentum overshoot into a hazard).
  function settle() { releaseAll(); frame(15); }
  function pressSpace(holdFrames) {
    hold('Space');
    frame(holdFrames || 24);
    release('Space');
  }
  // Wait until cond() is true, up to maxFrames, steering toward (sx,sz)
  // (or standing still if sx/sz null). Returns true if cond met.
  // Aborts (false) on a fall or a terminal state.
  function waitFor(cond, maxFrames, sx, sz) {
    const f0 = fellCount;
    for (let i = 0; i < maxFrames; i++) {
      if (cond()) return true;
      if (fellCount > f0) return false;
      if (sx !== undefined && sx !== null) steer(sx, sz);
      if (!frame(1)) return false;
    }
    return !!cond();
  }
  // Wait until a crab satisfies an arbitrary position+velocity test
  // (velocity sampled over consecutive frames). Used when a crossing
  // needs the crab at a specific end of its patrol AND moving a
  // specific way — distance alone is not enough.
  // Two dialects, dispatched on the first argument (same rule as the
  // campaign driver in proof-campaign.cjs — WS-PROVER 2026-12-07):
  //  - w4/w5/system1: waitCrabCond(levelId, localIdx, test, maxSec, sx, sz)
  //  - w123: waitCrabCond(globalIdx, test, maxSec, sx, sz) (its
  //    waitCrabFar/waitCrabPhase/waitCrabSigned resolve the global
  //    index via crabIdx). system1's LEGS delegate to w123's LEGS, so
  //    this driver must speak both, or the w123 legs throw
  //    "Cannot read properties of undefined (reading 'mesh')" when the
  //    global index is mistaken for a levelId.
  function waitCrabCond(a, b, c, d2, e2, f2) {
    let levelId, localIdx, test, maxSec, sx, sz;
    if (typeof a === 'number') { levelId = null; localIdx = a; test = b; maxSec = c; sx = d2; sz = e2; }
    else { levelId = a; localIdx = b; test = c; maxSec = d2; sx = e2; sz = f2; }
    const e = levelId === null ? game.enemies[localIdx] : enemyById(game, levelId, localIdx);
    if (!e) { log.push({ leg: 'crab-cond-wait[' + (levelId || localIdx) + ']', ok: false, note: 'no such enemy', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state }); return false; }
    let prev = null, prevF = 0;
    const ok = waitFor(() => {
      const now = { x: e.mesh.position.x, z: e.mesh.position.z };
      let vx = 0, vz = 0;
      if (prev) {
        vx = (now.x - prev.x) / Math.max(1, frames - prevF);
        vz = (now.z - prev.z) / Math.max(1, frames - prevF);
      }
      prev = now; prevF = frames;
      return test(now, vx, vz);
    }, (maxSec || 20) * FPS, sx, sz);
    log.push({ leg: 'crab-cond-wait[' + (levelId ? levelId + '#' + localIdx : localIdx) + ']', ok, note: ok ? 'clear' : 'TIMEOUT proceeded anyway', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
    return ok;
  }
  // Wait until a crab is at least minDist from (px,pz). With away=true
  // also require it to be moving AWAY from the point (two samples):
  // a crab at its patrol extreme moving outward gives ~1 s before it
  // can return to the crossing. Standing on a crab's patrol line while
  // waiting is a free hit, so the caller stages off the line.
  // Two dialects (same rule as waitCrabCond above — WS-PROVER
  // 2026-12-07): (levelId, localIdx, px, pz, minDist, maxSec, sx, sz,
  // away) or (globalIdx, px, pz, minDist, maxSec, sx, sz, away).
  function waitCrabClear(a, b, c, d2, e2, f2, g2, h2, i2) {
    let levelId, localIdx, px, pz, minDist, maxSec, sx, sz, away;
    if (typeof a === 'number') { levelId = null; localIdx = a; px = b; pz = c; minDist = d2; maxSec = e2; sx = f2; sz = g2; away = h2; }
    else { levelId = a; localIdx = b; px = c; pz = d2; minDist = e2; maxSec = f2; sx = g2; sz = h2; away = i2; }
    const e = levelId === null ? game.enemies[localIdx] : enemyById(game, levelId, localIdx);
    if (!e) { log.push({ leg: 'crab-wait[' + (levelId || localIdx) + ']', ok: false, note: 'no such enemy', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state }); return false; }
    let prev = null, prevT = 0;
    const ok = waitFor(() => {
      const d = Math.hypot(e.mesh.position.x - px, e.mesh.position.z - pz);
      if (d < minDist) { prev = null; return false; }
      if (!away) return true;
      const now = { x: e.mesh.position.x, z: e.mesh.position.z };
      if (prev) {
        const vx = (now.x - prev.x) / Math.max(1, frames - prevT);
        const vz = (now.z - prev.z) / Math.max(1, frames - prevT);
        // moving away: velocity points away from the point
        if ((now.x - px) * vx + (now.z - pz) * vz > 0) return true;
      }
      prev = now; prevT = frames;
      return false;
    }, (maxSec || 20) * FPS, sx, sz);
    log.push({ leg: 'crab-wait[' + (levelId ? levelId + '#' + localIdx : localIdx) + ']@(' + px + ',' + pz + ')' + (away ? ' away' : ''), ok, note: ok ? 'clear' : 'TIMEOUT proceeded anyway', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
    return ok;
  }
  // Moving-platform exit: ride the platform (steering to its north edge)
  // until its x is inside exitXRange, then jump at once toward land.
  // No slow stage walk in between — the platform keeps moving and the
  // window closes (MP1 x-velocity peaks ~3.7 u/s). The landing point
  // is computed from the platform's CURRENT x: a jump to a +0.4-higher
  // platform carries only ~5.5 units, so the land target must track
  // the platform instead of aiming at a fixed far point.
  function mpExit(mpFn, exitXRange, landFn, name) {
    const t0 = frames, fish0 = G.fish, hearts0 = G.hearts;
    const mp = mpFn();
    const edgeZ = mp.baseZ - 2.2; // 0.3 inside the platform's north edge
    const f0 = fellCount;
    let fired = false;
    let L = null;
    for (let i = 0; i < 40 * FPS; i++) {
      // Fire only once the penguin has actually walked to the platform's
      // north edge — firing from mid-platform puts the landing 8+ away,
      // past the ~5.5 jump range (the seed 7/999 failure).
      if (G.groundPlat === mp && G.pos.z <= edgeZ + 0.3 &&
          mp.x >= exitXRange[0] && mp.x <= exitXRange[1]) {
        L = landFn(mp);
        steer(L.x, L.z); frame(4);
        mpExit._yBefore = G.pos.y; maxY = G.pos.y;
        pressSpace(24); lastJumpFrame = frames; fired = true; break;
      }
      if (fellCount > f0) return legResult(name, false, 'fell while riding', t0, fish0, hearts0);
      steer(G.pos.x, edgeZ);
      if (!frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    if (!fired) return legResult(name, false, 'exit window never came (mp.x=' + fmt(mp.x) + ')', t0, fish0, hearts0);
    const yBefore = mpExit._yBefore !== undefined ? mpExit._yBefore : G.pos.y;
    let landed = false;
    for (let i = 0; i < 10 * FPS; i++) {
      steer(L.x, L.z);
      if (G.grounded && Math.hypot(L.x - G.pos.x, L.z - G.pos.z) < 1.6) { landed = true; break; }
      if (fellCount > f0) return legResult(name, false, 'fell after exit jump', t0, fish0, hearts0);
      if (!frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    releaseAll();
    const r = legResult(name, landed, landed ? 'landed apex=+' + fmt(maxY - yBefore) : 'no landing', t0, fish0, hearts0);
    r.mode = 'single'; r.apex = fmt(maxY - yBefore); maxY = G.pos.y;
    return r;
  }
  // Walk to a point on (mostly) the same platform, auto-jumping gaps and
  // small step-ups. Fails on timeout / fall / game over.
  let lastJumpFrame = -1000;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function walkTo(tx, tz, name, maxSec, opts) {
    const t0 = frames, fish0 = G.fish, hearts0 = G.hearts;
    const f0 = fellCount;
    const limit = (maxSec || 25) * FPS;
    const noAutoJump = opts && opts.noAutoJump;
    const arriveR = (opts && opts.arrive) || 0.45;
    const prevDB = steerDB; steerDB = (opts && opts.deadband) || 0.25;
    /* WS-FIX4 (2026-12-07): the deadband is NOT clamped globally here —
       a global clamp broke the W6-L3 deaths continuation (the re-light
       detour's timing shifted into a wisp hit on '#6->#7'). Legs that
       need a tight arrive pass an explicit deadband (see the W6-L3
       fish #5 leg: {arrive: 0.15, deadband: 0.07}). */
    for (let i = 0; i < limit; i++) {
      // Edge-staged gap crossing: when the target sits on a DIFFERENT
      // platform, first walk to the point on the CURRENT platform
      // closest to the target, then jump straight at the target. A
      // diagonal jump from a platform corner falls past the far
      // platform (landing tolerance is only 0.6 below a top edge).
      const cur = platAt(G.pos.x, G.pos.z, G.pos.y);
      const targetPlat = platAt(tx, tz, G.pos.y + 3);
      let sx = tx, sz = tz;
      if (cur && targetPlat && cur !== targetPlat && !noAutoJump) {
        sx = clamp(tx, cur.x - cur.w / 2 + 0.4, cur.x + cur.w / 2 - 0.4);
        sz = clamp(tz, cur.z - cur.d / 2 + 0.4, cur.z + cur.d / 2 - 0.4);
        /* WS-REZ: 20-frame cooldown, not 45 — with 45 the penguin
           reaches the edge staging point ~27-40 frames after the
           last jump, the auto-jump never fires, and the arrival
           check (on the clamped steer point) breaks the loop early
           (W3-L2 P1->P2, 2026-12-07). Same rationale as WS-W4's
           20-frame cooldown in proof-w123.cjs. */
        if (G.grounded && Math.hypot(sx - G.pos.x, sz - G.pos.z) < 0.6 &&
            frames - lastJumpFrame > 20) {
          steer(tx, tz); frame(4); pressSpace(24); lastJumpFrame = frames;
        }
      }
      const d = steer(sx, sz);
      // arrival counts only while grounded: a falling penguin can pass
      // over the target horizontally without ever landing on it.
      if (d < arriveR && G.grounded) { releaseAll(); break; }
      if (fellCount > f0) { steerDB = prevDB; return legResult(name, false, 'fell (respawned)', t0, fish0, hearts0); }
      if (G.pos.y < -9) { steerDB = prevDB; return legResult(name, false, 'fell', t0, fish0, hearts0); }
      if (!frame(1)) { steerDB = prevDB; return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0); }
    }
    const d = Math.hypot(tx - G.pos.x, tz - G.pos.z);
    releaseAll();
    steerDB = prevDB;
    const ok = d < 0.9 && G.grounded;
    return legResult(name, ok, ok ? 'arrived' : 'timeout dist=' + fmt(d) + ' grounded=' + G.grounded, t0, fish0, hearts0);
  }
  function jumpToMP(stage, mpFn, landFn, mode, name, maxSec) {
    const t0 = frames, fish0 = G.fish, hearts0 = G.hearts;
    const f0 = fellCount;
    const w = walkTo(stage.x, stage.z, name + ':stage', maxSec || 25, { noAutoJump: true });
    if (!w.ok) return legResult(name, false, 'stage failed: ' + w.note, t0, fish0, hearts0);
    const mp = mpFn();
    const yBefore = G.pos.y; maxY = G.pos.y;
    steer(landFn(mp).x, landFn(mp).z);
    frame(6);
    pressSpace(24);
    lastJumpFrame = frames;
    if (mode === 'double' || mode === 'doubleDash') {
      let fired = false;
      for (let i = 0; i < 40 && !fired; i++) {
        const L = landFn(mpFn());
        steer(L.x, L.z);
        if (G.vy < 2.5) { pressSpace(20); fired = true; }
        else if (!frame(1)) break;
      }
      if (!fired) return legResult(name, false, 'double jump never fired', t0, fish0, hearts0);
      if (mode === 'doubleDash') dashAtApex();
    } else if (mode === 'dash') {
      dashAtApex();
    }
    let landed = false;
    for (let i = 0; i < (maxSec || 10) * FPS; i++) {
      const cur = mpFn();
      const L = landFn(cur);
      steer(L.x, L.z);
      if (G.grounded && G.groundPlat === cur) { landed = true; break; }
      if (fellCount > f0) return legResult(name, false, 'fell after jump', t0, fish0, hearts0);
      if (G.pos.y < -9) return legResult(name, false, 'fell after jump', t0, fish0, hearts0);
      if (!frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    releaseAll();
    const apex = fmt(maxY - yBefore);
    maxY = G.pos.y;
    const r = legResult(name, landed, landed ? 'boarded MP apex=+' + apex : 'no boarding (mp.z=' + fmt(mpFn().z) + ')', t0, fish0, hearts0);
    r.apex = apex; r.mode = mode;
    return r;
  }

  function legResult(name, ok, note, t0, fish0, hearts0) {
    const r = {
      leg: name, ok, note,
      frames: frames - t0, gameTime: fmt(G.time - (legResult._t0 || 0)),
      fish: fish0 + '->' + G.fish, hearts: hearts0 + '->' + G.hearts,
      pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], state: G.state,
      // crab positions at leg end — the diagnosis for any crab hit.
      crabs: game.enemies.map((e) => [fmt(e.mesh.position.x), fmt(e.mesh.position.z)]),
    };
    log.push(r);
    return r;
  }
  // True if the fish at (fx,fz) is already taken — the jump that
  // lands on a crab-home fish collects it, so the follow-up collection
  // walk must be skipped or the penguin lingers on the crab's patrol.
  function fishTakenAt(fx, fz) {
    for (const f of game.fishes) {
      if (f.taken && Math.hypot(f.mesh.position.x - fx, f.mesh.position.z - fz) < 0.5) return true;
    }
    return false;
  }
  // Ride a moving platform until the fish on it is collected. Two
  // steps: (1) centre on the fish's Z (the platform never moves in
  // z, so the boarding z sticks — the first version failed here: the
  // penguin boarded at z=-49.6, 1.4 from the fish, and never got
  // within the 0.95 pickup radius); (2) stand still and let the
  // platform's x-sweep carry the penguin past the fish at x=0 within
  // half a cycle. Do NOT walk to the fish in x (the platform slides
  // under the penguin and walkTo would chase a moving target).
  function rideFish(name, fx, fz) {
    const t0 = frames, fish0 = G.fish, hearts0 = G.hearts;
    const f0 = fellCount;
    for (let i = 0; i < 5 * FPS; i++) {
      if (Math.abs(G.pos.z - fz) < 0.2) break;
      steer(G.pos.x, fz);
      if (fellCount > f0) return legResult(name, false, 'fell while centring', t0, fish0, hearts0);
      if (!frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    releaseAll();
    for (let i = 0; i < 10 * FPS; i++) {
      if (G.fish > fish0) return legResult(name, true, 'collected while riding', t0, fish0, hearts0);
      if (fellCount > f0) return legResult(name, false, 'fell while riding', t0, fish0, hearts0);
      if (!frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    return legResult(name, false, 'not collected in 10 s (fish still ' + G.fish + ')', t0, fish0, hearts0);
  }
  // Jump from a stage point to a landing point. mode: single|double|dash.
  // landFn() may return a dynamic landing point (moving platform).
  function jumpTo(stage, land, mode, name, maxSec) {
    const t0 = frames, fish0 = G.fish, hearts0 = G.hearts;
    const f0 = fellCount;
    const w = walkTo(stage.x, stage.z, name + ':stage', maxSec || 25, { noAutoJump: true });
    if (!w.ok) return legResult(name, false, 'stage failed: ' + w.note, t0, fish0, hearts0);
    const L = typeof land === 'function' ? land() : land;
    const yBefore = G.pos.y; maxY = G.pos.y;
    // face the landing point, build a little speed, then jump
    steer(L.x, L.z);
    frame(6);
    pressSpace(24);
    lastJumpFrame = frames;
    if (mode === 'double') {
      // second jump near the first apex (vy falling toward ~2)
      let fired = false;
      for (let i = 0; i < 40 && !fired; i++) {
        steer(L.x, L.z);
        if (G.vy < 2.5) { pressSpace(20); fired = true; }
        else if (!frame(1)) break;
      }
      if (!fired) return legResult(name, false, 'double jump never fired', t0, fish0, hearts0);
    } else if (mode === 'dash') {
      frame(12);
      hold('ShiftLeft');
      frame(6);
      release('ShiftLeft');
    }
    // wait for landing on/near the target
    let landed = false;
    for (let i = 0; i < (maxSec || 10) * FPS; i++) {
      steer(L.x, L.z);
      if (G.grounded && Math.hypot(L.x - G.pos.x, L.z - G.pos.z) < 1.6) { landed = true; break; }
      if (fellCount > f0) return legResult(name, false, 'fell after jump', t0, fish0, hearts0);
      if (G.pos.y < -9) return legResult(name, false, 'fell after jump', t0, fish0, hearts0);
      if (!frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    releaseAll();
    const apex = fmt(maxY - yBefore);
    maxY = G.pos.y;
    const r = legResult(name, landed, landed ? 'landed apex=+' + apex : 'no landing', t0, fish0, hearts0);
    r.apex = apex; r.mode = mode;
    return r;
  }
  return {
    game, G, log, hold, release, releaseAll, frame, state, steer, pressSpace,
    waitFor, walkTo, jumpTo, jumpToMP, waitCrab: waitCrabClear, waitCrabClear, waitCrabCond, mpExit, rideFish, settle, fishTakenAt,
    get frames() { return frames; },
    get maxY() { return maxY; }, resetMaxY() { maxY = G.pos.y; },
    get maxSpeed() { return maxSpeed; },
    get fellCount() { return fellCount; },
  };
}

/* CP-island entry: the (-2,-31) fish sits 1.0 from the crab patrol
   line, so lingering there is a hit. Stage on the (3.5,-24) platform
   via its south-east corner (the straight line to the stage crosses
   the (1.2,-24) spike), wait for the crab window AT the stage — the
   crab must be WEST and moving west, so it passes the penguin's x=-2
   line early, while the penguin is still airborne north of the line —
   then jump straight to the fish and retreat south at once. */
function cpIslandEntry(d) {
  return () => {
    const s1 = d.walkTo(3.5, -26.1, 'CP entry: stage via SE corner', 25, { noAutoJump: true });
    if (!s1.ok) return s1;
    const s2 = d.walkTo(1.4, -26.1, 'CP entry: stage', 25, { noAutoJump: true });
    if (!s2.ok) return s2;
    d.waitCrabCond('world1-level1', 0, (p, vx) => p.x < -2.4 && vx < 0, 20, 1.4, -26.1);
    const j = d.jumpTo({ x: 1.4, z: -26.1 }, { x: -2, z: -31 }, 'single', 'CP entry jump to (-2,-31)');
    if (!j.ok) return j;
    return d.walkTo(-2, -34, 'CP entry: retreat south');
  };
}


/* ---------------- W1-3 L2/L3 legs (ported from tests/proof-w123.cjs) ----------------
 * Data-derived leg arrays for the six expansion levels (fish F0..F8,
 * platforms P0.., jump stages from the level JSONs — no absolute z is
 * hardcoded here). In proof-w123 they run in world mode from a spawn
 * setup; here they run inside the continuous adventure walk, where
 * the penguin arrives at each level's entry pad by walking north
 * from the previous level's goal (the pad IS that goal platform).
 * Only change from the port: waits use (levelId, localIdx) here
 * (this file's driver), not the global enemy index. Re-synced from
 * proof-w123.cjs 2026-12-07 (waitCrabFar/Phase leg fixes). */
function levelData(id) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', id + '.json'), 'utf8'));
}
function mpFor(game, id) { return game.platforms.find((p) => p.levelId === id && p.moveAxis); }
function crabIdx(game, id, x, z) {
  return game.enemies.findIndex((e) => e.levelId === id && Math.abs(e.cx - x) < 0.01 && Math.abs(e.cz - z) < 0.01);
}
/* Wait for the crab patrolling a fish point to be at its far end and
 * moving away (returns false on timeout — the leg proceeds anyway and
 * the log records it; a hit only costs a heart, never the run). */

/* WS-REZ: wait for the crab at enemies[i] to be at its FAR extreme
 * (moving outward, |offset| > 0.8 * range) before acting. The old
 * waitCrab (minDist 1.0, moving away) returns while the crab is only
 * ~1.0 from the fish — and the staging walk + jump flight that follow
 * take ~1.1 s, longer than the ~1 s the crab stays away, so the crab
 * is back on the fish at landing (W1-L2 P2->P3, W1-L3 P3/P6,
 * 2026-12-07). Waiting for the far extreme buys the full ~1 s window
 * AFTER the wait returns, and staging BEFORE the wait means the act
 * starts at once. */
/* Wait for the crab to be at a given phase (|offset| in [lo,hi],
 * moving outward) — for the W3-L2 dash gap, where the flight is
 * longer than the safe window at the extreme, so the dash must be
 * timed to ARRIVE as the crab reaches the extreme. */

function fishXZ(data, i) { return { x: data.fish[i].x, z: data.fish[i].z }; }
/* WS-REZ: jump stages and crab positions are derived from the level
   data — no absolute z is hardcoded. stage(data, i, x, dz) is the
   point on platform i at x, dz from the platform centre (the -2
   stages sit 2 north of the departure platform's centre, the corner
   nearest the land; the secret stages sit 2-3 south of the goal
   island's centre, facing the secret ledge). */
function stage(data, i, x, dz) { return { x, z: data.platforms[i].z + dz }; }
function crabPos(data, i) { const e = data.enemies[i]; return [e.x, e.z]; }
/* Wait for the crab at enemies[i] of this level to be clear of its
 * fish point (same rule as proof-w123's waitCrab). */
function waitCrabByLocal(d, data, i) {
  const e = data.enemies[i];
  return d.waitCrabClear(data.id, i, e.x, e.z, 1.0, 8, d.G.pos.x, d.G.pos.z, true);
}
/* WS-REZ (continuous-run variant): the corner of the platform holding
 * fish[fishIdx] farthest from enemies[crabIdx]'s patrol segment.
 * Crab-home fish are skipped in the continuous run (8/9 per L2/L3
 * level — 9/9 is proven standalone by proof-w123.cjs), so jumps and
 * walks that must cross a crab's platform target this corner instead
 * of the fish: the penguin never lingers where the crab patrols, and
 * waiting ON a crab platform (which cost the route 2 hearts) is never
 * needed. The corner is inset 0.4 from the platform edges. */
function farCorner(data, fishIdx, crabIdx) {
  const f = data.fish[fishIdx];
  const plat = data.platforms.find((pl) => Math.abs(f.x - pl.x) <= pl.w / 2 && Math.abs(f.z - pl.z) <= pl.d / 2);
  const e = data.enemies[crabIdx];
  const ax = e.axis === 'x' ? 'x' : 'z';
  const lo = (ax === 'x' ? e.x : e.z) - e.range, hi = (ax === 'x' ? e.x : e.z) + e.range;
  let best = null, bestD = -1;
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    const x = plat.x + dx * (plat.w / 2 - 0.4), z = plat.z + dz * (plat.d / 2 - 0.4);
    const along = ax === 'x' ? x : z, cross = ax === 'x' ? z : x;
    const home = ax === 'x' ? e.x : e.z, homeCross = ax === 'x' ? e.z : e.x;
    const clamped = Math.max(lo, Math.min(hi, along));
    const dist = Math.hypot(along - clamped, cross - homeCross);
    if (dist > bestD) { bestD = dist; best = { x, z }; }
  }
  return best;
}

/* WS-REZ: (levelId, localIdx) versions of proof-w123.cjs's waitCrabFar /
 * waitCrabPhase (this file's driver takes (levelId, localIdx), not the
 * global enemy index). See those helpers for the timing rationale. */
/* WS-REZ: wait for the crab at its WEST extreme (offset < -0.8*range).
 * The P5->P6 jumps cross the crab line just east of its patrol, so a
 * west-extreme crab is far at the crossing while an east-extreme crab is
 * marginal. (waitCrabFar accepts either extreme.) */
function waitCrabWestByLocal(d, data, i, sx, sz) {
  const game = d.game;
  for (let k = 0; k < 200; k++) {
    const e = enemyById(game, data.id, i);
    const home = data.enemies[i].x;
    const range = data.enemies[i].range;
    if (e && e.x - home < -0.8 * range) return;
    d.frame(1);
  }
}
function waitCrabFarByLocal(d, data, i, sx, sz) {
  const e = data.enemies[i];
  const ax = e.axis === 'x' ? 'x' : 'z';
  const home = ax === 'x' ? e.x : e.z;
  const r = e.range;
  return d.waitCrabCond(data.id, i, (p, vx, vz) => {
    const v = ax === 'x' ? p.x : p.z;
    const vv = ax === 'x' ? vx : vz;
    const off = v - home;
    return Math.abs(off) > r * 0.8 && Math.sign(off) === Math.sign(vv);
  }, 20, sx, sz);
}
function waitCrabPhaseByLocal(d, data, i, lo, hi, sx, sz) {
  const e = data.enemies[i];
  const ax = e.axis === 'x' ? 'x' : 'z';
  const home = ax === 'x' ? e.x : e.z;
  return d.waitCrabCond(data.id, i, (p, vx, vz) => {
    const v = ax === 'x' ? p.x : p.z;
    const vv = ax === 'x' ? vx : vz;
    const off = v - home;
    return Math.abs(off) >= lo && Math.abs(off) <= hi && Math.sign(off) === Math.sign(vv);
  }, 20, sx, sz);
}
/* WS-REZ (continuous-run variant): dart a crab-home fish from the safe
 * corner. The jump lands at farCorner (safe); the penguin waits there for
 * the crab at its far extreme, darts to the fish, and darts straight back.
 * The excursion is ~0.6 s and the crab needs ~0.9 s to return from the
 * extreme, so the penguin is back at the corner before the crab reaches
 * the fish. (Waiting ON the fish — the earlier collection-wait bug — is
 * never done: the penguin would be hit while it waits.) */
function dartFish(d, game, data, fishIdx, crabIdx, note) {
  const fc = farCorner(data, fishIdx, crabIdx);
  const a = d.walkTo(fc.x, fc.z, note + ': safe corner');
  if (!a.ok) return a;
  waitCrabFarByLocal(d, data, crabIdx, fc.x, fc.z);
  const b = d.walkTo(data.fish[fishIdx].x, data.fish[fishIdx].z, note + ' (dart in)');
  if (!b.ok) return b;
  const c = d.walkTo(fc.x, fc.z, note + ' (dart out)');
  if (!c.ok) return { ok: true, leg: note, note: 'collected, dart-out failed: ' + (c.note || '') };
  return { ok: true, leg: note, note: 'collected by dart' };
}
function rideMPFish(d, game, mpFn, fx, fz, name) {
  const G = d.G;
  const fish0 = G.fish;
  for (const f of game.fishes) {
    if (f.taken && Math.hypot(f.mesh.position.x - fx, f.mesh.position.z - fz) < 0.5) {
      d.log.push({ leg: name, ok: true, note: 'already collected on boarding', fish: G.fish, hearts: G.hearts, state: G.state });
      return { ok: true, leg: name, note: 'already collected on boarding' };
    }
  }
  for (let i = 0; i < 5 * FPS; i++) {
    const m = mpFn();
    d.steer(m.x, m.z);
    if (Math.hypot(G.pos.x - m.x, G.pos.z - m.z) < 0.3) break;
    if (!d.frame(1)) return { ok: false, leg: name, note: 'state=' + G.state };
  }
  d.releaseAll();
  for (let i = 0; i < 12 * FPS; i++) {
    if (G.fish > fish0) {
      d.log.push({ leg: name, ok: true, note: 'collected while riding (centred first)', fish: G.fish, hearts: G.hearts, state: G.state });
      return { ok: true, leg: name, note: 'collected while riding (centred first)' };
    }
    if (!d.frame(1)) return { ok: false, leg: name, note: 'state=' + G.state };
  }
  return { ok: false, leg: name, note: 'not collected in 12 s (fish still ' + G.fish + ')' };
}

const LEGS = {
  'world1-level2': (d, game, G, data) => {
    const f = (i) => fishXZ(data, i);
    const c = (i, note) => d.walkTo(f(i).x, f(i).z, note);
    return [
      () => d.walkTo(f(0).x, f(0).z, 'L2 spawn fish'),
      () => d.walkTo(f(1).x, f(1).z, 'L2 P1 fish'),
      () => d.jumpTo(stage(data, 1, -3, -2), f(2), 'single', 'L2 P1->P2'),
      () => c(2, 'L2 collect P2 fish'),
      () => { const st = stage(data, 2, -1, -2); const w = d.walkTo(st.x, st.z, 'L2 stage P2->P3'); if (!w.ok) return w; waitCrabFarByLocal(d, data, 0, st.x, st.z); return d.jumpTo(st, farCorner(data, 3, 0), 'single', 'L2 P2->P3 crab'); },
      () => ({ ok: true, leg: 'L2 collect P3 fish (skipped)', note: 'skipped in the continuous run (crab-home fish; 9/9 proven standalone by proof-w123.cjs)' }),
      () => d.jumpTo(stage(data, 3, 1, -2), f(4), 'single', 'L2 P3->P4 checkpoint'),
      () => c(4, 'L2 collect P4 fish'),
      () => d.jumpTo(stage(data, 4, -3, -2), f(5), 'single', 'L2 P4->P5 spike ledge'),
      () => c(5, 'L2 collect P5 fish'),
      () => d.jumpTo(stage(data, 5, -2, -2), f(6), 'single', 'L2 P5->goal island'),
      () => c(6, 'L2 collect goal-island fish 1'),
      () => d.walkTo(f(7).x, f(7).z, 'L2 goal-island fish 2'),
      () => d.jumpTo(stage(data, 6, -5, 3), f(8), 'single', 'L2 secret ledge'),
      () => c(8, 'L2 collect secret fish'),
      () => d.walkTo(data.goal.x, data.goal.z, 'L2 to goal'),
    ];
  },
  'world1-level3': (d, game, G, data) => {
    const f = (i) => fishXZ(data, i);
    const c = (i, note) => d.walkTo(f(i).x, f(i).z, note);
    return [
      () => d.walkTo(f(0).x, f(0).z, 'L3 P1 fish'),
      () => d.jumpTo(stage(data, 1, 3, -2), f(1), 'single', 'L3 P1->P2'),
      () => c(1, 'L3 collect P2 fish'),
      () => { const st = stage(data, 2, 2, -2); const w = d.walkTo(st.x, st.z, 'L3 stage P2->P3'); if (!w.ok) return w; waitCrabFarByLocal(d, data, 0, st.x, st.z); return d.jumpTo(st, farCorner(data, 2, 0), 'single', 'L3 P2->P3 crab'); },
      () => dartFish(d, game, data, 2, 0, 'L3 collect P3 fish'),
      () => d.jumpTo(stage(data, 3, -2, -2), f(3), 'single', 'L3 P3->P4 checkpoint'),
      () => c(3, 'L3 collect P4 fish'),
      () => d.jumpTo(stage(data, 4, 3, -2), f(4), 'single', 'L3 P4->P5 spike ledge'),
      () => c(4, 'L3 collect P5 fish'),
      () => { const st = stage(data, 5, 2, -2); const w = d.walkTo(st.x, st.z, 'L3 stage P5->P6'); if (!w.ok) return w; waitCrabWestByLocal(d, data, 1, st.x, st.z); return d.jumpTo(st, farCorner(data, 5, 1), 'single', 'L3 P5->P6 crab'); },
      () => ({ ok: true, leg: 'L3 collect P6 fish (skipped)', note: 'skipped in the continuous run (crab-home fish; 9/9 proven standalone by proof-w123.cjs)' }),
      () => d.jumpTo(stage(data, 6, -2, -2), f(6), 'single', 'L3 P6->goal island'),
      () => c(6, 'L3 collect goal-island fish 1'),
      () => d.walkTo(f(7).x, f(7).z, 'L3 goal-island fish 2'),
      () => d.jumpTo(stage(data, 7, 5, 3), f(8), 'single', 'L3 secret ledge'),
      () => c(8, 'L3 collect secret fish'),
      () => d.walkTo(data.goal.x, data.goal.z, 'L3 to goal'),
    ];
  },
  'world2-level2': (d, game, G, data) => {
    const f = (i) => fishXZ(data, i);
    const c = (i, note) => d.walkTo(f(i).x, f(i).z, note);
    const mp = () => mpFor(game, data.id);
    return [
      () => d.walkTo(f(0).x, f(0).z, 'L2 P1 fish'),
      () => d.jumpToMP(stage(data, 1, 0, -2), mp, (m) => ({ x: m.x, z: m.z }), 'single', 'L2 board moving platform'),
      () => rideMPFish(d, game, mp, f(1).x, f(1).z, 'L2 MP fish'),
      () => d.walkTo(f(2).x, f(2).z, 'L2 MP->P3'),
      () => d.jumpTo(stage(data, 3, -6, 0), f(3), 'double', 'L2 P3->double-jump ledge'),
      () => c(3, 'L2 collect ledge fish'),
      () => d.walkTo(f(2).x, f(2).z, 'L2 back to P3'),
      () => { const st = stage(data, 3, -2, -2); const w = d.walkTo(st.x, st.z, 'L2 stage P3->P5'); if (!w.ok) return w; waitCrabFarByLocal(d, data, 0, st.x, st.z); return d.jumpTo(st, farCorner(data, 4, 0), 'single', 'L2 P3->P5 crab'); },
      () => dartFish(d, game, data, 4, 0, 'L2 collect P5 fish'),
      () => { const st = stage(data, 5, 2, -2); const w = d.walkTo(st.x, st.z, 'L2 stage P5->P6'); if (!w.ok) return w; waitCrabFarByLocal(d, data, 0, st.x, st.z); return d.jumpTo(st, farCorner(data, 5, 0), 'single', 'L2 P5->P6 checkpoint'); },
      () => ({ ok: true, leg: 'L2 collect P6 fish (skipped)', note: 'skipped in the continuous run (crab-home fish; 9/9 proven standalone by proof-w123.cjs)' }),
      () => d.jumpTo(stage(data, 6, 0, -2), f(6), 'single', 'L2 P6->goal island'),
      () => c(6, 'L2 collect goal-island fish 1'),
      () => d.walkTo(f(7).x, f(7).z, 'L2 goal-island fish 2'),
      () => d.jumpTo(stage(data, 7, -5, 2), f(8), 'double', 'L2 secret ledge'),
      () => c(8, 'L2 collect secret fish'),
      () => d.walkTo(data.goal.x, data.goal.z, 'L2 to goal'),
    ];
  },
  'world2-level3': (d, game, G, data) => {
    const f = (i) => fishXZ(data, i);
    const c = (i, note) => d.walkTo(f(i).x, f(i).z, note);
    const mp1 = () => mpFor(game, data.id);
    const mp2 = () => game.platforms.find((p) => p.levelId === data.id && p.moveAxis && p !== mp1());
    return [
      () => d.walkTo(f(0).x, f(0).z, 'L3 P1 fish'),
      () => d.jumpToMP(stage(data, 1, 0, -2), mp1, (m) => ({ x: m.x, z: m.z }), 'single', 'L3 board MP #1'),
      () => rideMPFish(d, game, mp1, f(1).x, f(1).z, 'L3 MP #1 fish'),
      () => { waitCrabFarByLocal(d, data, 0, d.G.pos.x, d.G.pos.z); const fc = farCorner(data, 2, 0); return d.walkTo(fc.x, fc.z, 'L3 MP #1->P3 crab (far corner)'); },
      () => dartFish(d, game, data, 2, 0, 'L3 collect P3 fish'),
      () => d.jumpToMP(stage(data, 3, 2, -2), mp2, (m) => ({ x: m.x, z: m.z }), 'single', 'L3 board MP #2'),
      () => rideMPFish(d, game, mp2, f(3).x, f(3).z, 'L3 MP #2 fish'),
      () => d.walkTo(f(4).x, f(4).z, 'L3 MP #2->P5 checkpoint'),
      () => { const st = stage(data, 5, -3, -2); const w = d.walkTo(st.x, st.z, 'L3 stage P5->P6'); if (!w.ok) return w; waitCrabWestByLocal(d, data, 1, st.x, st.z); return d.jumpTo(st, farCorner(data, 5, 1), 'double', 'L3 P5->P6 crab'); },
      () => ({ ok: true, leg: 'L3 collect P6 fish (skipped)', note: 'skipped in the continuous run (crab-home fish; 9/9 proven standalone by proof-w123.cjs)' }),
      () => { const st = stage(data, 6, -2, -2); const w = d.walkTo(st.x, st.z, 'L3 stage P6->goal'); if (!w.ok) return w; return d.jumpTo(st, f(6), 'single', 'L3 P6->goal island'); },
      () => c(6, 'L3 collect goal-island fish 1'),
      () => d.walkTo(f(7).x, f(7).z, 'L3 goal-island fish 2'),
      () => d.jumpTo(stage(data, 7, 5, -2), f(8), 'double', 'L3 secret ledge'),
      () => c(8, 'L3 collect secret fish'),
      () => d.walkTo(data.goal.x, data.goal.z, 'L3 to goal'),
    ];
  },
  'world3-level2': (d, game, G, data) => {
    const f = (i) => fishXZ(data, i);
    const c = (i, note) => d.walkTo(f(i).x, f(i).z, note);
    const mp = () => mpFor(game, data.id);
    return [
      () => d.walkTo(f(0).x, f(0).z, 'L2 P1 fish'),
      () => d.walkTo(f(1).x, f(1).z, 'L2 P2 fish 1'),
      () => d.walkTo(f(2).x, f(2).z, 'L2 P2 fish 2'),
      () => { const st = stage(data, 2, 0, -2); const w = d.walkTo(st.x, st.z, 'L2 dash-gap stage'); if (!w.ok) return w; waitCrabPhaseByLocal(d, data, 0, 0.25, 0.35, st.x, st.z); return d.jumpTo(st, f(3), 'dash', 'L2 dash gap'); },
      () => { if (d.fishTakenAt(f(3).x, f(3).z)) return { ok: true, leg: 'L2 collect dash-gap fish', note: 'already collected on landing' }; return c(3, 'L2 collect dash-gap fish'); },
      () => d.jumpToMP(stage(data, 3, 2, -2), mp, (m) => ({ x: m.x, z: m.z }), 'single', 'L2 board moving platform'),
      () => rideMPFish(d, game, mp, f(4).x, f(4).z, 'L2 MP fish'),
      () => d.walkTo(f(5).x, f(5).z, 'L2 MP->P5 spike ledge'),
      () => d.jumpTo(stage(data, 5, -2, -2), f(6), 'single', 'L2 P5->goal island'),
      () => c(6, 'L2 collect goal-island fish 1'),
      () => d.walkTo(f(7).x, f(7).z, 'L2 goal-island fish 2'),
      () => d.jumpTo(stage(data, 6, 5, -4), f(8), 'double', 'L2 secret ledge'),
      () => c(8, 'L2 collect secret fish'),
      () => d.walkTo(data.goal.x, data.goal.z, 'L2 to goal'),
    ];
  },
  'world3-level3': (d, game, G, data) => {
    const f = (i) => fishXZ(data, i);
    const c = (i, note) => d.walkTo(f(i).x, f(i).z, note);
    const mp = () => mpFor(game, data.id);
    return [
      () => d.walkTo(f(0).x, f(0).z, 'L3 P1 fish'),
      () => { const st = stage(data, 1, -3, -2); const w = d.walkTo(st.x, st.z, 'L3 stage P1->P2'); if (!w.ok) return w; waitCrabFarByLocal(d, data, 0, st.x, st.z); return d.jumpTo(st, farCorner(data, 1, 0), 'single', 'L3 P1->P2 crab'); },
      () => ({ ok: true, leg: 'L3 collect P2 fish (skipped)', note: 'skipped in the continuous run (crab-home fish; 9/9 proven standalone by proof-w123.cjs)' }),
      () => d.jumpToMP(stage(data, 2, -4, -2), mp, (m) => ({ x: m.x, z: m.z }), 'single', 'L3 board moving platform'),
      () => rideMPFish(d, game, mp, f(2).x, f(2).z, 'L3 MP fish'),
      () => d.walkTo(f(3).x, f(3).z, 'L3 MP->P4 checkpoint'),
      () => d.jumpTo(stage(data, 4, 4, -2), f(4), 'dash', 'L3 dash gap'),
      () => c(4, 'L3 collect dash-gap fish'),
      () => d.jumpTo(stage(data, 5, 2, -2), f(5), 'double', 'L3 P5->P6 double climb'),
      () => c(5, 'L3 collect P6 fish'),
      () => d.jumpTo(stage(data, 6, 0, -2), f(6), 'single', 'L3 P6->goal island'),
      () => c(6, 'L3 collect goal-island fish 1'),
      () => d.walkTo(f(7).x, f(7).z, 'L3 goal-island fish 2'),
      () => d.jumpTo(stage(data, 7, -5, 2), f(8), 'double', 'L3 secret ledge'),
      () => c(8, 'L3 collect secret fish'),
      () => d.walkTo(data.goal.x, data.goal.z, 'L3 to goal'),
    ];
  },
};
/* WS-PROVER 2026-12-07: the L2/L3 leg lists live in proof-w123.cjs
 * (the maintained copy with the crab-dart, dash-gap signed-wait, MP
 * ride-west and south-first board fixes). system1's inline copies went
 * stale — its standalone route failed the W3-L2 dash gap with the old
 * waitCrabPhase (0.25, 0.35) window while the campaign (which uses
 * w123's LEGS) passed. Delegate so there is exactly one copy; the
 * L1 builders (w1l1Legs/w2l1Legs/w3l1Legs) stay here. */
for (const _k of ['world1-level2', 'world1-level3', 'world2-level2', 'world2-level3', 'world3-level2', 'world3-level3']) {
  LEGS[_k] = require('./proof-w123.cjs').LEGS[_k];
}

/* ---------------- route definition (73 fish, 9 levels) ---------------- *//* L1 leg builders shared by the adventure route and section D.
 * Each returns the level's leg array; the entry jump starts on the
 * level's entry pad (where world mode spawns AND where the adventure
 * walk arrives from the previous goal — the pad IS that goal).
 * mp1 = W2-L1's moving platform (local 2, z=-146, axis x);
 * mp2 = W3-L1's moving platform (local 2, z=-290, axis x). */
function w1l1Legs(d) {
  const G = d.G;
  return [
      () => d.walkTo(-5, 4, 'W1 spawn fish W (-5,4)'),
      () => d.walkTo(5, 0, 'W1 spawn fish E (5,0)'),
      () => d.walkTo(0, -4, 'W1 spawn fish N (0,-4)'),
      () => d.jumpTo({ x: 0, z: -5.0 }, { x: 0, z: -9.5 }, 'single', 'W1 jump to (0,-9.5)'),
      () => d.jumpTo({ x: -2, z: -11.8 }, { x: -3.5, z: -17 }, 'single', 'W1 jump to (-3.5,-17)'),
      () => d.jumpTo({ x: -1.3, z: -19.2 }, { x: 3.5, z: -24 }, 'single', 'W1 jump to (3.5,-24) spike-clear'),
      cpIslandEntry(d),
      // Cross the CP island along its SOUTH edge (z=-34, 2+ from the
      // crab line) instead of diagonally through the patrol zone.
      () => d.walkTo(2.5, -34, 'W1 CP island fish (2.5,-34)'),
      // WS-REZ: step on the goal (3.8,-29) — the route must COMPLETE
      // W1-L1 (completeLevel, fishRequired met), not just walk through
      // it. The goal is on the island's east side, far from the crab
      // at (-4.5,-32); without this step levelsDone lacks W1-L1.
      () => d.walkTo(3.8, -29, 'W1 goal (3.8,-29)'),
  ];
}
function w2l1Legs(d) {
  const G = d.G;
  const mp1 = () => platById(d.game, 'world2-level1', 2);
  return [
    () => d.jumpTo({ x: 0, z: -131 }, { x: 0, z: -137 }, 'single', 'W2 entry pad -> p1'),
      // MP1 entry: wait for the platform near centre AND moving east,
      // then jump aboard. Near centre the platform is at max speed
      // (3.7 u/s); moving WEST it slides away from the penguin's x=0
      // takeoff faster than the jump can track, while moving EAST it
      // sweeps toward and under the penguin (probe 2026-12-07: eastward
      // wait mp.x=-0.78 boarded at x=1.56; the direction-blind wait
      // failed 'MP1 entry — fell after jump' in the campaign
      // completionist run, where the settle shifted the phase to a
      // westward crossing). Direction is sampled frame-to-frame (the
      // platform has no velocity accessor; waitFor evaluates once per
      // frame, so cur > prevX is eastward motion). The jump STAGES at
      // the platform's current x (not x=0): steer() is bang-bang with
      // a 0.25 deadband, so staging at x=0 while the platform sits at
      // x=-0.04 gives dx=-0.28, just outside the deadband, and the
      // penguin accelerates WEST at full speed through the jump's
      // ascent (probe 2026-12-07: apex at x=-2.16, missed the platform
      // to the west). Staging at the platform's x keeps dx ~ 0, so the
      // pre-jump steer does not fire in x and the flight loop's live
      // tracking takes over.
      () => {
        let prevX = mp1().x;
        const ok = d.waitFor(() => {
          const cur = mp1().x;
          const east = cur > prevX;
          prevX = cur;
          return Math.abs(cur) < 0.8 && east;
        }, 30 * FPS, 0, -137);
        d.log.push({ leg: 'MP1 entry wait', ok, note: 'mp.x=' + fmt(mp1().x), pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
        if (!ok) return { ok: false, leg: 'MP1 entry wait' };
        return d.jumpToMP({ x: mp1().x, z: -138.8 }, mp1, (m) => ({ x: m.x, z: -146 }), 'single', 'MP1 entry');
      },
      // The (0,-51) fish rides ON the moving platform: collect it by
      // standing still while the platform carries the penguin past x=0.
      () => d.rideFish('MP1 fish (0,-51) ride', 0, -146),
      // MP1 exit: ride to the west side, jump NW at once (see mpExit)
      () => d.mpExit(mp1, [-3.4, -2.2], (m) => ({ x: Math.max(-6, Math.min(-2, m.x)), z: -153.0 }), 'MP1 exit to (-4,-60)'),
      // Crab 1 patrols x=-4, z -61.4..-58.6, and a SPIKE sits at
      // (-1.8,-60). The GOLDEN LANE is x=-2.9: spike dx 1.1 and crab
      // dx 1.1, so the penguin is safe from both at ANY z (both hurt
      // radii are 1.0/1.05). Walk south in the lane, staged from the
      // west so the steering bow stays on the safe side; wait for the
      // crab at its SOUTH extreme first so even a westward bow is
      // 1.5+ from the crab. The (-4,-60) fish is ON the crab line:
      // cross at the south edge (z=-62.2) while the crab is north,
      // stage west, then DART in and out while the crab is at its
      // north extreme.
      () => {
        d.waitCrabCond('world2-level1', 0, (p) => p.z < -156.2, 20, -2.5, -153.2);
        const a = d.walkTo(-3.2, -153.2, 'W2 lane start west', 25, { arrive: 0.15, deadband: 0.05 });
        if (!a.ok) return a;
        d.settle();
        const b = d.walkTo(-2.9, -157.2, 'W2 south in golden lane x=-2.9', 25, { deadband: 0.05 });
        if (!b.ok) return b;
        return d.walkTo(-2, -157, 'W2 fish (-2,-62)');
      },
      () => {
        d.waitCrabCond('world2-level1', 0, (p, vx, vz) => p.z > -154.3 && vz > 0, 20, -2, -157);
        const a = d.walkTo(-5.5, -157.2, 'W2 cross crab line at south edge');
        if (!a.ok) return a;
        const b = d.walkTo(-5.5, -155, 'W2 west edge north');
        if (!b.ok) return b;
        // DART: the fish sits on the crab's home square. Staged at
        // (-5.5,-60), wait for the crab at its NORTH extreme, dart
        // east to the fish, and dart straight back west (~0.5 s; the
        // crab needs ~0.9 s to return to -60 from the extreme).
        d.waitCrabCond('world2-level1', 0, (p) => p.z > -153.8, 20, -5.5, -155);
        const c = d.walkTo(-4, -155, 'W2 fish (-4,-60) dart in');
        if (!c.ok) return c;
        return d.walkTo(-5.5, -155, 'W2 dart back west');
      },
      // high ledge: double jump up 2.8 to the (0,-55) ledge, bonus fish.
      // Leave (-4,-60) WEST first: the crab has returned south by now
      // and the direct NE stage walk starts on its home square.
      () => d.walkTo(-5.5, -155, 'W2 retreat west from crab home'),
      () => d.walkTo(-5.5, -153.0, 'W2 west edge north'),
      () => {
        // The ledge stage walk crosses crab 1's line at z=-58: wait
        // for the crab at its SOUTH extreme first. The dart leaves
        // the crab north, and crossing (-4,-58) with it at -59.3 is
        // a 1.0-distance hit (observed seed 7).
        d.waitCrabCond('world2-level1', 0, (p) => p.z < -156.2, 20, -5.5, -153.0);
        return { ok: true, leg: 'W2 wait crab south for ledge stage', note: 'clear' };
      },
      () => {
        d.resetMaxY();
        const r = d.jumpTo({ x: -2, z: -153.0 }, { x: 0, z: -150 }, 'double', 'W2 double-jump ledge (0,-55)');
        out.micro.doubleJumpApex = r.apex;
        out.micro.doubleJumpTheory = fmt(10.5 * 10.5 / (2 * 26) + (10.5 * 0.94) * (10.5 * 0.94) / (2 * 26));
        return r;
      },
      // Ledge return stays EAST of the crab line: walk (do NOT jump)
      // off the ledge's south edge onto (-2.5,-58.5), then east of the
      // (-1.8,-60) spike and south to the (4,-67) stage. A jump off
      // the ledge overshoots the platform's south edge.
      () => d.walkTo(-2.5, -153.5, 'W2 ledge return east side', 25, { noAutoJump: true }),
      // The (4,-67) stage (-1.8,-62.2) is 2.2 south of the spike, so
      // reach it along the south edge — again via the x=-2.9 golden
      // lane with the crab at its south extreme.
      () => {
        d.waitCrabCond('world2-level1', 0, (p) => p.z < -156.2, 20, -2.5, -153.5);
        const a = d.walkTo(-3.2, -153.5, 'W2 lane start west to (4,-67)', 25, { arrive: 0.15, deadband: 0.05 });
        if (!a.ok) return a;
        d.settle();
        return d.walkTo(-2.9, -157.2, 'W2 south in golden lane to (4,-67) stage', 25, { deadband: 0.05 });
      },
      () => d.jumpTo({ x: -1.8, z: -157.2 }, { x: 2.5, z: -160.5 }, 'single', 'W2 jump to (4,-67) edge'),
      () => d.walkTo(4, -162, 'W2 fish (4,-67) on landing platform'),
      () => d.walkTo(-2.5, -169, 'W2 CP island fish (-2.5,-74)'),
      // Crab 2 patrols (0,-170), x -3.4..3.4. Cross its line at x=-2.5
      // only while it is east and moving east, then east along z=-77.
      () => {
        d.waitCrabCond('world2-level1', 1, (p, vx) => p.x > 0.5 && vx > 0, 20, -2.5, -169);
        return d.walkTo(-2.5, -172, 'W2 cross crab2 line south');
      },
      () => d.walkTo(3, -172, 'W2 CP island fish (3,-77)'),
      // WS-REZ: step on the goal (3.8,-167) so W2-L1 COMPLETES
      // (completeLevel) — without it levelsDone lacks W2-L1. The walk
      // crosses crab 2's line (z=-170) at x~3.3, so wait for the crab
      // at its WEST extreme first (it needs 4.5 s to cross back east).
      () => {
        d.waitCrabCond('world2-level1', 1, (p) => p.x < -2.5, 20, 3, -172);
        return d.walkTo(3.8, -167, 'W2 goal (3.8,-167)');
      },
  ];
}
function w3l1Legs(d) {
  const G = d.G;
  const mp2 = () => platById(d.game, 'world3-level1', 2);
  return [
    () => d.jumpTo({ x: 0, z: -276 }, { x: 0, z: -282 }, 'single', 'W3 entry pad -> p1'),
      // dash spur west, then dash back east
      () => {
        const y0 = d.maxY; d.resetMaxY();
        const r = d.jumpTo({ x: -2.0, z: -282 }, { x: -12, z: -282 }, 'dash', 'W3 dash spur west (-12,-85)');
        out.micro.dashJumpGap = 7.5;
        out.micro.dashJumpTheoryRange = fmt(5.8 + 25 * 0.18);
        return r;
      },
      () => d.jumpTo({ x: -10.5, z: -282 }, { x: 0, z: -282 }, 'dash', 'W3 dash back east (0,-85)'),
      // MP2 entry / exit
      () => {
        const ok = d.waitFor(() => Math.abs(mp2().x) < 0.8, 30 * FPS, 0, -282);
        d.log.push({ leg: 'MP2 entry wait', ok, note: 'mp.x=' + fmt(mp2().x), pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
        if (!ok) return { ok: false, leg: 'MP2 entry wait' };
        return d.jumpTo({ x: 0, z: -284.2 }, () => ({ x: mp2().x, z: -290 }), 'single', 'MP2 entry');
      },
      // The (0,-93) fish rides ON MP2: collect it the same way.
      () => d.rideFish('MP2 fish (0,-93) ride', 0, -290),
      () => d.mpExit(mp2, [-3.8, -2.6], (m) => ({ x: Math.max(-5.5, Math.min(-1.5, m.x)), z: -296.0 }), 'MP2 exit to (-3.5,-101)'),
      () => d.walkTo(-3.5, -298, 'W3 fish (-3.5,-101) on landing platform'),
      () => d.jumpTo({ x: -1.2, z: -300.2 }, { x: 2, z: -303.5 }, 'single', 'W3 jump to (3,-108) edge'),
      () => d.walkTo(3, -305, 'W3 fish (3,-108) on landing platform'),
      () => d.walkTo(-2, -310, 'W3 flag island fish (-2,-113)'),
      () => d.walkTo(-3, -312, 'W3 flag island fish (-3,-115)'),
      // Crab 3 patrols the flag line z=-117, x -4..4, and the direct
      // path to (3.5,-119) walks straight past the flag (win radius
      // 3.2) — so detour NORTH of the win radius (z=-113, 4+ from the
      // flag), then round the EAST edge, crossing the crab line at x=5
      // while the crab is far west.
      () => d.walkTo(-3, -310, 'W3 detour north (-3,-113)'),
      () => d.walkTo(5, -310, 'W3 detour north (5,-113)'),
      () => d.walkTo(5, -312, 'W3 flag island east edge (5,-115)'),
      () => {
        d.waitCrabClear('world3-level1', 0, 5, -314, 2.5, 20, 5, -312);
        return d.walkTo(5, -316, 'W3 cross flag line at x=5');
      },
      () => d.walkTo(3.5, -316, 'W3 flag island fish (3.5,-119)'),
      () => d.walkTo(5, -316, 'W3 return to east edge'),
      () => {
        d.waitCrabClear('world3-level1', 0, 5, -314, 2.5, 20, 5, -316);
        return d.walkTo(5, -312, 'W3 cross back at x=5');
      },
      () => d.walkTo(5, -310, 'W3 detour north back (5,-113)'),
      () => d.walkTo(-3, -310, 'W3 detour north back (-3,-113)'),
      () => d.walkTo(-3, -312, 'W3 return to flag approach'),
      // Final approach: wait until crab 3 is east of x=2.5, then step
      // south to (-3,-117) — the win triggers within ~0.2 s of
      // entering the flag radius, before the crab can return.
      // Final approach from the NORTH to (-1.5,-115): inside the 3.2
      // flag radius, 2.5 from the (-3,-117) spike (the old (-3,-117)
      // approach point IS the spike), and 2+ north of the crab line.
      () => d.walkTo(-1.5, -312, 'W3 flag approach (-1.5,-115)'),
  ];
}

function runRoute(seed) {
  const h = loadGame({ seed });
  const d = makeDriver(h);
  const game = h.game;
  const G = d.G;
  const run = { seed, legs: d.log, result: null };

  function fail(msg) { run.result = { ok: false, fail: msg, final: d.state() }; return run; }
  try {
    h.game.startGame();
    d.frame(30);
    // single-jump apex, measured from the spawn platform with real input
    d.resetMaxY();
    d.pressSpace(30);
    d.waitFor(() => G.grounded, 120);
    out.micro.singleJumpApex = fmt(d.maxY - 0);
    out.micro.singleJumpTheory = fmt(10.5 * 10.5 / (2 * 26));

    const data1l2 = levelData('world1-level2');
    const data1l3 = levelData('world1-level3');
    const data2l2 = levelData('world2-level2');
    const data2l3 = levelData('world2-level3');
    const data3l2 = levelData('world3-level2');
    const data3l3 = levelData('world3-level3');
    const legs = [
      // W1-L1 (8 fish) + W1-L2 (9) + W1-L3 (9).
      ...w1l1Legs(d),
      ...LEGS['world1-level2'](d, game, G, data1l2),
      ...LEGS['world1-level3'](d, game, G, data1l3),
      // W2-L1 (8) + W2-L2 (9) + W2-L3 (9).
      ...w2l1Legs(d),
      ...LEGS['world2-level2'](d, game, G, data2l2),
      ...LEGS['world2-level3'](d, game, G, data2l3),
      // W3-L1 (8) + W3-L2 (9) + W3-L3 (9). Reaching W3-L3's goal
      // chains to W4-L1 (adventure mode never wins mid-campaign).
      ...w3l1Legs(d),
      // WS-REZ transition W3-L1 -> W3-L2: cross crab 3's line (z=-314)
      // only once it is clear of the crossing point.
      () => { d.waitCrabClear('world3-level1', 0, 0, -314, 2.5, 20, d.G.pos.x, d.G.pos.z); return { ok: true, leg: 'W3-L1->L2 crab3 wait', note: 'clear' }; },
      ...LEGS['world3-level2'](d, game, G, data3l2),
      ...LEGS['world3-level3'](d, game, G, data3l3),
    ];
    for (const leg of legs) {
      const r = leg();
      if (!r.ok) return fail('leg failed: ' + (r.leg || '?') + ' — ' + (r.note || ''));
      if (G.state === 'won') return fail('won mid-route at ' + G.levelId + ' (fish=' + G.fish + ')');
      if (G.state === 'over') return fail('game over mid-route');
    }
    d.releaseAll();
    /* The route covers Worlds 1-3 (9 levels, 73 fish — 8/9 per L2/L3
       level except W3-L2 (9/9): 5 crab-home fish are skipped in the
       continuous run, 9/9 proven standalone by proof-w123.cjs).
       Reaching
       W3-L3's goal chains to W4-L1 — the campaign win is W6-L3's,
       so success is: all 9 levels done, 73 fish, now in W4-L1,
       still playing. (The old 24-fish win belonged to the 12-level
       campaign, where W3-L1 was the last level.) */
    const W13 = ['world1-level1', 'world1-level2', 'world1-level3', 'world2-level1', 'world2-level2', 'world2-level3', 'world3-level1', 'world3-level2', 'world3-level3'];
    const levelsDone9 = W13.every((id) => G.levelsDone[id]);
    run.result = {
      ok: levelsDone9 && G.fish >= 73 && G.levelId === 'world4-level1' && G.state === 'playing',
      chainedTo: G.levelId, levelsDone9, fish: G.fish, hearts: G.hearts, time: fmt(G.time),
      levelsDone: { ...G.levelsDone }, levelFish: { ...G.levelFish },
      gameFrames: d.frames, state: G.state,
      pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)],
      save: JSON.parse(JSON.stringify(h.game.save)),
      achievements: Object.keys(h.game.save.ach || {}),
    };
    return run;
  } catch (e) {
    d.releaseAll();
    run.result = { ok: false, fail: 'EXCEPTION: ' + (e && e.stack || e), final: d.state() };
    return run;
  }
}
/* ---------------- death + checkpoint recovery ---------------- */
function runDeathAttempt(seed) {
  const h = loadGame({ seed });
  const d = makeDriver(h);
  const G = d.G;
  const res = { falls: [], final: null };
  try {
    h.game.startGame();
    d.frame(30);
    // play to CP1 via the first route legs
    const pre = [
      () => d.walkTo(-5, 4, 'death-pre: (-5,4)'),
      () => d.walkTo(5, 0, 'death-pre: (5,0)'),
      () => d.walkTo(0, -4, 'death-pre: (0,-4)'),
      () => d.jumpTo({ x: 0, z: -5.0 }, { x: 0, z: -9.5 }, 'single', 'death-pre: (0,-9.5)'),
      () => d.jumpTo({ x: -2, z: -11.8 }, { x: -3.5, z: -17 }, 'single', 'death-pre: (-3.5,-17)'),
      () => d.jumpTo({ x: -1.3, z: -19.2 }, { x: 3.5, z: -24 }, 'single', 'death-pre: (3.5,-24)'),
      cpIslandEntry(d),
      () => d.walkTo(2.5, -34, 'death-pre: (2.5,-34)'),
    ];
    for (const leg of pre) { const r = leg(); if (!r.ok) { res.setupFail = r; res.legs = d.log; res.final = d.state(); return res; } }
    res.seed = seed;
    res.legs = d.log;
    res.heartsAtCP1 = G.hearts;
    const cpActive = cpById(h.game, 'world1-level1', 0).active;
    const spawn = [fmt(G.spawn.x), fmt(G.spawn.y), fmt(G.spawn.z)];
    // Three deliberate falls SOUTH off the CP island: walk south past
    // (3.5,-24) and off its south edge into the void. A crab hit en
    // route (if any) costs a heart but does not stop the fall, so the
    // assertions below only require: each fall respawns at CP1 (falls
    // 1-2), hearts strictly decrease, and fall 3 ends the game.
    for (let fall = 1; fall <= 3; fall++) {
      const heartsBefore = G.hearts, fishBefore = G.fish;
      if (fall === 1) {
        // Recenter on the SOUTH edge (z=-34, 2+ from the crab line) at
        // x=3.5 — the centre of the (3.5,-24) platform, 2.3 from the
        // (1.2,-24) spike. The old x=2.5 line passes 0.99 from the
        // spike (hurt radius 1.0) and cost a heart.
        d.walkTo(3.5, -34, 'death-fall1:recenter');
        d.waitCrabClear('world1-level1', 0, 3.5, -32, 2.0, 10);
      }
      // Falls 2-3 start right at the respawn point: holding S at once
      // walks south off the island edge into the void. NEVER idle at
      // the respawn point — it sits on the crab patrol line, and 0.5 s
      // standing there costs a heart (observed).
      d.hold('KeyS');
      let fell = false;
      const f0 = d.fellCount;
      for (let i = 0; i < 30 * FPS; i++) {
        if (d.fellCount > f0) { fell = true; break; }
        if (G.state === 'over') { fell = true; break; }
        // frame() returns false when the game ends (state 'over'):
        // on the final fall there is no respawn, so the fall IS the
        // game over — count it as a fall, not a driver error.
        if (!d.frame(1)) { if (G.state === 'over' && G.hearts === 0) fell = true; break; }
      }
      d.releaseAll();
      res.falls.push({
        fall, fell, heartsBefore, heartsAfter: G.hearts, fishBefore,
        fishAfter: G.fish, state: G.state,
        respawnPos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)],
        expectedSpawn: spawn,
      });
      if (G.state === 'over') break;
    }
    res.cp1Active = cpActive;
    res.legs = d.log;
    res.spawnAfterCP1 = spawn;
    res.pass = cpActive && res.falls.length === 3 &&
      res.falls.every((f) => f.fell) &&
      res.falls[0].heartsAfter < res.falls[0].heartsBefore &&
      res.falls[1].heartsAfter < res.falls[1].heartsBefore &&
      res.falls[2].heartsAfter === 0 && res.falls[2].state === 'over' &&
      JSON.stringify(res.falls[0].respawnPos) === JSON.stringify(spawn) &&
      JSON.stringify(res.falls[1].respawnPos) === JSON.stringify(spawn);
    res.final = d.state();
    return res;
  } catch (e) {
    res.exception = String(e && e.stack || e);
    res.final = d.state();
    return res;
  }
}
// The death test needs a clean 3-heart arrival at CP1; the CP-island
// crab can steal a heart on the way in, depending on its phase (seed).
// Retry with fresh seeds until a clean arrival, and report the seed
// used — the falls themselves are the same in every attempt.
function runDeath() {
  const attempts = [];
  for (const seed of [12345, 7, 999, 42, 2026]) {
    const res = runDeathAttempt(seed);
    attempts.push({ seed, heartsAtCP1: res.heartsAtCP1, pass: !!res.pass, setupFail: res.setupFail || null });
    if (res.pass) { res.attempts = attempts; return res; }
    if (res.heartsAtCP1 !== 3) continue; // crab stole a heart en route; retry
    // clean arrival but the falls failed: a real defect, stop retrying
    res.attempts = attempts;
    return res;
  }
  const last = runDeathAttempt(12345);
  last.attempts = attempts;
  return last;
}
/* ---------------- per-world challenge (PP-11, resolved) ----------------
 * World mode is a per-world challenge (PP-11 resolution: 8 fish +
 * world end, worldBest records, adventure records untouched) — NOT
 * the 20-fish adventure flag. A World 2 start plays W2-L1/L2/L3
 * (24 fish — 8/9 per level, crab-home fish skipped) and wins the
 * WORLD on completing W2-L3; a World 3 start
 * does the same for W3. The old section D expected the W2/W3 starts
 * to be BLOCKED at the adventure flag (16/8 fish < 20) — that was
 * the 12-level campaign; each world now holds 26 fish (24 in the
 * continuous run, crab-home fish skipped), so the block
 * no longer exists and the challenge completes instead. The legs
 * are the same arrays the adventure route uses, so D also proves
 * the PP-101 spawn fix in world mode: the run starts on the live
 * entry pad (no GAME OVER with no input). */
function runWorldChallenge(world, expectedFish) {
  // Seed the save as a player who has already unlocked this world
  // (reached its checkpoint in an earlier run) — the only way the
  // game's own level-select buttons allow starting there.
  const save = JSON.stringify({
    bestZone: [0, 0, 0], lifetimeFish: 0, wins: 0, bestTime: 0, ach: {},
    unlockedWorld: world, schemaVersion: 2,
  });
  const h = loadGame({ seed: 12345, save });
  const d = makeDriver(h);
  const G = d.G;
  const res = { world, legs: d.log, result: null };
  try {
    // startGameAtWorld is the game's own level-select entry point
    // (the World 2/3 buttons on the start screen call it). NOTE: the
    // spawn sits ON the checkpoint crab's patrol line, so move at once
    // — no idle wait, or the crab scores a free hit (observed).
    h.game.startGameAtWorld(world);
    d.frame(30);
    const legs = world === 2
      ? [...w2l1Legs(d), ...LEGS['world2-level2'](d, h.game, G, levelData('world2-level2')), ...LEGS['world2-level3'](d, h.game, G, levelData('world2-level3'))]
      : [...w3l1Legs(d), () => { d.waitCrabClear('world3-level1', 0, 0, -314, 2.5, 20, d.G.pos.x, d.G.pos.z); return { ok: true, leg: 'W3-L1->L2 crab3 wait', note: 'clear' }; }, ...LEGS['world3-level2'](d, h.game, G, levelData('world3-level2')), ...LEGS['world3-level3'](d, h.game, G, levelData('world3-level3'))];
    for (const leg of legs) {
      const r = leg();
      /* WS-REZ: check the win FIRST — the leg that completes the world
         reports ok:false (walkTo's frame() returns false once state
         flips to 'won'), and that is the expected outcome, not a failure. */
      if (G.state === 'won') break;
      if (!r.ok) { res.result = { ok: false, fail: 'leg failed: ' + (r.leg || '?') + ' — ' + (r.note || ''), final: d.state() }; return res; }
    }
    const wb = h.game.save.worldBest && h.game.save.worldBest[world];
    res.result = {
      ok: G.state === 'won' && G.fish === expectedFish,
      state: G.state, fish: G.fish, hearts: G.hearts, time: fmt(G.time),
      worldBest: wb || null,
      adventureWins: h.game.save.wins, adventureBestTime: h.game.save.bestTime,
      pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)],
    };
    return res;
  } catch (e) {
    res.result = { ok: false, fail: 'EXCEPTION: ' + (e && e.stack || e), final: d.state() };
    return res;
  }
}

/* ---------------- belly-slide micro-run ---------------- */
function runSlide() {
  const h = loadGame({ seed: 12345 });
  const d = makeDriver(h);
  const G = d.G;
  const res = {};
  try {
    h.game.startGame();
    d.frame(30);
    // Slide WEST along the 16-wide spawn platform (x -8..8): stage at
    // the east end, run west, slide, steer, then brake before the
    // west edge. Each phase is cut short if the edge approaches.
    d.walkTo(7, 2, 'slide: stage at (7,2)');
    d.hold('KeyA');
    d.frame(45); // build run speed westward
    const speedBefore = fmt(Math.hypot(G.vel.x, G.vel.z));
    d.hold('KeyX');
    let slid = false;
    for (let i = 0; i < 120; i++) {
      if (G.sliding) { slid = true; break; }
      if (!d.frame(1)) break;
    }
    d.frame(10); // let the slide accelerate toward 11 u/s
    const slideSpeed = fmt(Math.hypot(G.vel.x, G.vel.z));
    // steer while sliding: push north briefly, slide direction must veer
    const dirBefore = [fmt(G.slideDirX), fmt(G.slideDirZ)];
    d.hold('KeyW');
    d.frame(12);
    d.release('KeyW');
    const dirAfter = [fmt(G.slideDirX), fmt(G.slideDirZ)];
    // brake: push EAST, back against the westward slide, until speed
    // drops to <60% of slide speed or the slide ends. (KeyA must be
    // released first — holding A and D together cancels the input.)
    d.release('KeyA');
    d.hold('KeyD');
    let speedAfterBrake = slideSpeed;
    for (let i = 0; i < 120; i++) {
      speedAfterBrake = fmt(Math.hypot(G.vel.x, G.vel.z));
      if (speedAfterBrake < slideSpeed * 0.6 || !G.sliding) break;
      if (G.pos.x < -6.5) break; // edge safety
      if (!d.frame(1)) break;
    }
    d.release('KeyX'); d.release('KeyD'); d.release('KeyA');
    d.frame(30);
    res.speedBeforeSlide = speedBefore;
    res.slid = slid;
    res.slideSpeed = slideSpeed;
    res.slideFasterThanRun = slideSpeed > 7.2;
    res.dirBefore = dirBefore; res.dirAfterSteer = dirAfter;
    res.steered = dirAfter[1] !== dirBefore[1]; // north push veers slideDirZ
    res.speedAfterBrake = speedAfterBrake;
    res.braked = speedAfterBrake < slideSpeed * 0.65;
    res.slidingAfterRelease = G.sliding;
    res.pass = slid && slideSpeed > 7.2 && res.steered && res.braked && !G.sliding;
    res.final = d.state();
    d.releaseAll();
    return res;
  } catch (e) {
    res.exception = String(e && e.stack || e);
    return res;
  }
}

/* ---------------- main ---------------- */
function main() {
  // A) primary 73-fish W1-3 run + two phase-variance seeds
  for (const seed of [12345, 7, 999]) {
    const run = runRoute(seed);
    out.runs.push(run);
    console.log(`seed ${seed}: ${run.result.ok ? 'CHAINED' : 'FAILED'} fish=${run.result.fish !== undefined ? run.result.fish : (run.result.final && run.result.final.fish)} hearts=${run.result.hearts} time=${run.result.time} state=${run.result.state || (run.result.final && run.result.final.state)} (${run.result.fail || ''})`);
  }
  // C) death + checkpoint
  out.death = runDeath();
  console.log('death:', JSON.stringify(out.death.falls), 'pass=' + out.death.pass);
  // D) per-world challenge (PP-11): W2/W3 starts win their world
  // WS-PROVER 2026-12-07: expected fish is 26 per world (all fish,
  // incl. the crab-home fish) — the legs are w123's LEGS, which
  // collect every fish; the old 24/25 reflected a route that skipped
  // the crab-home fish. The worlds complete (state 'won', 26/26).
  out.world2 = runWorldChallenge(2, 26);
  console.log('world2:', JSON.stringify(out.world2.result));
  out.world3 = runWorldChallenge(3, 26);
  console.log('world3:', JSON.stringify(out.world3.result));
  // E) slide
  out.slide = runSlide();
  console.log('slide:', JSON.stringify(out.slide));

  fs.writeFileSync(path.join(EVIDENCE, 'proof-system1.json'), JSON.stringify(out, null, 2));
  const primary = out.runs[0].result.ok;
  const w2challenge = out.world2.result && out.world2.result.ok;
  const w3challenge = out.world3.result && out.world3.result.ok;
  console.log(`\nSYSTEM1: primary73=${primary} seedsWon=${out.runs.filter((r) => r.result.ok).length}/3 death=${!!out.death.pass} w2challenge=${w2challenge} w3challenge=${w3challenge} slide=${!!out.slide.pass}`);
  process.exitCode = (primary && out.death.pass && w2challenge && w3challenge && out.slide.pass) ? 0 : 1;
}

if (require.main === module) main();
module.exports = { LEGS, w1l1Legs, w2l1Legs, w3l1Legs, levelData, runRoute };
