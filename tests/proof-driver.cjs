'use strict';
/**
 * WS-CAMP78 — shared proof driver for the World 7 + World 8 provers.
 *
 * Factored VERBATIM from tests/proof-w6.cjs (makeDriver, WS-W6) — the
 * driver is generic: keyboard-only steering through the game's own
 * input path (keydown/keyup -> activeCodes -> recomputeKeys ->
 * step()), no teleporting, no injected fish, no winGame() calls.
 * State is READ (G, fishes, platforms, runes, enemies) for steering
 * and evidence only. proof-w6.cjs keeps its own inline copy (it is
 * proven and untouched); proof-w7.cjs and proof-w8.cjs require this
 * module so the three provers steer identically.
 *
 * Exports:
 *   FPS, fmt, EVIDENCE (tests/evidence, created on load),
 *   makeDriver(h) — the keyboard-only driver (walkTo, jumpTo,
 *     jumpToBrake, jumpToMP, jumpFromMP, sprintJumpTo, rideFishZ,
 *     waitFor, waitEnemyClear/waitEnemyCond, brake, settle, ...),
 *   unlockedSaveFor(world) — the save of a player who has cleared
 *     Worlds 1..world-1 (unlockedWorld = world, lifetimeFish and
 *     worldBest extended from the W6 save),
 *   setupOn(world, levelId, x, y, z, save) — load + startGameAtWorld
 *     + place the penguin (a MECHANIC test setup, documented in the
 *     provers that use it; completionist runs prove the positions
 *     are reachable by legitimate play),
 *   runeOf(h, levelId, order) — the live rune of a level + order.
 */
const fs = require('fs');
const path = require('path');
const { loadGame } = require('./harness');

const EVIDENCE = path.join(__dirname, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });
const FPS = 60;

function fmt(n) { return +n.toFixed(2); }

/* The save of a player who has cleared Worlds 1..world-1.
 * Fish per world: W1 8, W2 8, W3 8, W4 25, W5 26, W6 24, W7 27
 * (lifetimeFish is the running total: 75 after W5, 99 after W6,
 * 126 after W7). worldBest mirrors the W6 save's shape, extended
 * one world at a time. */
function unlockedSaveFor(world) {
  const FISH_PER_WORLD = { 1: 8, 2: 8, 3: 8, 4: 25, 5: 26, 6: 24, 7: 27 };
  const BEST_PER_WORLD = {
    3: { time: 100, fish: 8 }, 4: { time: 100, fish: 25 },
    5: { time: 100, fish: 26 }, 6: { time: 100, fish: 24 },
    7: { time: 100, fish: 27 },
  };
  let lifetimeFish = 0;
  const worldBest = { 1: null, 2: null };
  for (let w = 3; w < world; w++) {
    lifetimeFish += FISH_PER_WORLD[w];
    worldBest[w] = BEST_PER_WORLD[w];
  }
  lifetimeFish += FISH_PER_WORLD[1] + FISH_PER_WORLD[2];
  return JSON.stringify({
    bestZone: Array(world - 1).fill(8), lifetimeFish, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: world, schemaVersion: 3,
    worldBest,
    levels: {}, cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}

function setupOn(world, levelId, x, y, z, save) {
  const h = loadGame({ seed: 12345, save });
  const d = makeDriver(h);
  const G = d.G;
  h.game.startGameAtWorld(world);
  G.levelId = levelId;
  G.pos.set(x, y, z);
  G.vel.set(0, 0, 0);
  d.frame(30);
  return { h, d, G };
}

/* The rune of a given level + order in the live runes[] array. */
function runeOf(h, levelId, order) {
  return h.game.runes.filter((r) => r.levelId === levelId && r.order === order)[0];
}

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
      /* PP-124 (WS-FIX4): the spawn the penguin respawns at is the one
         live BEFORE this frame. A fall whose respawn completes the
         level moves the live spawn in the same frame (world-mode
         chaining, or a goal-checkpoint respawn completing an L3), so
         checking the post-frame spawn alone misses the fall — the
         penguin respawned at the old spawn, which is no longer
         G.spawn. Check the post-frame position against the pre-frame
         spawn (the respawn point) as well as the live one; the
         (py < -5 || dist > 3) guard still excludes a crab hit at the
         spawn (standing there, py is the spawn top and dist ~ 0). */
      const sx = G.spawn.x, sy = G.spawn.y, sz = G.spawn.z;
      h.runFrames(1, 1 / FPS); frames++;
      const atPreSpawn = Math.hypot(G.pos.x - sx, G.pos.z - sz) < 0.1 && Math.abs(G.pos.y - sy) < 0.15;
      if (G.hearts < hBefore && (nearSpawn() || atPreSpawn) &&
          (py < -5 || Math.hypot(px - sx, pz - sz) > 3)) fellCount++;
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
  /* Brake — steer directly against the current horizontal velocity
   * until the speed drops below 1.0 (max 30 frames). */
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
  /* Dash at the jump's apex (vy ~ 0) — the strongest dash timing. */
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
  function waitEnemyCond(idx, test, maxSec, sx, sz) {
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
    log.push({ leg: 'enemy-cond-wait[' + idx + ']', ok, note: ok ? 'clear' : 'TIMEOUT proceeded anyway', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
    return ok;
  }
  function waitEnemyClear(idx, px, pz, minDist, maxSec, sx, sz, away) {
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
    log.push({ leg: 'enemy-wait[' + idx + ']@(' + px + ',' + pz + ')' + (away ? ' away' : ''), ok, note: ok ? 'clear' : 'TIMEOUT proceeded anyway', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
    return ok;
  }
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
  let lastJumpFrame = -1000;
  // Jump from a stage point to a landing point.
  // mode: single | double | dash | doubleDash.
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
      // WS-W5: also stop on ANY heart loss, not just a detected fall.
      // After a respawn the loop keeps steering the penguin toward the
      // far land point, so it walks off the spawn platform and falls
      // again before the fellCount check fires (the hazard wind test
      // lost 2 hearts in 346 frames this way). A heart loss ends the
      // jump attempt, whatever caused it.
      if (G.hearts < hearts0) return legResult(name, false, 'lost a heart', t0, fish0, hearts0);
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
  // WS-W5: jump with a brake — once the penguin is within brakeR of
  // the land point horizontally, release all keys so it drops straight
  // down instead of sailing past a small high ledge. Needed for the
  // updraft route: the lift carries the penguin high above the ledge,
  // and steering at the land point all the way down would carry it
  // past the ledge's far edge into the void.
  function jumpToBrake(stage, land, mode, name, brakeR, maxSec) {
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
    let landed = false, braked = false;
    for (let i = 0; i < (maxSec || 10) * FPS; i++) {
      const dh = Math.hypot(L.x - G.pos.x, L.z - G.pos.z);
      if (!braked && dh < (brakeR || 1.5)) { releaseAll(); braked = true; }
      else if (!braked) steer(L.x, L.z);
      if (G.grounded && dh < 1.6) { landed = true; break; }
      if (fellCount > f0) return legResult(name, false, 'fell after jump', t0, fish0, hearts0);
      if (G.pos.y < -9) return legResult(name, false, 'fell after jump', t0, fish0, hearts0);
      if (!frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    releaseAll();
    const apex = fmt(maxY - yBefore);
    maxY = G.pos.y;
    const r = legResult(name, landed, landed ? 'landed apex=+' + apex + ' braked=' + braked : 'no landing (braked=' + braked + ')', t0, fish0, hearts0);
    r.apex = apex; r.mode = mode; r.braked = braked;
    return r;
  }
  // Full-speed jump — build speed toward the land point from a run-up
  // point, jump on crossing the edge predicate, then the mode's
  // mid-air move. Used for max-range attempts.
  function sprintJumpTo(runup, edgeFn, land, mode, name, maxSec) {
    const t0 = frames, fish0 = G.fish, hearts0 = G.hearts;
    const f0 = fellCount;
    const w = walkTo(runup.x, runup.z, name + ':runup', maxSec || 25, { noAutoJump: true });
    if (!w.ok) return legResult(name, false, 'runup failed: ' + w.note, t0, fish0, hearts0);
    const L = typeof land === 'function' ? land() : land;
    const yBefore = G.pos.y; maxY = G.pos.y;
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
  function fishTakenAt(fx, fz) {
    for (const f of game.fishes) {
      if (!f.taken && Math.hypot(f.mesh.position.x - fx, f.mesh.position.z - fz) < 0.5) return false;
      if (f.taken && Math.hypot(f.mesh.position.x - fx, f.mesh.position.z - fz) < 0.5) return true;
    }
    return false;
  }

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

  // WS-W6: jump OFF a moving platform the penguin is already riding
  // (no walkTo stage — the platform is moving). The caller waits for
  // the wanted patrol phase first (e.g. the north extreme for the
  // exit jump to #5), then this fires the jump toward the land point
  // and waits for grounding on the target platform.
  function jumpFromMP(land, targetPlat, mode, name, maxSec) {
    const t0 = frames, fish0 = G.fish, hearts0 = G.hearts;
    const f0 = fellCount;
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
      if (G.grounded && G.groundPlat === targetPlat) { landed = true; break; }
      if (fellCount > f0) return legResult(name, false, 'fell after jump', t0, fish0, hearts0);
      if (G.hearts < hearts0) return legResult(name, false, 'lost a heart', t0, fish0, hearts0);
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
    game, G, log, hold, release, releaseAll, frame, state, steer, pressSpace, dashAtApex,
    waitFor, walkTo, jumpTo, jumpToBrake, jumpToMP, jumpFromMP, sprintJumpTo, rideFishZ,
    waitEnemy: waitEnemyClear, waitEnemyClear, waitEnemyCond, waitWisp: waitEnemyClear, waitWispCond: waitEnemyCond,
    settle, brake,
    get frames() { return frames; },
    get maxY() { return maxY; }, resetMaxY() { maxY = G.pos.y; },
    get maxSpeed() { return maxSpeed; },
    get fellCount() { return fellCount; },
  };
}

/* Shared leg runner (WS-PROVER): run a level's leg array with the
 * campaign prover's controls.
 *   legs — array of () => ({ok, leg, note, ...}) closures (the per-world
 *     provers' l1Legs/l2Legs/l3Legs, proof-w123's LEGS, system1's w*l1Legs)
 *   levelId — the level being played (chain-break + fish accounting)
 *   totalFish — the level's fish total (completionist needFish)
 *   opts — { skip: Set<leg index> (secret-detour legs, mandatory run),
 *            needFish: number (fishRequired for the mandatory run),
 *            onLegEnd: (li, result, d) => void (death-section hook) }
 *   breakMode — 'chain': stop when the level chains to the next
 *     (levelId changes, still playing); 'win': stop on state 'won'
 *     (world-mode L3). In adventure mode an L3 chains instead of
 *     winning, so the goal leg is last and the loop ends there either way.
 * Pushes a 'campaign-leg[i]' boundary marker before each leg so a
 * completionist run can identify secret-detour legs by position
 * (start/end near a secret fish) for the mandatory run's skip set.
 * Returns { ok, fish, done, levelId, legs: d.log, final, fail? } —
 * ok is done && fish >= needFish (never a bare fish === total). */
function runLegs(d, legs, levelId, totalFish, opts, breakMode, label) {
  const G = d.G;
  for (let li = 0; li < legs.length; li++) {
    const leg = legs[li];
    d.log.push({ leg: 'campaign-leg[' + li + ']', ok: true, note: 'leg start', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state, levelFish: G.levelFish[G.levelId] || 0 });
    if (opts && opts.skip && opts.skip.has(li)) {
      d.log.push({ leg: 'campaign-skip[' + li + ']', ok: true, note: 'skipped (secret detour)', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
      continue;
    }
    const r = leg();
    if (!r.ok) {
      /* A leg that "fails" only because the level completed by winning
         its world is a PASS, not a failure: in world mode the goal leg
         (e.g. an L3 goal walkTo) returns 'state=won' when the win flips
         G.state mid-leg, but the level IS done and the fish are in.
         Treat it as completed (deaths section, L3 levels, 2026-12-07).
         Any other failure, or a won-state without the level done/fish,
         is still a real failure. */
      const need0 = (opts && opts.needFish !== undefined) ? opts.needFish : totalFish;
      if (/state=won/.test(r.note || '') && G.levelsDone[levelId] && (G.levelFish[levelId] || 0) >= need0) break;
      return { ok: false, fail: label + ' leg failed: ' + (r.leg || '?') + ' — ' + (r.note || ''), legs: d.log, final: d.state() };
    }
    if (opts && opts.onLegEnd) opts.onLegEnd(li, r, d);
    /* 'campaign' (WS-PROVER): break ONLY when the level actually
       completed (levelsDone). The PP-97 position-follow flips
       G.levelId to the next level's band as soon as the penguin
       stands south of the current level's goal island — W1-L1's CP
       island retreat ends at z=-33.58 with levelId already
       world1-level2 while W1-L1 is still incomplete (its last fish
       sits at (2.5,-34)). Breaking on the flip ('chain') abandons
       the level's remaining legs and reports 7/8 fish. 'chain'/'win'
       keep their existing meaning for the per-world provers. */
    if (breakMode === 'campaign') { if (G.levelsDone[levelId]) break; }
    else if (breakMode === 'win' ? G.state === 'won' : (G.levelId !== levelId && G.state === 'playing')) break;
  }
  const fish = G.levelFish[levelId] || 0;
  const done = !!G.levelsDone[levelId];
  const need = (opts && opts.needFish !== undefined) ? opts.needFish : totalFish;
  return { ok: done && fish >= need, fish, done, levelId: G.levelId, legs: d.log, final: d.state() };
}

module.exports = { FPS, fmt, EVIDENCE, makeDriver, runLegs, unlockedSaveFor, setupOn, runeOf };
