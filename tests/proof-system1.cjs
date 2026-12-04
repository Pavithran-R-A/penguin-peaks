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
 *  A) full 24-fish route, input-driven, seeds 12345 / 7 / 999 (different
 *     moving-platform phases + crab phases)
 *  B) single-jump apex, double-jump apex, dash distance (measured live
 *     inside the run, from real key input)
 *  C) death + checkpoint recovery (3 falls after CP1 -> game over)
 *  D) individual-world completion: World 2 start (max 16 fish) and
 *     World 3 start (max 8 fish) can never reach the 20-fish flag
 *     requirement -> BLOCKED-ON-PP-11 evidence
 *  E) belly-slide control (separate micro-run)
 *
 * Usage: node tests/proof-system1.cjs
 * Output: tests/evidence/proof-system1.json + console summary.
 * Exit 0 only if A (at least the primary seed) + C + E pass and D
 * reproduces the PP-11 block exactly as predicted.
 */
const fs = require('fs');
const path = require('path');
const { loadGame } = require('./harness');

const EVIDENCE = path.join(__dirname, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });
const FPS = 60;
const out = {
  generatedAt: new Date().toISOString(),
  method: 'harness vm, real inline game JS, seeded RNG, fixed 60Hz steps, keyboard events only',
  runs: [], micro: {}, death: null, world2: null, world3: null, slide: null,
};

function fmt(n) { return +n.toFixed(2); }

/* ---------------- driver: keyboard-only steering ---------------- */
function makeDriver(h) {
  const game = h.game;
  const G = game.G;
  const held = new Set();
  const log = [];
  let frames = 0;
  let maxY = -99;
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
  function waitCrabCond(idx, test, maxSec, sx, sz) {
    const e = game.enemies[idx];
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
    log.push({ leg: 'crab-cond-wait[' + idx + ']', ok, note: ok ? 'clear' : 'TIMEOUT proceeded anyway', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
    return ok;
  }
  // Wait until a crab is at least minDist from (px,pz). With away=true
  // also require it to be moving AWAY from the point (two samples):
  // a crab at its patrol extreme moving outward gives ~1 s before it
  // can return to the crossing. Standing on a crab's patrol line while
  // waiting is a free hit, so the caller stages off the line.
  function waitCrabClear(idx, px, pz, minDist, maxSec, sx, sz, away) {
    const e = game.enemies[idx];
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
    log.push({ leg: 'crab-wait[' + idx + ']@(' + px + ',' + pz + ')' + (away ? ' away' : ''), ok, note: ok ? 'clear' : 'TIMEOUT proceeded anyway', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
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
        if (G.grounded && Math.hypot(sx - G.pos.x, sz - G.pos.z) < 0.6 &&
            frames - lastJumpFrame > 45) {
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
    waitFor, walkTo, jumpTo, waitCrab: waitCrabClear, waitCrabClear, waitCrabCond, mpExit, rideFish, settle,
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
    d.waitCrabCond(0, (p, vx) => p.x < -2.4 && vx < 0, 20, 1.4, -26.1);
    const j = d.jumpTo({ x: 1.4, z: -26.1 }, { x: -2, z: -31 }, 'single', 'CP entry jump to (-2,-31)');
    if (!j.ok) return j;
    return d.walkTo(-2, -34, 'CP entry: retreat south');
  };
}

/* ---------------- route definition (24 fish) ---------------- */
function runRoute(seed) {
  const h = loadGame({ seed });
  const d = makeDriver(h);
  const G = d.G;
  const run = { seed, legs: d.log, result: null };
  const mp1 = () => h.game.platforms[6];
  const mp2 = () => h.game.platforms[11];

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

    const legs = [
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
      () => d.jumpTo({ x: 0, z: -36.0 }, { x: 0, z: -42 }, 'single', 'W2 jump to (0,-42)'),
      // MP1 entry: wait for the platform near centre, then jump aboard
      () => {
        const ok = d.waitFor(() => Math.abs(mp1().x) < 0.8, 30 * FPS, 0, -42);
        d.log.push({ leg: 'MP1 entry wait', ok, note: 'mp.x=' + fmt(mp1().x), pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
        if (!ok) return { ok: false, leg: 'MP1 entry wait' };
        return d.jumpTo({ x: 0, z: -43.8 }, () => ({ x: mp1().x, z: -51 }), 'single', 'MP1 entry');
      },
      // The (0,-51) fish rides ON the moving platform: collect it by
      // standing still while the platform carries the penguin past x=0.
      () => d.rideFish('MP1 fish (0,-51) ride', 0, -51),
      // MP1 exit: ride to the west side, jump NW at once (see mpExit)
      () => d.mpExit(mp1, [-3.4, -2.2], (m) => ({ x: Math.max(-6, Math.min(-2, m.x)), z: -58.0 }), 'MP1 exit to (-4,-60)'),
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
        d.waitCrabCond(1, (p) => p.z < -61.2, 20, -2.5, -58.2);
        const a = d.walkTo(-3.2, -58.2, 'W2 lane start west', 25, { arrive: 0.15, deadband: 0.05 });
        if (!a.ok) return a;
        d.settle();
        const b = d.walkTo(-2.9, -62.2, 'W2 south in golden lane x=-2.9', 25, { deadband: 0.05 });
        if (!b.ok) return b;
        return d.walkTo(-2, -62, 'W2 fish (-2,-62)');
      },
      () => {
        d.waitCrabCond(1, (p, vx, vz) => p.z > -59.3 && vz > 0, 20, -2, -62);
        const a = d.walkTo(-5.5, -62.2, 'W2 cross crab line at south edge');
        if (!a.ok) return a;
        const b = d.walkTo(-5.5, -60, 'W2 west edge north');
        if (!b.ok) return b;
        // DART: the fish sits on the crab's home square. Staged at
        // (-5.5,-60), wait for the crab at its NORTH extreme, dart
        // east to the fish, and dart straight back west (~0.5 s; the
        // crab needs ~0.9 s to return to -60 from the extreme).
        d.waitCrabCond(1, (p) => p.z > -58.75, 20, -5.5, -60);
        const c = d.walkTo(-4, -60, 'W2 fish (-4,-60) dart in');
        if (!c.ok) return c;
        return d.walkTo(-5.5, -60, 'W2 dart back west');
      },
      // high ledge: double jump up 2.8 to the (0,-55) ledge, bonus fish.
      // Leave (-4,-60) WEST first: the crab has returned south by now
      // and the direct NE stage walk starts on its home square.
      () => d.walkTo(-5.5, -60, 'W2 retreat west from crab home'),
      () => d.walkTo(-5.5, -58.0, 'W2 west edge north'),
      () => {
        // The ledge stage walk crosses crab 1's line at z=-58: wait
        // for the crab at its SOUTH extreme first. The dart leaves
        // the crab north, and crossing (-4,-58) with it at -59.3 is
        // a 1.0-distance hit (observed seed 7).
        d.waitCrabCond(1, (p) => p.z < -61.2, 20, -5.5, -58.0);
        return { ok: true, leg: 'W2 wait crab south for ledge stage', note: 'clear' };
      },
      () => {
        d.resetMaxY();
        const r = d.jumpTo({ x: -2, z: -58.0 }, { x: 0, z: -55 }, 'double', 'W2 double-jump ledge (0,-55)');
        out.micro.doubleJumpApex = r.apex;
        out.micro.doubleJumpTheory = fmt(10.5 * 10.5 / (2 * 26) + (10.5 * 0.94) * (10.5 * 0.94) / (2 * 26));
        return r;
      },
      // Ledge return stays EAST of the crab line: walk (do NOT jump)
      // off the ledge's south edge onto (-2.5,-58.5), then east of the
      // (-1.8,-60) spike and south to the (4,-67) stage. A jump off
      // the ledge overshoots the platform's south edge.
      () => d.walkTo(-2.5, -58.5, 'W2 ledge return east side', 25, { noAutoJump: true }),
      // The (4,-67) stage (-1.8,-62.2) is 2.2 south of the spike, so
      // reach it along the south edge — again via the x=-2.9 golden
      // lane with the crab at its south extreme.
      () => {
        d.waitCrabCond(1, (p) => p.z < -61.2, 20, -2.5, -58.5);
        const a = d.walkTo(-3.2, -58.5, 'W2 lane start west to (4,-67)', 25, { arrive: 0.15, deadband: 0.05 });
        if (!a.ok) return a;
        d.settle();
        return d.walkTo(-2.9, -62.2, 'W2 south in golden lane to (4,-67) stage', 25, { deadband: 0.05 });
      },
      () => d.jumpTo({ x: -1.8, z: -62.2 }, { x: 2.5, z: -65.5 }, 'single', 'W2 jump to (4,-67) edge'),
      () => d.walkTo(4, -67, 'W2 fish (4,-67) on landing platform'),
      () => d.walkTo(-2.5, -74, 'W2 CP island fish (-2.5,-74)'),
      // Crab 2 patrols (0,-75), x -3.4..3.4. Cross its line at x=-2.5
      // only while it is east and moving east, then east along z=-77.
      () => {
        d.waitCrabCond(2, (p, vx) => p.x > 0.5 && vx > 0, 20, -2.5, -74);
        return d.walkTo(-2.5, -77, 'W2 cross crab2 line south');
      },
      () => d.walkTo(3, -77, 'W2 CP island fish (3,-77)'),
      () => d.jumpTo({ x: 0, z: -79.0 }, { x: 0, z: -85 }, 'single', 'W3 jump to (0,-85)'),
      // dash spur west, then dash back east
      () => {
        const y0 = d.maxY; d.resetMaxY();
        const r = d.jumpTo({ x: -2.0, z: -85 }, { x: -12, z: -85 }, 'dash', 'W3 dash spur west (-12,-85)');
        out.micro.dashJumpGap = 7.5;
        out.micro.dashJumpTheoryRange = fmt(5.8 + 25 * 0.18);
        return r;
      },
      () => d.jumpTo({ x: -10.5, z: -85 }, { x: 0, z: -85 }, 'dash', 'W3 dash back east (0,-85)'),
      // MP2 entry / exit
      () => {
        const ok = d.waitFor(() => Math.abs(mp2().x) < 0.8, 30 * FPS, 0, -85);
        d.log.push({ leg: 'MP2 entry wait', ok, note: 'mp.x=' + fmt(mp2().x), pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
        if (!ok) return { ok: false, leg: 'MP2 entry wait' };
        return d.jumpTo({ x: 0, z: -87.2 }, () => ({ x: mp2().x, z: -93 }), 'single', 'MP2 entry');
      },
      // The (0,-93) fish rides ON MP2: collect it the same way.
      () => d.rideFish('MP2 fish (0,-93) ride', 0, -93),
      () => d.mpExit(mp2, [-3.8, -2.6], (m) => ({ x: Math.max(-5.5, Math.min(-1.5, m.x)), z: -99.0 }), 'MP2 exit to (-3.5,-101)'),
      () => d.walkTo(-3.5, -101, 'W3 fish (-3.5,-101) on landing platform'),
      () => d.jumpTo({ x: -1.2, z: -103.2 }, { x: 2, z: -106.5 }, 'single', 'W3 jump to (3,-108) edge'),
      () => d.walkTo(3, -108, 'W3 fish (3,-108) on landing platform'),
      () => d.walkTo(-2, -113, 'W3 flag island fish (-2,-113)'),
      () => d.walkTo(-3, -115, 'W3 flag island fish (-3,-115)'),
      // Crab 3 patrols the flag line z=-117, x -4..4, and the direct
      // path to (3.5,-119) walks straight past the flag (win radius
      // 3.2) — so detour NORTH of the win radius (z=-113, 4+ from the
      // flag), then round the EAST edge, crossing the crab line at x=5
      // while the crab is far west.
      () => d.walkTo(-3, -113, 'W3 detour north (-3,-113)'),
      () => d.walkTo(5, -113, 'W3 detour north (5,-113)'),
      () => d.walkTo(5, -115, 'W3 flag island east edge (5,-115)'),
      () => {
        d.waitCrabClear(3, 5, -117, 2.5, 20, 5, -115);
        return d.walkTo(5, -119, 'W3 cross flag line at x=5');
      },
      () => d.walkTo(3.5, -119, 'W3 flag island fish (3.5,-119)'),
      () => d.walkTo(5, -119, 'W3 return to east edge'),
      () => {
        d.waitCrabClear(3, 5, -117, 2.5, 20, 5, -119);
        return d.walkTo(5, -115, 'W3 cross back at x=5');
      },
      () => d.walkTo(5, -113, 'W3 detour north back (5,-113)'),
      () => d.walkTo(-3, -113, 'W3 detour north back (-3,-113)'),
      () => d.walkTo(-3, -115, 'W3 return to flag approach'),
      // Final approach: wait until crab 3 is east of x=2.5, then step
      // south to (-3,-117) — the win triggers within ~0.2 s of
      // entering the flag radius, before the crab can return.
      // Final approach from the NORTH to (-1.5,-115): inside the 3.2
      // flag radius, 2.5 from the (-3,-117) spike (the old (-3,-117)
      // approach point IS the spike), and 2+ north of the crab line.
      () => {
        const r = d.walkTo(-1.5, -115, 'W3 flag approach (-1.5,-115)');
        if (G.state === 'won' && G.fish === 24) return { ok: true, leg: 'W3 flag approach (-1.5,-115)', note: 'WON with 24/24 fish' };
        return r;
      },
    ];
    for (const leg of legs) {
      const r = leg();
      if (!r.ok) return fail('leg failed: ' + (r.leg || '?') + ' — ' + (r.note || ''));
      if (G.state === 'won') break;
      if (G.state === 'over') return fail('game over mid-route');
    }
    d.releaseAll();
    const won = G.state === 'won';
    run.result = {
      ok: won && G.fish === 24, won, fish: G.fish, hearts: G.hearts, time: fmt(G.time),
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
    const cpActive = h.game.checkpoints[0].active;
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
        d.waitCrabClear(0, 3.5, -32, 2.0, 10);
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

/* ---------------- individual-world completion (PP-11) ---------------- */
function runWorldStart(world, legs) {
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
    for (const leg of legs(d)) {
      const r = leg();
      if (!r.ok) { res.result = { ok: false, fail: 'leg failed: ' + r.leg + ' — ' + r.note, final: d.state() }; return res; }
      if (G.state === 'won') break;
    }
    // walk onto the flag and wait: it must NOT win below 20 fish.
    // Crab 3 patrols the flag line; wait until it is east AND moving
    // east, step to (-3,-117) (inside the 3.2 flag radius), read the
    // warn flag at once, and retreat north — standing ON the line
    // for 3 s is a guaranteed crab hit.
    // Approach from the NORTH to (-1.5,-115): inside the flag radius,
    // 2.5 from the (-3,-117) spike, 2+ north of the crab line. Read the
    // warn flag, then retreat north — never stand on the line.
    d.walkTo(-1.5, -115, 'flag approach (-1.5,-115)');
    const warned = G._flagWarned > 0;
    d.walkTo(-1.5, -113.5, 'flag approach: retreat north');
    d.frame(60);
    res.flagWarnedEarly = warned;
    res.result = {
      fish: G.fish, hearts: G.hearts, time: fmt(G.time), state: G.state,
      pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)],
      maxFishPossible: world === 2 ? 16 : 8,
      flagWarned: G._flagWarned > 0,
      blockedAsPredicted: G.state !== 'won' && G.fish < 20,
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
(function main() {
  // A) primary 24-fish run + two phase-variance seeds
  for (const seed of [12345, 7, 999]) {
    const run = runRoute(seed);
    out.runs.push(run);
    console.log(`seed ${seed}: ${run.result.ok ? 'WON' : 'FAILED'} fish=${run.result.fish !== undefined ? run.result.fish : (run.result.final && run.result.final.fish)} hearts=${run.result.hearts} time=${run.result.time} state=${run.result.state || (run.result.final && run.result.final.state)} (${run.result.fail || ''})`);
  }
  // C) death + checkpoint
  out.death = runDeath();
  console.log('death:', JSON.stringify(out.death.falls), 'pass=' + out.death.pass);
  // D) individual worlds (expected BLOCKED-ON-PP-11)
  const w2Legs = (d) => [
    () => d.jumpTo({ x: 0, z: -36.0 }, { x: 0, z: -42 }, 'single', 'W2 start jump to (0,-42)'),
    () => { const mp1 = () => d.game.platforms[6];
      const ok = d.waitFor(() => Math.abs(mp1().x) < 0.8, 30 * FPS, 0, -42);
      if (!ok) return { ok: false, leg: 'MP1 entry wait' };
      return d.jumpTo({ x: 0, z: -43.8 }, () => ({ x: mp1().x, z: -51 }), 'single', 'MP1 entry'); },
    () => d.rideFish('MP1 fish (0,-51) ride', 0, -51),
    () => d.mpExit(() => d.game.platforms[6], [-3.4, -2.2], (m) => ({ x: Math.max(-6, Math.min(-2, m.x)), z: -58.0 }), 'MP1 exit'),
    () => {
      d.waitCrabCond(1, (p) => p.z < -61.2, 20, -2.5, -58.2);
      const a = d.walkTo(-3.2, -58.2, 'W2 lane start west', 25, { arrive: 0.15, deadband: 0.05 });
      if (!a.ok) return a;
      d.settle();
      const b = d.walkTo(-2.9, -62.2, 'W2 south in golden lane x=-2.9', 25, { deadband: 0.05 });
      if (!b.ok) return b;
      return d.walkTo(-2, -62, 'W2 fish (-2,-62)');
    },
    () => {
      d.waitCrabCond(1, (p, vx, vz) => p.z > -59.3 && vz > 0, 20, -2, -62);
      const a = d.walkTo(-5.5, -62.2, 'W2 cross crab line at south edge');
      if (!a.ok) return a;
      const b = d.walkTo(-5.5, -60, 'W2 west edge north');
      if (!b.ok) return b;
      d.waitCrabCond(1, (p) => p.z > -58.75, 20, -5.5, -60);
      const c = d.walkTo(-4, -60, 'W2 fish (-4,-60) dart in');
      if (!c.ok) return c;
      return d.walkTo(-5.5, -60, 'W2 dart back west');
    },
    () => d.walkTo(-5.5, -60, 'W2 retreat west from crab home'),
    () => d.walkTo(-5.5, -58.0, 'W2 west edge north 2'),
    () => {
      d.waitCrabCond(1, (p) => p.z < -61.2, 20, -5.5, -58.0);
      return { ok: true, leg: 'W2 wait crab south for ledge stage', note: 'clear' };
    },
    () => d.jumpTo({ x: -2, z: -58.0 }, { x: 0, z: -55 }, 'double', 'W2 ledge'),
    () => d.walkTo(-2.5, -58.5, 'W2 ledge return east side', 25, { noAutoJump: true }),
    () => {
      d.waitCrabCond(1, (p) => p.z < -61.2, 20, -2.5, -58.5);
      const a = d.walkTo(-3.2, -58.5, 'W2 lane start west to (4,-67)', 25, { arrive: 0.15, deadband: 0.05 });
      if (!a.ok) return a;
      d.settle();
      return d.walkTo(-2.9, -62.2, 'W2 south in golden lane to (4,-67) stage', 25, { deadband: 0.05 });
    },
    () => d.jumpTo({ x: -1.8, z: -62.2 }, { x: 2.5, z: -65.5 }, 'single', 'W2 jump (4,-67)'),
    () => d.walkTo(4, -67, 'W2 fish (4,-67)'),
    () => d.walkTo(-2.5, -74, 'W2 fish (-2.5,-74)'),
    () => {
      d.waitCrabCond(2, (p, vx) => p.x > 0.5 && vx > 0, 20, -2.5, -74);
      return d.walkTo(-2.5, -77, 'W2 cross crab2 line south');
    },
    () => d.walkTo(3, -77, 'W2 fish (3,-77)'),
    () => d.jumpTo({ x: 0, z: -79.0 }, { x: 0, z: -85 }, 'single', 'W3 jump (0,-85)'),
    () => d.jumpTo({ x: -2.0, z: -85 }, { x: -12, z: -85 }, 'dash', 'W3 dash spur'),
    () => d.jumpTo({ x: -10.5, z: -85 }, { x: 0, z: -85 }, 'dash', 'W3 dash back'),
    () => { const mp2 = () => d.game.platforms[11];
      const ok = d.waitFor(() => Math.abs(mp2().x) < 0.8, 30 * FPS, 0, -85);
      if (!ok) return { ok: false, leg: 'MP2 entry wait' };
      return d.jumpTo({ x: 0, z: -87.2 }, () => ({ x: mp2().x, z: -93 }), 'single', 'MP2 entry'); },
    () => d.rideFish('MP2 fish (0,-93) ride', 0, -93),
    () => d.mpExit(() => d.game.platforms[11], [-3.8, -2.6], (m) => ({ x: Math.max(-5.5, Math.min(-1.5, m.x)), z: -99.0 }), 'MP2 exit'),
    () => d.walkTo(-3.5, -101, 'W3 fish (-3.5,-101)'),
    () => d.jumpTo({ x: -1.2, z: -103.2 }, { x: 2, z: -106.5 }, 'single', 'W3 jump (3,-108)'),
    () => d.walkTo(3, -108, 'W3 fish (3,-108)'),
    () => d.walkTo(-2, -113, 'W3 fish (-2,-113)'),
    () => d.walkTo(-3, -115, 'W3 fish (-3,-115)'),
    () => d.walkTo(-3, -113, 'W3 detour north (-3,-113)'),
    () => d.walkTo(5, -113, 'W3 detour north (5,-113)'),
    () => d.walkTo(5, -115, 'W3 east edge (5,-115)'),
    () => {
      d.waitCrabClear(3, 5, -117, 2.5, 20, 5, -115);
      return d.walkTo(5, -119, 'W3 cross flag line at x=5');
    },
    () => d.walkTo(3.5, -119, 'W3 fish (3.5,-119)'),
    () => d.walkTo(5, -119, 'W3 return to east edge'),
    () => {
      d.waitCrabClear(3, 5, -117, 2.5, 20, 5, -119);
      return d.walkTo(5, -115, 'W3 cross back at x=5');
    },
    () => d.walkTo(5, -113, 'W3 detour north back (5,-113)'),
    () => d.walkTo(-3, -113, 'W3 detour north back (-3,-113)'),
    () => d.walkTo(-3, -115, 'W3 return to flag approach'),
  ];
  out.world2 = runWorldStart(2, w2Legs);
  console.log('world2:', JSON.stringify(out.world2.result));
  const w3Legs = (d) => [
    () => d.jumpTo({ x: 0, z: -79.0 }, { x: 0, z: -85 }, 'single', 'W3 jump (0,-85)'),
    () => d.jumpTo({ x: -2.0, z: -85 }, { x: -12, z: -85 }, 'dash', 'W3 dash spur'),
    () => d.jumpTo({ x: -10.5, z: -85 }, { x: 0, z: -85 }, 'dash', 'W3 dash back'),
    () => { const mp2 = () => d.game.platforms[11];
      const ok = d.waitFor(() => Math.abs(mp2().x) < 0.8, 30 * FPS, 0, -85);
      if (!ok) return { ok: false, leg: 'MP2 entry wait' };
      return d.jumpTo({ x: 0, z: -87.2 }, () => ({ x: mp2().x, z: -93 }), 'single', 'MP2 entry'); },
    () => d.rideFish('MP2 fish (0,-93) ride', 0, -93),
    () => d.mpExit(() => d.game.platforms[11], [-3.8, -2.6], (m) => ({ x: Math.max(-5.5, Math.min(-1.5, m.x)), z: -99.0 }), 'MP2 exit'),
    () => d.walkTo(-3.5, -101, 'W3 fish (-3.5,-101)'),
    () => d.jumpTo({ x: -1.2, z: -103.2 }, { x: 2, z: -106.5 }, 'single', 'W3 jump (3,-108)'),
    () => d.walkTo(3, -108, 'W3 fish (3,-108)'),
    () => d.walkTo(-2, -113, 'W3 fish (-2,-113)'),
    () => d.walkTo(-3, -115, 'W3 fish (-3,-115)'),
    () => d.walkTo(-3, -113, 'W3 detour north (-3,-113)'),
    () => d.walkTo(5, -113, 'W3 detour north (5,-113)'),
    () => d.walkTo(5, -115, 'W3 east edge (5,-115)'),
    () => {
      d.waitCrabClear(3, 5, -117, 2.5, 20, 5, -115);
      return d.walkTo(5, -119, 'W3 cross flag line at x=5');
    },
    () => d.walkTo(3.5, -119, 'W3 fish (3.5,-119)'),
    () => d.walkTo(5, -119, 'W3 return to east edge'),
    () => {
      d.waitCrabClear(3, 5, -117, 2.5, 20, 5, -119);
      return d.walkTo(5, -115, 'W3 cross back at x=5');
    },
    () => d.walkTo(5, -113, 'W3 detour north back (5,-113)'),
    () => d.walkTo(-3, -113, 'W3 detour north back (-3,-113)'),
    () => d.walkTo(-3, -115, 'W3 return to flag approach'),
  ];
  out.world3 = runWorldStart(3, w3Legs);
  console.log('world3:', JSON.stringify(out.world3.result));
  // E) slide
  out.slide = runSlide();
  console.log('slide:', JSON.stringify(out.slide));

  fs.writeFileSync(path.join(EVIDENCE, 'proof-system1.json'), JSON.stringify(out, null, 2));
  const primary = out.runs[0].result.ok;
  const w2blocked = out.world2.result && out.world2.result.blockedAsPredicted && out.world2.result.fish === 16;
  const w3blocked = out.world3.result && out.world3.result.blockedAsPredicted && out.world3.result.fish === 8;
  console.log(`\nSYSTEM1: primary24=${primary} seedsWon=${out.runs.filter((r) => r.result.ok).length}/3 death=${!!out.death.pass} w2blocked=${w2blocked} w3blocked=${w3blocked} slide=${!!out.slide.pass}`);
  process.exitCode = (primary && out.death.pass && w2blocked && w3blocked && out.slide.pass) ? 0 : 1;
})();
