'use strict';
/**
 * WS-CAMP123 — proof for the Worlds 1-3 expansion (6 new levels, in
 * the strip in manifest order since WS-REZ; see the level JSONs'
 * notes and DEFECT_REGISTER PP-102/PP-105).
 *
 * Runs the REAL inline game JS (tests/harness.js: Node vm, seeded RNG,
 * controlled 60 Hz fixed-step clock) and drives it ONLY through the
 * game's own keyboard input path (keydown/keyup events -> activeCodes ->
 * recomputeKeys -> step()). No teleporting, no injected fish, no
 * winGame() calls, no heart edits anywhere in the completionist runs.
 * State is READ (G, fishes, platforms) for steering and evidence only.
 *
 * One deliberate exception, documented where it occurs: each level run
 * places the penguin on the level's spawn with a direct G.pos write
 * (proof-w4's setupOn pattern). World mode teleports the penguin to
 * exactly this spawn on chain completion, so the setup is the position
 * legitimate play arrives at; the run then proves the level is
 * completable from there by keyboard-only play.
 *
 * Coverage:
 *  boot — the game boots with 18 levels / 153 fish / 163 platforms /
 *         28 checkpoints / 29 enemies; totals match the level JSONs
 *  par  — 3 seeded completionist runs per level (all 9 fish + goal),
 *         world mode, live crabs/spikes/moving platforms; per-level
 *         times; gold par = best of 3, silver = slowest
 *  chain — completing an L2 chains to the L3 (levelId advances);
 *          completing an L3 wins the world (state 'won')
 *  save — per-level records accumulate across sessions and survive a
 *         save reload; adventure records untouched
 *
 * Usage: node tests/proof-w123.cjs [section ...]
 *   sections: boot par save all (default all)
 * Output: tests/evidence/proof-w123.json + console summary.
 * Exit 0 only if every selected section passes.
 */
const fs = require('fs');
const path = require('path');
const { loadGame } = require('./harness');

const EVIDENCE = path.join(__dirname, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });
const FPS = 60;
const out = {
  generatedAt: new Date().toISOString(),
  method: 'harness vm, real inline game JS, seeded RNG, fixed 60Hz steps, keyboard events only (spawn setup noted in-file)',
  boot: {}, par: [], save: null,
};

function fmt(n) { return +n.toFixed(2); }

/* The save of a player who has cleared Worlds 1-3 (all six expansion
 * levels unlocked: unlockedWorld 6 opens every world in world mode). */
function unlockedSave() {
  return JSON.stringify({
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 6, schemaVersion: 3, worldBest: { 1: null, 2: null, 3: { time: 100, fish: 8 } },
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

/* ---------------- driver: keyboard-only steering (proof-w4.cjs, verbatim) ---------------- */
function makeDriver(h) {
  const game = h.game;
  const G = game.G;
  const held = new Set();
  const log = [];
  let frames = 0;
  let maxY = -99;
  let maxSpeed = 0;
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
      state: G.state, level: G.level, levelId: G.levelId, grounded: G.grounded,
      levelFish: Object.assign({}, G.levelFish),
      hasDoubleJump: G.hasDoubleJump, hasDash: G.hasDash,
      sliding: G.sliding, speed: fmt(Math.hypot(G.vel.x, G.vel.z)),
    };
  }
  function platAt(x, z, footY) {
    return game.platformAt(x, z, footY);
  }
  let steerDB = 0.25;
  function steer(tx, tz) {
    const dx = tx - G.pos.x, dz = tz - G.pos.z;
    if (dz < -steerDB) hold('KeyW'); else release('KeyW');
    if (dz > steerDB) hold('KeyS'); else release('KeyS');
    if (dx < -steerDB) hold('KeyA'); else release('KeyA');
    if (dx > steerDB) hold('KeyD'); else release('KeyD');
    return Math.hypot(dx, dz);
  }
  function settle() { releaseAll(); frame(15); }
  /* WS-W4: brake — steer directly against the current horizontal
   * velocity until the speed drops below 1.0 (max 30 frames). On a
   * slippery platform this is the only fast stop: releasing the keys
   * leaves a ~1.8 u slide from full speed. */
  function brake() {
    for (let i = 0; i < 30; i++) {
      const sp = Math.hypot(G.vel.x, G.vel.z);
      if (sp < 1.0) break;
      releaseAll();
      if (G.vel.x < -0.5) hold('KeyD');
      if (G.vel.x > 0.5) hold('KeyA');
      if (G.vel.z < -0.5) hold('KeyS');
      if (G.vel.z > 0.5) hold('KeyW');
      if (!frame(1)) break;
    }
    releaseAll();
  }
  function pressSpace(holdFrames) {
    hold('Space');
    frame(holdFrames || 24);
    release('Space');
  }
  /* WS-W4FIX: dash at the jump's apex (vy ~ 0) — the strongest dash
   * timing. The old driver dashed a fixed 6/12 frames after the jump,
   * which fires during the rise (double+dash) or the fall (single+dash)
   * and understates the live range: single+dash measures 10.22 u with
   * the late dash but 11.20 u at the apex, and double+dash at rise 3.8
   * measures 0 u with the early dash but 11.42 u at the apex. A gate
   * proof must use the strongest attempt a skilled player can make, so
   * both 'dash' and 'doubleDash' now dash at the apex. */
  function dashAtApex() {
    for (let i = 0; i < 60; i++) {
      if (G.vy < 0.5) break;
      if (!frame(1)) return;
    }
    hold('ShiftLeft');
    frame(6);
    release('ShiftLeft');
  }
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
        if ((now.x - px) * vx + (now.z - pz) * vz > 0) return true;
      }
      prev = now; prevT = frames;
      return false;
    }, (maxSec || 20) * FPS, sx, sz);
    log.push({ leg: 'crab-wait[' + idx + ']@(' + px + ',' + pz + ')' + (away ? ' away' : ''), ok, note: ok ? 'clear' : 'TIMEOUT proceeded anyway', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
    return ok;
  }
  /* WS-W4: wait until a collapsing platform (by game-platforms index)
   * reaches a state ('idle' | 'cracking' | 'fallen'). */
  function waitCollapse(idx, want, maxSec) {
    const p = game.platforms[idx];
    const ok = waitFor(() => p.collapse && p.collapse.state === want, (maxSec || 10) * FPS);
    log.push({ leg: 'collapse-wait[' + idx + ']=' + want, ok, note: 'state=' + (p.collapse && p.collapse.state), pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
    return ok;
  }
  function collapseState(idx) {
    const p = game.platforms[idx];
    return p.collapse ? p.collapse.state : 'solid';
  }
  // Moving-platform exit (z-axis variant of proof-system1's mpExit):
  // ride the platform (steering to its north edge) until its z is
  // inside exitZRange, then jump at once toward land.
  function mpExitZ(mpFn, exitZRange, landFn, name) {
    const t0 = frames, fish0 = G.fish, hearts0 = G.hearts;
    const mp = mpFn();
    const f0 = fellCount;
    let fired = false;
    let L = null;
    for (let i = 0; i < 40 * FPS; i++) {
      const edgeZ = mp.z - mp.d / 2 + 0.3; // 0.3 inside the platform's north edge
      if (G.groundPlat === mp && G.pos.z <= edgeZ + 0.3 &&
          mp.z >= exitZRange[0] && mp.z <= exitZRange[1]) {
        L = landFn(mp);
        steer(L.x, L.z); frame(4);
        mpExitZ._yBefore = G.pos.y; maxY = G.pos.y;
        pressSpace(24); lastJumpFrame = frames; fired = true; break;
      }
      if (fellCount > f0) return legResult(name, false, 'fell while riding', t0, fish0, hearts0);
      steer(G.pos.x, edgeZ);
      if (!frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    if (!fired) return legResult(name, false, 'exit window never came (mp.z=' + fmt(mp.z) + ')', t0, fish0, hearts0);
    const yBefore = mpExitZ._yBefore !== undefined ? mpExitZ._yBefore : G.pos.y;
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
      const cur = platAt(G.pos.x, G.pos.z, G.pos.y);
      const targetPlat = platAt(tx, tz, G.pos.y + 3);
      let sx = tx, sz = tz;
      if (cur && targetPlat && cur !== targetPlat && !noAutoJump) {
        sx = clamp(tx, cur.x - cur.w / 2 + 0.4, cur.x + cur.w / 2 - 0.4);
        sz = clamp(tz, cur.z - cur.d / 2 + 0.4, cur.z + cur.d / 2 - 0.4);
        /* WS-W4: 20-frame cooldown, not proof-system1's 45. A collapsing
           bridge must be left within 0.8 s of landing on it, and the
           penguin reaches the far edge ~26 frames after the previous
           jump — a 45-frame cooldown blocks the exit jump, the penguin
           stalls on the bridge (the arrival check breaks at the stage),
           and the bridge falls under it. 20 frames still lets the
           penguin settle after a landing before it may auto-jump. */
        if (G.grounded && Math.hypot(sx - G.pos.x, sz - G.pos.z) < 0.6 &&
            frames - lastJumpFrame > 20) {
          steer(tx, tz); frame(4); pressSpace(24); lastJumpFrame = frames;
        }
      }
      const d = steer(sx, sz);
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
      crabs: game.enemies.map((e) => [fmt(e.mesh.position.x), fmt(e.mesh.position.z)]),
    };
    log.push(r);
    return r;
  }
  // WS-W4: is the fish at (fx,fz) already taken? A jump can land right
  // on a moving-platform fish and collect it on arrival — the ride
  // must then succeed at once instead of waiting 10 s for a fish that
  // is already gone.
  function fishTakenAt(fx, fz) {
    for (const f of game.fishes) {
      if (!f.taken && Math.hypot(f.mesh.position.x - fx, f.mesh.position.z - fz) < 0.5) return false;
      if (f.taken && Math.hypot(f.mesh.position.x - fx, f.mesh.position.z - fz) < 0.5) return true;
    }
    return false;
  }
  // Ride a moving platform until the fish on it is collected (x-axis
  // platform: centre on the fish's Z, let the x-sweep carry the
  // penguin past the fish). Z-axis variant below (rideFishZ).
  function rideFish(name, fx, fz) {
    const t0 = frames, fish0 = G.fish, hearts0 = G.hearts;
    const f0 = fellCount;
    if (fishTakenAt(fx, fz)) return legResult(name, true, 'already collected on landing', t0, fish0, hearts0);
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
  // WS-W4: ride a Z-axis moving platform until the fish on it is
  // collected — centre on the fish's X, let the z-sweep carry the
  // penguin past the fish at (fx, fz).
  function rideFishZ(name, fx, fz) {
    const t0 = frames, fish0 = G.fish, hearts0 = G.hearts;
    const f0 = fellCount;
    if (fishTakenAt(fx, fz)) return legResult(name, true, 'already collected on landing', t0, fish0, hearts0);
    for (let i = 0; i < 5 * FPS; i++) {
      if (Math.abs(G.pos.x - fx) < 0.2) break;
      steer(fx, G.pos.z);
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
  // Jump from a stage point to a landing point.
  // mode: single | double | dash | doubleDash (WS-W4: double jump, then
  // a dash — the engine allows it: dash has only a 0.9 s cooldown, no
  // per-airtime limit. WS-W4FIX: the dash fires at the jump's apex
  // (dashAtApex), the strongest timing — the old fixed-delay dash
  // understated the live range, most at high rises. The validator's
  // dashMax models single-jump+dash only, so doubleDash is the bypass
  // move the validator did NOT cover — the gate proofs test it live.)
  function jumpTo(stage, land, mode, name, maxSec) {
    const t0 = frames, fish0 = G.fish, hearts0 = G.hearts;
    const f0 = fellCount;
    const w = walkTo(stage.x, stage.z, name + ':stage', maxSec || 25, { noAutoJump: true });
    if (!w.ok) return legResult(name, false, 'stage failed: ' + w.note, t0, fish0, hearts0);
    const L = typeof land === 'function' ? land() : land;
    const yBefore = G.pos.y; maxY = G.pos.y;
    steer(L.x, L.z);
    frame(6);
    pressSpace(24);
    lastJumpFrame = frames;
    if (mode === 'double' || mode === 'doubleDash') {
      let fired = false;
      for (let i = 0; i < 40 && !fired; i++) {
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
  // WS-W4: jump onto a MOVING platform, tracking it through the flight.
  // The L3 platform moves as z = base + 2*sin(1.2*t + phase) — up to
  // 2.4 u/s, so it travels ~2.6 u during a double jump's flight. A
  // fixed land point (jumpTo) goes stale mid-flight: the penguin aims
  // at where the platform WAS and lands in the void beside it (seeds
  // 999/42, mp "mid southbound"). This helper re-reads the platform's
  // position every frame, steers at it, and succeeds when the penguin
  // is grounded ON the platform — not when it is near a stale point.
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
  // WS-W4: full-speed jump — build speed toward the land point from a
  // run-up point, jump on crossing the edge predicate, then the mode's
  // mid-air move. Used for the slippery-landing micro (full-speed
  // landings) and the gate bypasses (maximum-range attempts).
  function sprintJumpTo(runup, edgeFn, land, mode, name, maxSec) {
    const t0 = frames, fish0 = G.fish, hearts0 = G.hearts;
    const f0 = fellCount;
    const w = walkTo(runup.x, runup.z, name + ':runup', maxSec || 25, { noAutoJump: true });
    if (!w.ok) return legResult(name, false, 'runup failed: ' + w.note, t0, fish0, hearts0);
    const L = typeof land === 'function' ? land() : land;
    const yBefore = G.pos.y; maxY = G.pos.y;
    // run at the land point until the edge predicate fires, then jump
    let jumped = false;
    for (let i = 0; i < 5 * FPS; i++) {
      steer(L.x, L.z);
      if (edgeFn(G.pos)) { jumped = true; break; }
      if (!frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    if (!jumped) return legResult(name, false, 'edge never reached', t0, fish0, hearts0);
    const speedAtJump = fmt(Math.hypot(G.vel.x, G.vel.z));
    pressSpace(24);
    lastJumpFrame = frames;
    if (mode === 'double' || mode === 'doubleDash') {
      let fired = false;
      for (let i = 0; i < 40 && !fired; i++) {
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
    let landedPlat = null;
    for (let i = 0; i < (maxSec || 10) * FPS; i++) {
      steer(L.x, L.z);
      if (G.grounded) {
        landedPlat = platAt(G.pos.x, G.pos.z, G.pos.y);
        if (Math.hypot(L.x - G.pos.x, L.z - G.pos.z) < 1.6) { landed = true; break; }
      }
      if (fellCount > f0) return legResult(name, false, 'fell after jump', t0, fish0, hearts0);
      if (G.pos.y < -9) return legResult(name, false, 'fell after jump', t0, fish0, hearts0);
      if (!frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    releaseAll();
    const apex = fmt(maxY - yBefore);
    maxY = G.pos.y;
    const r = legResult(name, landed, landed ? 'landed apex=+' + apex + ' speedAtJump=' + speedAtJump : 'no landing (landedPlat=' + (landedPlat ? landedPlat.x + ',' + landedPlat.z : 'none') + ')', t0, fish0, hearts0);
    r.apex = apex; r.mode = mode; r.speedAtJump = speedAtJump;
    r.landedPlat = landedPlat ? { x: landedPlat.x, z: landedPlat.z, top: landedPlat.top } : null;
    return r;
  }
  return {
    game, G, log, hold, release, releaseAll, frame, state, steer, pressSpace, dashAtApex,
    waitFor, walkTo, jumpTo, jumpToMP, sprintJumpTo, waitCrab: waitCrabClear, waitCrabClear, waitCrabCond,
    mpExitZ, rideFish, rideFishZ, settle, brake, waitCollapse, collapseState,
    get frames() { return frames; },
    get maxY() { return maxY; }, resetMaxY() { maxY = G.pos.y; },
    get maxSpeed() { return maxSpeed; },
    get fellCount() { return fellCount; },
  };
}
/* ---------------- level data ---------------- */
const NEW_LEVELS = [
  { id: 'world1-level2', world: 1, next: 'world1-level3' },
  { id: 'world1-level3', world: 1, next: null },
  { id: 'world2-level2', world: 2, next: 'world2-level3' },
  { id: 'world2-level3', world: 2, next: null },
  { id: 'world3-level2', world: 3, next: 'world3-level3' },
  { id: 'world3-level3', world: 3, next: null },
];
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
function waitCrab(d, game, id, x, z) {
  const idx = crabIdx(game, id, x, z);
  if (idx < 0) return false;
  return d.waitCrabClear(idx, x, z, 1.0, 8, d.G.pos.x, d.G.pos.z, true);
}

/* WS-REZ: wait for the crab at enemies[i] to be at its FAR extreme
 * (moving outward, |offset| > 0.8 * range) before acting. The old
 * waitCrab (minDist 1.0, moving away) returns while the crab is only
 * ~1.0 from the fish — and the staging walk + jump flight that follow
 * take ~1.1 s, longer than the ~1 s the crab stays away, so the crab
 * is back on the fish at landing (W1-L2 P2->P3, W1-L3 P3/P6,
 * 2026-12-07). Waiting for the far extreme buys the full ~1 s window
 * AFTER the wait returns, and staging BEFORE the wait means the act
 * starts at once. */
function waitCrabFar(d, game, id, i, sx, sz) {
  const e = levelData(id).enemies[i];
  const ax = e.axis === 'x' ? 'x' : 'z';
  const home = ax === 'x' ? e.x : e.z;
  const r = e.range;
  const idx = crabIdx(game, id, e.x, e.z);
  return d.waitCrabCond(idx, (p, vx, vz) => {
    const v = ax === 'x' ? p.x : p.z;
    const vv = ax === 'x' ? vx : vz;
    const off = v - home;
    return Math.abs(off) > r * 0.8 && Math.sign(off) === Math.sign(vv);
  }, 20, sx, sz);
}

/* WS-PROVER (campaign): approach-side landings + phase-timed darts.
 * The far-corner landing forced the P5->P6 flight to cross the crab
 * line at the fish: the crab returns in ~0.96 s, the jump needs ~1.6 s
 * from wait-return to touchdown, so the penguin was hit mid-flight
 * (W1-L3 P5->P6 died on every seed, 2026-12-07). And the far-extreme
 * dart wait gives only a 0.9-1.2 s window for a ~1.1 s round trip
 * (W1-L3 P3 dart lost a heart). New geometry: land on the APPROACH
 * side of the target platform (the safe corner nearest the stage), so
 * the flight never crosses the line; stage the dart ~1.8 off the line
 * on the side nearest the penguin (no walk crosses the line either);
 * time the dart by the crab's phase just after it leaves the fish
 * (window ~1.5*range/speed). The P5->P6 waits are dropped — those
 * flights are geometrically safe without them. */
function patrolDist(data, crabIdx, x, z) {
  const e = data.enemies[crabIdx];
  const ax = e.axis === 'x' ? 'x' : 'z';
  const lo = (ax === 'x' ? e.x : e.z) - e.range, hi = (ax === 'x' ? e.x : e.z) + e.range;
  const along = ax === 'x' ? x : z, cross = ax === 'x' ? z : x;
  const home = ax === 'x' ? e.x : e.z, homeCross = ax === 'x' ? e.z : e.x;
  const clamped = Math.max(lo, Math.min(hi, along));
  return Math.hypot(along - clamped, cross - homeCross);
}
function farCorner(data, fishIdx, crabIdx) {
  const f = data.fish[fishIdx];
  const plat = data.platforms.find((pl) => Math.abs(f.x - pl.x) <= pl.w / 2 && Math.abs(f.z - pl.z) <= pl.d / 2);
  let best = null, bestD = -1;
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    const x = plat.x + dx * (plat.w / 2 - 0.4), z = plat.z + dz * (plat.d / 2 - 0.4);
    const dist = patrolDist(data, crabIdx, x, z);
    if (dist > bestD) { bestD = dist; best = { x, z }; }
  }
  return best;
}
/* Landing corner for a crab-crossing jump: the platform corner that is
 * safe (>=1.5 from the patrol segment) and NEAREST the departure
 * point, so the flight stays on the approach side and never crosses
 * the line. Falls back to the farthest corner if none is safe. */
function landCorner(data, fishIdx, crabIdx, from) {
  const f = data.fish[fishIdx];
  const plat = data.platforms.find((pl) => Math.abs(f.x - pl.x) <= pl.w / 2 && Math.abs(f.z - pl.z) <= pl.d / 2);
  let best = null, bestD = Infinity;
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    const x = plat.x + dx * (plat.w / 2 - 0.4), z = plat.z + dz * (plat.d / 2 - 0.4);
    if (patrolDist(data, crabIdx, x, z) < 1.5) continue;
    const d = Math.hypot(x - from.x, z - from.z);
    if (d < bestD) { bestD = d; best = { x, z }; }
  }
  return best || farCorner(data, fishIdx, crabIdx);
}
/* Near staging point for a dart: ~1.8 units off the patrol line,
 * perpendicular to the crab's axis, clamped to the platform holding
 * the fish — on the side NEAREST the penguin's current position, so
 * the walk there never crosses the line. The dart-in is ~0.55 s.
 * Falls back to the far corner if the platform is too narrow. */
function dartStaging(data, fishIdx, crabIdx, from) {
  const f = data.fish[fishIdx];
  const plat = data.platforms.find((pl) => Math.abs(f.x - pl.x) <= pl.w / 2 && Math.abs(f.z - pl.z) <= pl.d / 2);
  const e = data.enemies[crabIdx];
  const OFF = 1.8;
  let best = null, bestD = Infinity;
  for (const s of [-1, 1]) {
    let x = f.x, z = f.z;
    if (e.axis === 'x') z = f.z + s * OFF; else x = f.x + s * OFF;
    x = Math.max(plat.x - plat.w / 2 + 0.4, Math.min(plat.x + plat.w / 2 - 0.4, x));
    z = Math.max(plat.z - plat.d / 2 + 0.4, Math.min(plat.z + plat.d / 2 - 0.4, z));
    if (patrolDist(data, crabIdx, x, z) < 1.3) continue;
    const d = Math.hypot(x - from.x, z - from.z);
    if (d < bestD) { bestD = d; best = { x, z }; }
  }
  return best || farCorner(data, fishIdx, crabIdx);
}
function dartFish(d, game, data, fishIdx, crabIdx, note) {
  const G = d.G;
  const fish0 = G.fish;
  const fc = dartStaging(data, fishIdx, crabIdx, G.pos);
  const a = d.walkTo(fc.x, fc.z, note + ': safe corner');
  if (!a.ok) return a;
  /* Phase-timed dart: wait for the crab 80-95% of the way to its
   * extreme, moving outward. The dart-in below takes ~0.3 s (26 deg
   * of crab phase), so the penguin reaches the fish just as the crab
   * reaches its extreme — the farthest it ever gets from the fish
   * (1.18-1.62 from the penguin's z, vs the 1.05 hit radius). The old
   * window (15-50% of range) returned at the low edge, so the penguin
   * arrived at the fish while the crab was still at 0.99 from its z:
   * W1-L3 P3/P6 lost hearts at the END of the 36-frame dart-in.
   * The window must match the dart-in duration — if the dart-in is
   * ever retimed, this window moves with it. */
  const r = data.enemies[crabIdx].range;
  waitCrabPhase(d, game, data.id, crabIdx, 0.8 * r, 0.95 * r, fc.x, fc.z);
  /* Dart in — stop the moment the fish is collected (it fires at
   * d<0.95 on the way in). Walking on to a 0.7 positional arrival
   * wasted ~0.3 s on the line while the crab closed in. */
  const hearts0 = G.hearts;
  const t1 = d.frames;
  let inOk = false, inNote = '';
  for (let i = 0; i < 2 * FPS; i++) {
    if (G.fish > fish0) { inOk = true; inNote = 'fish collected'; break; }
    if (G.hearts < hearts0) { inNote = 'lost a heart during dart-in'; break; }
    d.steer(data.fish[fishIdx].x, data.fish[fishIdx].z);
    if (!d.frame(1)) { inNote = 'state=' + G.state; break; }
    if (G.grounded && Math.hypot(data.fish[fishIdx].x - G.pos.x, data.fish[fishIdx].z - G.pos.z) < 0.7) {
      inNote = 'arrived without collecting'; break;
    }
  }
  d.releaseAll();
  d.log.push({ leg: note + ' (dart in)', ok: inOk, note: inNote || 'timeout',
    frames: d.frames - t1, fish: fish0 + '->' + G.fish, hearts: hearts0 + '->' + G.hearts,
    state: G.state, pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)] });
  if (!inOk) return { ok: false, leg: note, note: 'dart-in: ' + (inNote || 'timeout') };
  /* Dart out: get clear of the patrol segment ASAP — stop as soon as
   * the penguin is 1.5+ from the segment (crab hit radius is 1.05),
   * rather than decelerating precisely onto the staging point. */
  const t0 = d.frames;
  let okOut = false;
  for (let i = 0; i < 2 * FPS; i++) {
    d.steer(fc.x, fc.z);
    if (patrolDist(data, crabIdx, G.pos.x, G.pos.z) > 1.5 ||
        Math.hypot(fc.x - G.pos.x, fc.z - G.pos.z) < 0.5) { okOut = true; break; }
    if (!d.frame(1)) break;
  }
  d.releaseAll();
  d.log.push({ leg: note + ' (dart out)', ok: okOut, note: okOut ? 'clear of the line' : 'did not clear in 2 s',
    frames: d.frames - t0, fish: G.fish, hearts: G.hearts, state: G.state,
    pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)] });
  if (!okOut) return { ok: true, leg: note, note: 'collected, dart-out did not clear (still near the line)' };
  return { ok: true, leg: note, note: 'collected by dart' };
}
/* Wait for the crab to be at a given phase (|offset| in [lo,hi],
 * moving outward) — used by the phase-timed darts (dartFish): the
 * dart-in is short, so waiting just past the fish for the crab to
 * head out gives the round trip its window. (The W3-L2 dash gap does
 * NOT use this — its 63-frame flight is 120 deg of crab phase, so the
 * wait must fire in the return phase; see waitCrabSigned.) */
/* WS-PROVER (campaign): side-specific far-extreme wait. waitCrabFar
 * accepts EITHER extreme, but a stage walk that crosses the patrol
 * line is only safe with the crab on ONE side (away from the stage /
 * crossing). E.g. W1-L2 P3->P4: the stage (1,-56) is west of crab 0's
 * patrol [2.3,4.7] and the walk crosses it at x=2.48 — the crab must
 * be EAST, or the penguin is hit mid-walk (campaign seeds 12345/7/999,
 * 2026-12-07). The wait steers to (sx,sz), so callers pass the
 * penguin's current (safe) position, not the stage. */
function waitCrabSide(d, game, id, i, side, sx, sz, frac) {
  const e = levelData(id).enemies[i];
  const ax = e.axis === 'x' ? 'x' : 'z';
  const home = ax === 'x' ? e.x : e.z;
  const r = e.range;
  const idx = crabIdx(game, id, e.x, e.z);
  const th = r * (frac === undefined ? 0.8 : frac);
  return d.waitCrabCond(idx, (p, vx, vz) => {
    const v = ax === 'x' ? p.x : p.z;
    const vv = ax === 'x' ? vx : vz;
    const off = v - home;
    return off * side > th && Math.sign(off) === Math.sign(vv);
  }, 20, sx, sz);
}

/* WS-PROVER (campaign): signed-phase wait. waitCrabPhase only fires
 * while the crab moves OUTWARD (sign(off)==sign(vv)), but a long
 * flight can require the wait to fire in the RETURN phase: the W3-L2
 * dash flight is 63 frames = 120 deg of crab phase, so to land as the
 * crab reaches the +extreme (90 deg) the wait must fire at -30 deg
 * (off -0.6, moving toward +) — a phase waitCrabPhase cannot express.
 * offLo/offHi are SIGNED offsets along the crab's axis; vvSign is the
 * required sign of the crab's velocity along that axis. */
function waitCrabSigned(d, game, id, i, offLo, offHi, vvSign, sx, sz) {
  const e = levelData(id).enemies[i];
  const ax = e.axis === 'x' ? 'x' : 'z';
  const home = ax === 'x' ? e.x : e.z;
  const idx = crabIdx(game, id, e.x, e.z);
  return d.waitCrabCond(idx, (p, vx, vz) => {
    const v = ax === 'x' ? p.x : p.z;
    const vv = ax === 'x' ? vx : vz;
    const off = v - home;
    return off >= offLo && off <= offHi && Math.sign(vv) === vvSign;
  }, 20, sx, sz);
}

function waitCrabPhase(d, game, id, i, lo, hi, sx, sz) {
  const e = levelData(id).enemies[i];
  const ax = e.axis === 'x' ? 'x' : 'z';
  const home = ax === 'x' ? e.x : e.z;
  const idx = crabIdx(game, id, e.x, e.z);
  return d.waitCrabCond(idx, (p, vx, vz) => {
    const v = ax === 'x' ? p.x : p.z;
    const vv = ax === 'x' ? vx : vz;
    const off = v - home;
    return Math.abs(off) >= lo && Math.abs(off) <= hi && Math.sign(off) === Math.sign(vv);
  }, 20, sx, sz);
}

function fishXZ(data, i) { return { x: data.fish[i].x, z: data.fish[i].z }; }
/* WS-REZ: jump stages and crab positions are derived from the level
   data — no absolute z is hardcoded. stage(data, i, x, dz) is the
   point on platform i at x, dz from the platform centre (the -2
   stages sit 2 north of the departure platform's centre, the corner
   nearest the land; the secret stages sit 2-3 south of the goal
   island's centre, facing the secret ledge). */
function stage(data, i, x, dz) { return { x, z: data.platforms[i].z + dz }; }
function crabPos(data, i) { const e = data.enemies[i]; return [e.x, e.z]; }

/* Ride a moving-platform fish. The fish sits at the platform's BASE
 * position; the platform carries the rider over it twice per cycle.
 * jumpToMP can land the penguin at the platform's edge (a boarding
 * offset of up to ~2.5 that the ride then preserves forever), so this
 * helper first steers to the platform's LIVE centre — zeroing the
 * offset — and only then waits for the ride to pass over the fish.
 * (proof-w4's rideFish/rideFishZ centre one axis only; on W3-L3 seed
 * 12345 that left a 2.5 offset and the fish was never collected.)
 * WS-REZ: a jump can also land right ON the fish and collect it on
 * boarding (W3-L2 seeds 12345/999: the PP-88 entry-pad growth 9x11 ->
 * 11x13 shifted the opening walk by 8 frames and the MP phase at
 * boarding, so the fish is collected on the board instead of on the
 * ride). rideFish/rideFishZ already handle this via fishTakenAt; this
 * helper must too, or it waits 12 s for a fish that is already gone. */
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

/* ---------------- per-level leg scripts ----------------
 * Coordinates come from the level JSONs (fish F0..F8, platforms P0..).
 * jumpTo stages are the departure platform's corner nearest the land
 * (a centre stage makes a diagonal jump 9+ long and the penguin falls
 * into the void — W1-L3/W2-L2 seed runs, 2026-12-07). After every
 * jumpTo the penguin walks onto the fish itself: jumpTo stops at 1.6
 * from the land point but a fish needs <0.95, so a bare jumpTo can
 * "land" without collecting. Goal-island order is the GOLD ROUTE
 * (PP-103): the second goal-island fish first (the 8th fish, outside
 * the 3.4 goal radius), then the secret (the 9th), then the goal —
 * the reverse order crosses the goal radius with 8 fish and the level
 * completes before the 9th fish is collected (W1-L3/W2-L3 seed runs,
 * 2026-12-07; W2-L2/W3-L2 recorded silver instead of gold). */
const LEGS = {
  'world1-level2': (d, game, G, data) => {
    const f = (i) => fishXZ(data, i);
    const c = (i, note) => d.walkTo(f(i).x, f(i).z, note);
    return [
      () => d.walkTo(f(0).x, f(0).z, 'L2 spawn fish'),
      () => d.walkTo(f(1).x, f(1).z, 'L2 P1 fish'),
      () => d.jumpTo(stage(data, 1, -3, -2), f(2), 'single', 'L2 P1->P2'),
      () => c(2, 'L2 collect P2 fish'),
      () => { const st = stage(data, 2, -1, -2); const w = d.walkTo(st.x, st.z, 'L2 stage P2->P3'); if (!w.ok) return w; waitCrabFar(d, game, data.id, 0, st.x, st.z); return d.jumpTo(st, landCorner(data, 3, 0, st), 'single', 'L2 P2->P3 crab'); },
      () => dartFish(d, game, data, 3, 0, 'L2 collect P3 fish'),
      () => { const st = stage(data, 3, 1, -2); waitCrabSide(d, game, data.id, 0, +1, G.pos.x, G.pos.z); return d.jumpTo(st, f(4), 'single', 'L2 P3->P4 checkpoint'); },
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
      () => { const st = stage(data, 2, 2, -2); const w = d.walkTo(st.x, st.z, 'L3 stage P2->P3'); if (!w.ok) return w; waitCrabFar(d, game, data.id, 0, st.x, st.z); return d.jumpTo(st, landCorner(data, 2, 0, st), 'single', 'L3 P2->P3 crab'); },
      () => dartFish(d, game, data, 2, 0, 'L3 collect P3 fish'),
      () => { const st = stage(data, 3, -2, -2); waitCrabSide(d, game, data.id, 0, +1, G.pos.x, G.pos.z); return d.jumpTo(st, f(3), 'single', 'L3 P3->P4 checkpoint'); },
      () => c(3, 'L3 collect P4 fish'),
      () => d.jumpTo(stage(data, 4, 3, -2), f(4), 'single', 'L3 P4->P5 spike ledge'),
      () => c(4, 'L3 collect P5 fish'),
      () => { const st = stage(data, 5, 2, -2); const w = d.walkTo(st.x, st.z, 'L3 stage P5->P6'); if (!w.ok) return w; return d.jumpTo(st, landCorner(data, 5, 1, st), 'single', 'L3 P5->P6 crab'); },
      () => dartFish(d, game, data, 5, 1, 'L3 collect P6 fish'),
      () => { const st = stage(data, 6, -2, -2); waitCrabSide(d, game, data.id, 1, -1, G.pos.x, G.pos.z); return d.jumpTo(st, f(6), 'single', 'L3 P6->goal island'); },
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
      () => { const st = stage(data, 3, -2, -2); const w = d.walkTo(st.x, st.z, 'L2 stage P3->P5'); if (!w.ok) return w; waitCrabFar(d, game, data.id, 0, st.x, st.z); return d.jumpTo(st, landCorner(data, 4, 0, st), 'single', 'L2 P3->P5 crab'); },
      () => dartFish(d, game, data, 4, 0, 'L2 collect P5 fish'),
      () => { const st = stage(data, 5, 2, -2); const w = d.walkTo(st.x, st.z, 'L2 stage P5->P6'); if (!w.ok) return w; waitCrabFar(d, game, data.id, 0, st.x, st.z); return d.jumpTo(st, landCorner(data, 5, 0, st), 'single', 'L2 P5->P6 checkpoint'); },
      () => dartFish(d, game, data, 5, 0, 'L2 collect P6 fish'),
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
      () => { waitCrabFar(d, game, data.id, 0, d.G.pos.x, d.G.pos.z); const fc = landCorner(data, 2, 0, d.G.pos); return d.walkTo(fc.x, fc.z, 'L3 MP #1->P3 crab (approach corner)'); },
      () => dartFish(d, game, data, 2, 0, 'L3 collect P3 fish'),
      () => d.jumpToMP(stage(data, 3, 2, -2), mp2, (m) => ({ x: m.x, z: m.z }), 'single', 'L3 board MP #2'),
      () => rideMPFish(d, game, mp2, f(3).x, f(3).z, 'L3 MP #2 fish'),
      () => d.walkTo(f(4).x, f(4).z, 'L3 MP #2->P5 checkpoint'),
      () => { const st = stage(data, 5, -3, -2); const w = d.walkTo(st.x, st.z, 'L3 stage P5->P6'); if (!w.ok) return w; return d.jumpTo(st, landCorner(data, 5, 1, st), 'double', 'L3 P5->P6 crab'); },
      () => dartFish(d, game, data, 5, 1, 'L3 collect P6 fish'),
      () => { const st = stage(data, 6, -2, -2); /* WS-PROVER (campaign): the stage walk crosses crab 1's line (z=-264) at x≈-3.2 — wait for it west (frac 0.2: x<-4.28) before walking, or the penguin is hit mid-walk (campaign 2026-12-07: hearts 3->2). The waitCrabFar after the walk only guards the jump. */ waitCrabSide(d, game, data.id, 1, -1, G.pos.x, G.pos.z, 0.2); const w = d.walkTo(st.x, st.z, 'L3 stage P6->goal'); if (!w.ok) return w; waitCrabFar(d, game, data.id, 1, st.x, st.z); return d.jumpTo(st, f(6), 'single', 'L3 P6->goal island'); },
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
      /* WS-PROVER (campaign): in adventure mode every enemy is live
       * (entityLive returns true when mode !== 'world', PP-63 gates
       * only world mode), so the W3-L1 crab — range 4.0, patrolling
       * x in [-4,4] at z=-314, 2 units from this level's spawn — can
       * hit the penguin as it walks south across z=-314 (campaign
       * probe 2026-12-07: hit at frame 14, dist 0.94). Wait for it at
       * a far extreme before crossing; the spawn is 2.06 north of its
       * line, so waiting there is safe. World mode skips the wait
       * (the crab does not patrol there, and the wait would time out). */
      () => { if (G.mode !== 'world') waitCrabFar(d, game, 'world3-level1', 0, G.pos.x, G.pos.z); return d.walkTo(f(0).x, f(0).z, 'L2 P1 fish'); },
      () => d.walkTo(f(1).x, f(1).z, 'L2 P2 fish 1'),
      () => d.walkTo(f(2).x, f(2).z, 'L2 P2 fish 2'),
      () => { const st = stage(data, 2, 0, -2); const w = d.walkTo(st.x, st.z, 'L2 dash-gap stage'); if (!w.ok) return w; waitCrabSigned(d, game, data.id, 0, -0.7, -0.5, +1, st.x, st.z); return d.jumpTo(st, f(3), 'dash', 'L2 dash gap'); },
      () => c(3, 'L2 collect dash-gap fish'),
      () => { const w = d.walkTo(G.pos.x, data.platforms[3].z - 2, 'L2 dash-gap exit south'); if (!w.ok) return w; return d.jumpToMP(stage(data, 3, 2, -2), mp, (m) => ({ x: m.x, z: m.z }), 'single', 'L2 board moving platform'); },
      () => rideMPFish(d, game, mp, f(4).x, f(4).z, 'L2 MP fish'),
      () => { const m = mp(); /* Ride the MP west before exiting: the MP->P5 jump only clears from the MP's west side (it boards anywhere in x in [2,6], and from the east extreme the 9-unit diagonal to platform 5 falls short — seed 12345 fell after the dash-gap retiming shifted the MP phase, 2026-12-07). Steer to the MP's live centre while it sweeps west, then walk out. */ for (let i = 0; i < 10 * FPS && m.x > 2.6; i++) { d.steer(m.x, m.z); if (!d.frame(1)) break; } d.releaseAll(); return d.walkTo(f(5).x, f(5).z, 'L2 MP->P5 spike ledge'); },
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
      () => { const st = stage(data, 1, -3, -2); const w = d.walkTo(st.x, st.z, 'L3 stage P1->P2'); if (!w.ok) return w; waitCrabFar(d, game, data.id, 0, st.x, st.z); return d.jumpTo(st, landCorner(data, 1, 0, st), 'single', 'L3 P1->P2 crab'); },
      () => dartFish(d, game, data, 1, 0, 'L3 collect P2 fish'),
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

/* ---------------- one level run ---------------- */
function runLevel(spec, seed, saveSeed) {
  const data = levelData(spec.id);
  const h = loadGame({ seed, save: saveSeed || unlockedSave() });
  const d = makeDriver(h);
  const game = h.game;
  const G = d.G;
  const run = { id: spec.id, seed, legs: [], result: null };
  try {
    game.startGameAtWorld(spec.world);
    d.frame(30);
    /* Direct setup (proof-w4 setupOn pattern): world mode teleports
     * the penguin to exactly this spawn on chain completion. */
    G.levelId = spec.id;
    G.pos.set(data.spawn.x, data.spawn.y, data.spawn.z);
    G.vel.set(0, 0, 0);
    G.spawn = G.pos.clone();
    G.levelStartTime = G.time;
    d.frame(5);
    const legs = LEGS[spec.id](d, game, G, data);
    for (const leg of legs) {
      const r = leg();
      /* The level can complete mid-leg (the last fish sits inside the
       * goal radius) — that is success, not a leg failure. */
      if (G.levelsDone[spec.id]) break;
      if (!r.ok) {
        run.result = { ok: false, fail: 'leg failed: ' + (r.leg || '?') + ' — ' + (r.note || ''), final: d.state(), legs: d.log };
        return run;
      }
    }
    d.frame(10);
    const rec = game.save.levels[spec.id];
    const chainOk = spec.next ? G.levelId === spec.next : G.state === 'won';
    run.result = {
      ok: !!G.levelsDone[spec.id] && G.fish === 9 && !!rec && chainOk,
      completed: !!G.levelsDone[spec.id],
      fish: G.fish,
      time: rec ? rec.bestTime : null,
      medal: rec ? rec.medal : null,
      hearts: G.hearts,
      frames: d.frames,
      state: G.state,
      levelIdAfter: G.levelId,
      chainOk,
      fell: d.fellCount > 0,
      final: d.state(),
      legs: d.log,
      save: JSON.parse(JSON.stringify(game.save)),
    };
    return run;
  } catch (e) {
    d.releaseAll();
    run.result = { ok: false, fail: 'EXCEPTION: ' + (e && e.stack || e), final: d.state() };
    return run;
  }
}

/* ---------------- boot ---------------- */
function runBoot() {
  console.log('\n== boot: 18 levels / 153 fish ==');
  const h = loadGame({ seed: 12345, save: unlockedSave() });
  const game = h.game;
  game.startGameAtWorld(1);
  /* Totals from the level JSONs (source of truth), live counts from the
   * built game — they must agree. */
  const files = fs.readdirSync(path.join(__dirname, '..', 'src', 'levels'))
    .filter((f) => f.endsWith('.json') && f !== 'manifest.json');
  const want = { levels: files.length, platforms: 0, fish: 0, checkpoints: 0, enemies: 0 };
  for (const f of files) {
    const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', f), 'utf8'));
    want.platforms += d.platforms.length;
    want.fish += d.fish.length;
    want.checkpoints += d.checkpoints.length;
    want.enemies += d.enemies.length;
  }
  const got = {
    levels: want.levels,
    platforms: game.platforms.length,
    fish: game.fishes.length,
    checkpoints: game.checkpoints.length,
    enemies: game.enemies.length,
    totalFish: game.totalFish(),
  };
  const pass = got.platforms === want.platforms && got.fish === want.fish &&
    got.checkpoints === want.checkpoints && got.enemies === want.enemies &&
    got.totalFish === want.fish && want.levels === 18 && want.fish === 153;
  out.boot = { want, got, pass };
  console.log('  want ' + JSON.stringify(want) + ' got ' + JSON.stringify(got) + ' -> ' + (pass ? 'PASS' : 'FAIL'));
  return pass;
}

/* ---------------- par ---------------- */
function runPar() {
  console.log('\n== par: 3 seeded completionist runs per level ==');
  const seeds = [12345, 7, 999];
  let pass = true;
  for (const spec of NEW_LEVELS) {
    const runs = [];
    for (const seed of seeds) {
      const r = runLevel(spec, seed);
      runs.push({ seed, ok: r.result.ok, time: r.result.time, medal: r.result.medal,
        hearts: r.result.hearts, frames: r.result.frames, chainOk: r.result.chainOk,
        fell: r.result.fell, fail: r.result.fail || null, legs: r.result.legs || [] });
      console.log('  ' + spec.id + ' seed ' + seed + ': ' +
        (r.result.ok ? 'PASS time=' + r.result.time + 's medal=' + r.result.medal + ' hearts=' + r.result.hearts + ' frames=' + r.result.frames + (r.result.fell ? ' (fell once, recovered)' : '') : 'FAIL ' + (r.result.fail || JSON.stringify(r.result))));
      if (!r.result.ok) pass = false;
    }
    const times = runs.filter((r) => r.ok).map((r) => r.time);
    const pars = times.length === seeds.length
      ? { gold: Math.ceil(Math.min(...times)), silver: Math.ceil(Math.max(...times)) } : null;
    out.par.push({ id: spec.id, runs, pars });
    console.log('  ' + spec.id + ' pars: ' + (pars ? 'gold=' + pars.gold + 's silver=' + pars.silver + 's' : 'UNMEASURED'));
  }
  out.parPass = pass;
  return pass;
}

/* ---------------- save ---------------- */
function runSave() {
  console.log('\n== save: records accumulate across sessions + survive reload ==');
  /* Play the six levels in sequence, each in its own session seeded
   * with the previous session's save (the real player pattern: play a
   * level, quit, come back, play the next). */
  let saveStr = unlockedSave();
  const times = {};
  for (const spec of NEW_LEVELS) {
    const r = runLevel(spec, 12345, saveStr);
    if (!r.result.ok) {
      out.save = { pass: false, fail: spec.id + ' setup run failed: ' + (r.result.fail || '') };
      console.log('  save: FAIL (' + spec.id + ' run failed)');
      return false;
    }
    times[spec.id] = r.result.time;
    saveStr = JSON.stringify(r.result.save);
  }
  /* Reload the accumulated save in a fresh game and check the records. */
  const h = loadGame({ seed: 7, save: saveStr });
  const s = h.game.save;
  const checks = {};
  for (const spec of NEW_LEVELS) {
    const rec = s.levels[spec.id];
    checks[spec.id] = !!rec && rec.completed === true && rec.bestFish === 9 &&
      rec.bestTime > 0 && ['bronze', 'silver', 'gold'].indexOf(rec.medal) >= 0;
  }
  /* World-mode runs must not touch the adventure records. */
  checks.adventureUntouched = s.bestTime === 100 && s.wins === 1;
  const pass = Object.values(checks).every(Boolean);
  out.save = { checks, times, pass };
  console.log('  ' + JSON.stringify(checks) + ' -> ' + (pass ? 'PASS' : 'FAIL'));
  return pass;
}

/* ---------------- main ---------------- */
function main() {
  const args = process.argv.slice(2);
  const sections = args.length ? args : ['all'];
  const want = (s) => sections.includes('all') || sections.includes(s);
  let pass = true;
  if (want('boot')) pass = runBoot() && pass;
  if (want('par')) pass = runPar() && pass;
  if (want('save')) pass = runSave() && pass;
  fs.writeFileSync(path.join(EVIDENCE, 'proof-w123.json'), JSON.stringify(out, null, 2));
  console.log('\nproof-w123: ' + (pass ? 'ALL CHECKS PASSED' : 'FAILURES PRESENT') +
    ' (evidence tests/evidence/proof-w123.json)');
  process.exit(pass ? 0 : 1);
}
if (require.main === module) main();
module.exports = { LEGS, runLevel, levelData };
