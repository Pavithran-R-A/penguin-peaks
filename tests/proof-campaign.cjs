'use strict';
/**
 * WS-PROVER — full-campaign prover (owner brief §9, layers 1-3).
 *
 * Plays the ENTIRE 24-level campaign end-to-end in the vm harness
 * (tests/harness.js: real inline game JS, seeded RNG, controlled 60 Hz
 * fixed-step clock) with genuine simulated keyboard input through the
 * game's own input path (keydown/keyup -> activeCodes -> recomputeKeys
 * -> step()). No teleporting, no injected fish, no winGame() calls, no
 * heart edits anywhere in the campaign runs. State is READ (G, fishes,
 * platforms, runes, enemies, windZones) for steering and evidence only.
 *
 * Documented exceptions (the same ones the per-world provers declare):
 *  (a) the death section places the penguin at a level's spawn with a
 *      direct G.pos write (the proof-w123 setupOn pattern) when the
 *      level under test is not the world's first — world mode teleports
 *      the penguin to exactly this spawn on chain completion, so the
 *      setup is the position legitimate play arrives at; the run then
 *      proves the level from there by keyboard-only play.
 *  (b) the campaign runs themselves use NO placement: startGame()
 *      (adventure) puts the penguin at W1-L1's spawn, and every later
 *      level is entered by walking off the previous level's goal island
 *      (the PP-88 chain rule) — the penguin is never repositioned.
 *
 * Legs are REUSED from the per-world provers (proof-w123 LEGS,
 * proof-system1 w*l1Legs, proof-w4..w8 l1Legs/l2Legs/l3Legs + runL1/2/3),
 * driven by one shared campaign driver (proof-driver.cjs makeDriver
 * plus the dialect adapters below: waitCrabCond/Clear, waitCollapse,
 * mpExitZ/mpExit, rideFish, windState/waitLull/waitGust). The shared
 * runner is proof-driver.cjs runLegs.
 *
 * Sections (node tests/proof-campaign.cjs [section ...]):
 *   boot        — live-game totals vs the level JSONs (24 levels,
 *                 207 fish), manifest == registry == disk
 *   campaign    — mandatory (fishRequired only) + completionist
 *                 (all 207 fish) adventure runs, seeds 12345/7/999
 *   deaths      — forced fall at every checkpoint region, respawn +
 *                 continuation to level completion, per level
 *   interrupt   — pause/resume mid-level, save + reload mid-campaign
 *                 (quit to title, reload, continue via level select),
 *                 replay of a completed level, end-of-campaign save
 *                 persistence
 *   all (default)
 * Output: tests/evidence/proof-campaign.json + console summary.
 * Exit 0 only if every selected section passes.
 *
 * Evidence categories (brief §9) stay STRICTLY distinct: this file is
 * layer (a) deterministic gameplay proof + the layer (c) harness. It
 * proves NOTHING about (b) rendered screenshots, (d) packaged Windows
 * execution, or (e) human acceptance — those are recorded as BLOCKED /
 * OWNER-GATED in docs/release/PROVER_REPORT.md. Layer 3's live driver
 * is tests/proof-live-driver.cjs (separate file, separate attempt log).
 */
const fs = require('fs');
const path = require('path');
const { loadGame } = require('./harness');
const { makeDriver, runLegs, FPS, fmt, EVIDENCE, unlockedSaveFor } = require('./proof-driver.cjs');
const w4 = require('./proof-w4.cjs');
const w5 = require('./proof-w5.cjs');
const w6 = require('./proof-w6.cjs');
const w7 = require('./proof-w7.cjs');
const w8 = require('./proof-w8.cjs');
const w123 = require('./proof-w123.cjs');
const s1 = require('./proof-system1.cjs');

const out = {
  generatedAt: new Date().toISOString(),
  method: 'harness vm, real inline game JS, seeded RNG, fixed 60Hz steps, keyboard events only (death-section spawn setup noted in-file)',
  base: null,
  boot: {},
  campaign: [],
  deaths: {},
  interrupt: {},
};

/* ---------------- campaign data (manifest order) ---------------- */
const MANIFEST = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', 'manifest.json'), 'utf8'));
const ORDER = [];
for (const w of MANIFEST.worlds) {
  for (const f of w.levels) {
    const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', f), 'utf8'));
    ORDER.push({ id: data.id, world: w.id, level: data.level, data });
  }
}
const TOTAL_FISH = ORDER.reduce((n, s) => n + s.data.fish.length, 0);
const TOTAL_REQUIRED = ORDER.reduce((n, s) => n + s.data.fishRequired, 0);
const WORLD_MOD = { 4: w4, 5: w5, 6: w6, 7: w7, 8: w8 };
const specById = {};
for (const s of ORDER) specById[s.id] = s;

/* ---------------- campaign driver: proof-driver + dialect adapters ----------------
 * The per-world provers each speak a slightly different driver dialect
 * (waitCrabCond takes (levelId, localIdx) in w4/w5/system1 but a global
 * enemy index in w6/w7/w8; w4 has mpExitZ/rideFish/collapse helpers;
 * w5 has wind helpers; system1 has mpExit/rideFish). The adapters below
 * are verbatim copies of the originals, re-implemented on the shared
 * driver's public primitives (frame/steer/hold/release/waitFor/log). */
function makeCampaignDriver(h) {
  const base = makeDriver(h);
  const game = h.game;
  const G = game.G;
  const enemyById = (id, i) => game.enemies.filter((e) => e.levelId === id)[i];
  const platById = (id, i) => game.platforms.filter((p) => p.levelId === id)[i];
  let lastJumpFrame = -1000; // adapter-local; mpExit/mpExitZ only
  function legResult(name, ok, note, t0, fish0, hearts0) {
    const r = {
      leg: name, ok, note,
      frames: base.frames - t0, gameTime: fmt(G.time),
      fish: fish0 + '->' + G.fish, hearts: hearts0 + '->' + G.hearts,
      pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], state: G.state,
      crabs: game.enemies.map((e) => [fmt(e.mesh.position.x), fmt(e.mesh.position.z)]),
    };
    base.log.push(r);
    return r;
  }
  /* Two dialects, dispatched on the first argument (verified
   * 2026-12-07 against every call site):
   *  - w4/w5/system1: waitCrabCond(levelId, localIdx, test, maxSec, sx, sz)
   *  - w123: waitCrabCond(globalIdx, test, maxSec, sx, sz) (its
   *    waitCrabFar/waitCrabPhase resolve the global index via crabIdx)
   *  w6/w7/w8 call d.waitEnemyCond/d.waitEnemyClear directly (base
   *  driver, global index) and never touch these two. A missing enemy
   *  logs and returns false (the waits are proceed-anyway style) rather
   *  than throwing inside waitEnemyCond on index -1. */
  function waitCrabCond(a, b, c, d2, e2, f2) {
    if (typeof a === 'number') return base.waitEnemyCond(a, b, c, d2, e2);
    const e = enemyById(a, b);
    if (!e) { base.log.push({ leg: 'waitCrabCond[' + a + '#' + b + ']', ok: false, note: 'no such enemy', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state }); return false; }
    return base.waitEnemyCond(game.enemies.indexOf(e), c, d2, e2, f2);
  }
  function waitCrabClear(a, b, c, d2, e2, f2, g2, h2, i2) {
    if (typeof a === 'number') return base.waitEnemyClear(a, b, c, d2, e2, f2, g2, h2);
    const e = enemyById(a, b);
    if (!e) { base.log.push({ leg: 'waitCrabClear[' + a + '#' + b + ']', ok: false, note: 'no such enemy', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state }); return false; }
    return base.waitEnemyClear(game.enemies.indexOf(e), c, d2, e2, f2, g2, h2, i2);
  }
  function waitCollapse(levelId, localIdx, want, maxSec) {
    const p = platById(levelId, localIdx);
    const ok = base.waitFor(() => p.collapse && p.collapse.state === want, (maxSec || 10) * FPS);
    base.log.push({ leg: 'collapse-wait[' + levelId + '#' + localIdx + ']=' + want, ok, note: 'state=' + (p.collapse && p.collapse.state), pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
    return ok;
  }
  function collapseState(levelId, localIdx) {
    const p = platById(levelId, localIdx);
    return p.collapse ? p.collapse.state : 'solid';
  }
  function fishTakenAt(fx, fz) {
    for (const f of game.fishes) {
      if (f.taken && Math.hypot(f.mesh.position.x - fx, f.mesh.position.z - fz) < 0.5) return true;
    }
    return false;
  }
  // Ride an x-axis moving platform until the fish on it is collected
  // (proof-w4 rideFish, verbatim logic).
  function rideFish(name, fx, fz) {
    const t0 = base.frames, fish0 = G.fish, hearts0 = G.hearts;
    const f0 = base.fellCount;
    if (fishTakenAt(fx, fz)) return legResult(name, true, 'already collected on landing', t0, fish0, hearts0);
    for (let i = 0; i < 5 * FPS; i++) {
      if (Math.abs(G.pos.z - fz) < 0.2) break;
      base.steer(G.pos.x, fz);
      if (base.fellCount > f0) return legResult(name, false, 'fell while centring', t0, fish0, hearts0);
      if (!base.frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    base.releaseAll();
    for (let i = 0; i < 10 * FPS; i++) {
      if (G.fish > fish0) return legResult(name, true, 'collected while riding', t0, fish0, hearts0);
      if (base.fellCount > f0) return legResult(name, false, 'fell while riding', t0, fish0, hearts0);
      if (!base.frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    return legResult(name, false, 'not collected in 10 s (fish still ' + G.fish + ')', t0, fish0, hearts0);
  }
  // Moving-platform exit, z-axis variant (proof-w4 mpExitZ, verbatim).
  function mpExitZ(mpFn, exitZRange, landFn, name) {
    const t0 = base.frames, fish0 = G.fish, hearts0 = G.hearts;
    const mp = mpFn();
    const f0 = base.fellCount;
    let fired = false;
    let L = null;
    let yBefore = G.pos.y;
    for (let i = 0; i < 40 * FPS; i++) {
      const edgeZ = mp.z - mp.d / 2 + 0.3;
      if (G.groundPlat === mp && G.pos.z <= edgeZ + 0.3 &&
          mp.z >= exitZRange[0] && mp.z <= exitZRange[1]) {
        L = landFn(mp);
        base.steer(L.x, L.z); base.frame(4);
        yBefore = G.pos.y; base.resetMaxY();
        base.pressSpace(24); lastJumpFrame = base.frames; fired = true; break;
      }
      if (base.fellCount > f0) return legResult(name, false, 'fell while riding', t0, fish0, hearts0);
      base.steer(G.pos.x, edgeZ);
      if (!base.frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    if (!fired) return legResult(name, false, 'exit window never came (mp.z=' + fmt(mp.z) + ')', t0, fish0, hearts0);
    let landed = false;
    for (let i = 0; i < 10 * FPS; i++) {
      base.steer(L.x, L.z);
      if (G.grounded && Math.hypot(L.x - G.pos.x, L.z - G.pos.z) < 1.6) { landed = true; break; }
      if (base.fellCount > f0) return legResult(name, false, 'fell after exit jump', t0, fish0, hearts0);
      if (!base.frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    base.releaseAll();
    const apex = fmt(base.maxY - yBefore);
    base.resetMaxY();
    const r = legResult(name, landed, landed ? 'landed apex=+' + apex : 'no landing', t0, fish0, hearts0);
    r.mode = 'single'; r.apex = apex;
    return r;
  }
  // Moving-platform exit, x-axis variant (proof-system1 mpExit, verbatim).
  function mpExit(mpFn, exitXRange, landFn, name) {
    const t0 = base.frames, fish0 = G.fish, hearts0 = G.hearts;
    const mp = mpFn();
    const edgeZ = mp.baseZ - 2.2;
    const f0 = base.fellCount;
    let fired = false;
    let L = null;
    let yBefore = G.pos.y;
    for (let i = 0; i < 40 * FPS; i++) {
      if (G.groundPlat === mp && G.pos.z <= edgeZ + 0.3 &&
          mp.x >= exitXRange[0] && mp.x <= exitXRange[1]) {
        L = landFn(mp);
        base.steer(L.x, L.z); base.frame(4);
        yBefore = G.pos.y; base.resetMaxY();
        base.pressSpace(24); lastJumpFrame = base.frames; fired = true; break;
      }
      if (base.fellCount > f0) return legResult(name, false, 'fell while riding', t0, fish0, hearts0);
      base.steer(G.pos.x, edgeZ);
      if (!base.frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    if (!fired) return legResult(name, false, 'exit window never came (mp.x=' + fmt(mp.x) + ')', t0, fish0, hearts0);
    let landed = false;
    for (let i = 0; i < 10 * FPS; i++) {
      base.steer(L.x, L.z);
      if (G.grounded && Math.hypot(L.x - G.pos.x, L.z - G.pos.z) < 1.6) { landed = true; break; }
      if (base.fellCount > f0) return legResult(name, false, 'fell after exit jump', t0, fish0, hearts0);
      if (!base.frame(1)) return legResult(name, false, 'state=' + G.state, t0, fish0, hearts0);
    }
    base.releaseAll();
    const apex = fmt(base.maxY - yBefore);
    base.resetMaxY();
    const r = legResult(name, landed, landed ? 'landed apex=+' + apex : 'no landing', t0, fish0, hearts0);
    r.mode = 'single'; r.apex = apex;
    return r;
  }
  /* ---- wind helpers (proof-w5, verbatim) ---- */
  function windState(idx) {
    return game.windStateAt(game.windZones[idx], G.gameClock);
  }
  function waitLull(idx, needSec, sx, sz, maxSec) {
    const ok = base.waitFor(() => {
      const st = windState(idx);
      return !st.active && st.timeToGust > needSec &&
        Math.hypot(G.pos.x - sx, G.pos.z - sz) < 0.5;
    }, (maxSec || 30) * FPS, sx, sz);
    base.log.push({ leg: 'wind-lull-wait[' + idx + '] need>=' + needSec + 's', ok, note: ok ? 'lull, ' + fmt(windState(idx).timeToGust) + 's to gust' : 'TIMEOUT (state=' + JSON.stringify(windState(idx)) + ')', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
    return ok;
  }
  function waitGust(idx, sx, sz, maxSec) {
    const ok = base.waitFor(() => windState(idx).active, (maxSec || 30) * FPS, sx, sz);
    base.log.push({ leg: 'wind-gust-wait[' + idx + ']', ok, note: ok ? 'gust active' : 'TIMEOUT', pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)], fish: G.fish, hearts: G.hearts, state: G.state });
    return ok;
  }
  return Object.assign(base, {
    waitCrabCond, waitCrabClear, waitCrab: waitCrabClear,
    waitCollapse, collapseState, mpExitZ, mpExit, rideFish, fishTakenAt,
    windState, waitLull, waitGust,
  });
}

/* ---------------- one level in the running campaign ---------------- */
function playLevel(d, game, spec, opts) {
  const G = d.G;
  const id = spec.id;
  const w = spec.world;
  const total = spec.data.fish.length;
  const need = (opts && opts.mode === 'mandatory') ? spec.data.fishRequired : total;
  const skip = (opts && opts.skipSets && opts.skipSets[id]) || null;
  /* Settle on entry: the adventure chain carries the penguin's
   * position/velocity across the level boundary (no respawn to the
   * new level's spawn), so a level can be entered airborne. Run a few
   * frames FIRST so G.grounded is recomputed for the new level (it is
   * stale-true from the previous level's goal landing — W4-L1 entry
   * reported 'grounded' at y=9.7 while airborne), then wait until
   * grounded (max 3 s) before the first leg runs. */
  d.releaseAll();
  for (let i = 0; i < 10; i++) { if (!d.frame(1)) break; }
  let settled = G.grounded;
  for (let i = 0; i < 3 * FPS && !settled; i++) {
    if (!d.frame(1)) break;
    settled = G.grounded;
  }
  d.log.push({ leg: 'campaign-settle[' + id + ']', ok: settled, note: settled ? 'grounded' : 'not grounded in 3 s',
    fish: G.fish, hearts: G.hearts, state: G.state, pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)] });
  /* Drop to the entry platform: the penguin can enter grounded on the
   * PREVIOUS level's high platform — W4-L1 entry stands on W3-L3's
   * goal island (top 9.7) while its spawn platform is at 5.2, and the
   * spawn fish sits 4.5 below it (missed if the legs run from up
   * there, 7/8, 2026-12-07). If grounded well above this level's
   * spawn, walk south until it drops onto the entry platform. */
  if (G.grounded && G.pos.y > spec.data.spawn.y + 1.0) {
    const t0 = d.frames;
    const dropY0 = G.pos.y; // top of the high platform we stand on
    let dropped = false;
    // While grounded, walk south off the high platform. Once airborne,
    // do NOT steer north immediately: the penguin is still within the
    // grounding margin (0.28) of the island top, so steering back
    // re-grounds it on the island and it oscillates at the edge for 5 s
    // (probe 2026-12-07: stuck at y=9.69, z=-428.79). Fall straight
    // (keys released) until 0.4 below the island top — outside the
    // margin — then BRAKE toward the spawn (north): walking off at full
    // speed (7.2 u/s) carries the penguin ~4.2 units south during the
    // 4.5-unit fall, past W4-L1 platform 0's south edge (-432.5) into
    // the void (probe: fell at z=-432.85, missed by 0.35). Braking north
    // in the air cuts the drift to ~3.0 units, landing on platform 0
    // (~-431.5). Steering south while airborne (the old code) kept
    // accelerating it off the platform.
    for (let i = 0; i < 5 * FPS; i++) {
      if (G.grounded) d.steer(spec.data.spawn.x, G.pos.z - 5);
      else if (G.pos.y < dropY0 - 0.4) d.steer(spec.data.spawn.x, spec.data.spawn.z);
      else d.releaseAll();
      if (!d.frame(1)) break;
      if (G.grounded && G.pos.y <= spec.data.spawn.y + 1.0) { dropped = true; break; }
    }
    d.releaseAll();
    d.log.push({ leg: 'campaign-drop[' + id + ']', ok: dropped, note: dropped ? 'dropped to entry platform' : 'did not drop in 5 s',
      frames: d.frames - t0, fish: G.fish, hearts: G.hearts, state: G.state, pos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)] });
  }
  // 'campaign' break: stop only when the level actually completed.
  // The PP-97 position-follow flips G.levelId into the next level's
  // band before the current level completes (W1-L1's goal island),
  // so 'chain' would abandon the level's last legs mid-run.
  const o = { skip, needFish: need, onLegEnd: opts && opts.onLegEnd, breakMode: 'campaign' };
  if (w <= 3) {
    if (spec.level === 1) {
      const legs = (w === 1 ? s1.w1l1Legs : w === 2 ? s1.w2l1Legs : s1.w3l1Legs)(d);
      return runLegs(d, legs, id, total, o, 'campaign', 'L1');
    }
    const legs = w123.LEGS[id](d, game, G, spec.data);
    return runLegs(d, legs, id, total, o, 'campaign', 'L' + spec.level);
  }
  return WORLD_MOD[w]['runL' + spec.level](d, o);
}

/* ---------------- skip-set computation (mandatory run) ----------------
 * From a completionist run's driver log: the 'campaign-leg[i]' markers
 * give each leg's start position; a leg's end position is the next
 * marker's start position (or the level's final position). A leg is a
 * secret detour iff its start OR end is within 2.5 of a secret fish of
 * that level (jump-to ends on the ledge, collect + return start on it).
 * Returns { levelId: Set<leg index> } plus the skipped leg names for
 * the evidence (every skipped leg must be a secret/return leg — the
 * caller flags any other name). */
/* Skip-set computation (mandatory run) — REFINED 2026-12-07.
 * The old rule (skip any leg whose start OR end is within 2.5 of a
 * secret fish) over-skipped main-route legs that merely pass near a
 * secret fish (W5-L2 #7->#8, W5-L3 #7->#8/#8->#9, W8-L3 photo-spot /
 * west-cloud out-jumps were flagged; the W5 continuations are genuine
 * route legs, not detours). The refined rule works per secret fish:
 *  - OUT + COLLECT: legs whose END is within 2.5 of the secret fish
 *    (the jump onto the secret ledge, which usually collects the fish
 *    on landing, and the walkTo that collects it if the jump did not).
 *  - RETURN: the leg after them, iff it goes BACK (its name mentions
 *    'return', or its end is within 2.5 of the out leg's start).
 * A secret is a PROPER DETOUR iff such a return exists: skip out +
 * collect + return. Otherwise it is a ROUTE SECRET — the secret fish
 * sits on a platform the main route must cross (W5-L2 fish 6 on #7,
 * W5-L3 fish 7 on #8: the route continues forward from the secret
 * platform, so the out-jump is required and the fish is collected
 * incidentally). Route secrets are NOT skipped; the mandatory run's
 * expected count for that level is fishRequired + routeSecrets (see
 * runCampaign's expectedFish). Returns { skipSets, skippedNames,
 * routeSecrets } (routeSecrets: levelId -> [fishIndex, ...]). */
function computeSkipSets(run) {
  const skipSets = {};
  const skippedNames = {};
  const routeSecrets = {};
  for (const lv of run.levels) {
    const spec = specById[lv.id];
    const secrets = (spec.data.secrets || []).map((s) => spec.data.fish[s.fishIndex]);
    if (!secrets.length) { skipSets[lv.id] = new Set(); skippedNames[lv.id] = []; routeSecrets[lv.id] = []; continue; }
    const markers = [];
    lv.log.forEach((e, k) => {
      const m = /^campaign-leg\[(\d+)\]$/.exec(e.leg || '');
      if (m) markers.push({ idx: +m[1], pos: e.pos, k });
    });
    const set = new Set();
    const names = [];
    const route = [];
    // The FINAL leg is always the goal walk (every level's leg list
    // ends with it) and must never be skipped: the goal leg STARTS at
    // the secret fish's position (the penguin returns from the secret
    // ledge to the goal), so a proximity rule alone would wrongly mark
    // it a secret detour — and skipping it leaves the level
    // uncompleted (W1-L2 mandatory run, 2026-12-07: fish 8/8 but
    // done=false). Same guard for any leg whose name mentions the goal.
    const lastIdx = markers.length ? markers[markers.length - 1].idx : -1;
    const legInfo = (mi) => {
      const from = markers[mi].k + 1;
      const to = (mi + 1 < markers.length) ? markers[mi + 1].k : lv.log.length;
      const legNames = [];
      for (let k = from; k < to; k++) {
        if (lv.log[k].leg && !/^campaign-/.test(lv.log[k].leg)) legNames.push(lv.log[k].leg);
      }
      return {
        idx: markers[mi].idx, names: legNames,
        start: markers[mi].pos,
        end: (mi + 1 < markers.length) ? markers[mi + 1].pos : lv.finalPos,
      };
    };
    const addSkip = (info) => {
      if (info.idx === lastIdx) return;
      if (info.names.some((n) => /goal/i.test(n))) return;
      set.add(info.idx);
      for (const n of info.names) names.push(info.idx + ':' + n);
    };
    for (const s of secrets) {
      // Out + collect: legs whose END is within 2.5 of this secret fish.
      const nearEnd = [];
      for (let mi = 0; mi < markers.length; mi++) {
        const info = legInfo(mi);
        if (Math.hypot(info.end[0] - s.x, info.end[2] - s.z) < 2.5) nearEnd.push({ mi, info });
      }
      if (!nearEnd.length) continue;
      // The leg after the last near-end leg: return (goes back), the
      // goal leg (the secret sits by the goal island and the penguin
      // goes from the secret ledge straight to the goal — W1/W2/W3),
      // or a continuation (goes forward to a new platform).
      const lastNear = nearEnd[nearEnd.length - 1];
      const afterMi = lastNear.mi + 1;
      let isReturn = false;
      if (afterMi < markers.length) {
        const after = legInfo(afterMi);
        const outStart = nearEnd[0].info.start;
        isReturn = after.names.some((n) => /return/i.test(n)) ||
          Math.hypot(after.end[0] - outStart[0], after.end[2] - outStart[2]) < 2.5 ||
          after.idx === lastIdx || after.names.some((n) => /goal/i.test(n));
      }
      if (isReturn) {
        for (const { info } of nearEnd) addSkip(info);
        addSkip(legInfo(afterMi));
      } else {
        route.push(spec.data.fish.indexOf(s));
      }
    }
    skipSets[lv.id] = set;
    skippedNames[lv.id] = names;
    routeSecrets[lv.id] = route;
  }
  return { skipSets, skippedNames, routeSecrets };
}

/* ---------------- one full adventure run ---------------- */
function runCampaign(seed, mode, opts) {
  opts = opts || {};
  const h = loadGame({ seed, save: null }); // fresh profile, no save
  const d = makeCampaignDriver(h);
  const game = h.game;
  const G = d.G;
  const run = { seed, mode, levels: [], result: null };
  try {
    game.startGame(); // adventure: W1-L1 spawn, 3 hearts, fresh run
    d.frame(30);
    for (const spec of ORDER) {
      const log0 = d.log.length;
      const hearts0 = G.hearts;
      const fell0 = d.fellCount;
      const frames0 = d.frames;
      const time0 = G.time;
      // Interrupt hooks (interrupt run only): pause/resume at the
      // start of W4-L1, save+reload after W4-L3.
      if (opts.interrupt && spec.id === 'world4-level1') {
        run.pause = pauseResumeTest(h, d);
      }
      const res = playLevel(d, game, spec, {
        mode, skipSets: opts.skipSets, onLegEnd: opts.onLegEnd,
      });
      d.releaseAll();
      const rec = game.save.levels[spec.id];
      // Expected fish for this run: completionist = every fish;
      // mandatory = fishRequired + route secrets (secret fish on a
      // platform the main route must cross, collected incidentally —
      // see computeSkipSets; the out-jump is required to continue).
      const routeN = (opts.routeSecrets && opts.routeSecrets[spec.id]) ? opts.routeSecrets[spec.id].length : 0;
      const expectedFish = (mode === 'mandatory') ? spec.data.fishRequired + routeN : spec.data.fish.length;
      const levelFish = G.levelFish[spec.id] || 0;
      const lv = {
        id: spec.id, world: spec.world, level: spec.level,
        ok: !!res.ok, fail: res.fail || (!res.ok ? ('fish ' + levelFish + ', expected ' + expectedFish) : null),
        completed: !!G.levelsDone[spec.id],
        fish: levelFish,
        fishRequired: spec.data.fishRequired,
        fishTotal: spec.data.fish.length,
        expectedFish,
        routeSecrets: routeN,
        exactRequired: levelFish === expectedFish,
        time: rec ? +rec.bestTime.toFixed(2) : null,
        medal: rec ? rec.medal : null,
        // levelTime is the honest level duration (G.time across this
        // level's legs). The save record's time can be far shorter in
        // adventure mode: the PP-97 position-follow resets the medal
        // timer (levelStartTime) when the penguin crosses into the next
        // level's band near the goal (W1-L2: record 2.38 s vs measured
        // 16.53 s, 2026-12-07). The medal is the game's own award on
        // its own timer and is reported as-is; levelTime is what the
        // level actually took to play.
        hearts: hearts0 + '->' + G.hearts,
        falls: d.fellCount - fell0,
        frames: d.frames - frames0,
        levelTime: +(G.time - time0).toFixed(2),
        par: spec.data.par || null,
        finalPos: [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)],
        state: G.state, levelIdAfter: G.levelId,
        log: d.log.slice(log0),
      };
      run.levels.push(lv);
      if (opts.interrupt && spec.id === 'world4-level3') {
        run.saveReload = saveReloadTest(h, d);
      }
      if (!res.ok && !G.levelsDone[spec.id]) {
        run.result = { ok: false, fail: 'level failed: ' + spec.id + ' — ' + (lv.fail || 'unknown'), atLevel: spec.id, fish: G.fish, hearts: G.hearts, time: fmt(G.time), final: d.state() };
        return run;
      }
      if (G.state === 'over') {
        run.result = { ok: false, fail: 'game over at ' + spec.id, atLevel: spec.id, fish: G.fish, hearts: G.hearts, time: fmt(G.time), final: d.state() };
        return run;
      }
      // A level that completed early with fewer fish than the run
      // needs is recorded failed but the campaign continues — the
      // chain already advanced to the next entry pad.
      if (!res.ok) run.levelFailedEarly = run.levelFailedEarly || [];
      if (!res.ok) run.levelFailedEarly.push(spec.id);
    }
    const save = game.save;
    const allDone = ORDER.every((s) => G.levelsDone[s.id]);
    const won = G.state === 'won' && allDone;
    // Mandatory expected total = fishRequired sum + route secrets
    // (secret fish on a platform the main route must cross, collected
    // incidentally — see computeSkipSets; the per-level expectedFish
    // already includes them, so the campaign total must too, or a
    // correct mandatory run reports 183/180 and fails the verdict).
    const routeTotal = (mode === 'mandatory' && opts.routeSecrets)
      ? Object.values(opts.routeSecrets).reduce((n, a) => n + a.length, 0) : 0;
    const expectedFish = mode === 'all' ? TOTAL_FISH : TOTAL_REQUIRED + routeTotal;
    run.result = {
      ok: !!won && !run.levelFailedEarly && G.fish === expectedFish,
      won, allDone, levelsDone: Object.keys(G.levelsDone).length,
      fish: G.fish, expectedFish,
      hearts: G.hearts, time: fmt(G.time), frames: d.frames,
      state: G.state, levelId: G.levelId,
      levelFailedEarly: run.levelFailedEarly || null,
      save: JSON.parse(JSON.stringify(save)),
      achievements: Object.keys(save.ach || {}),
    };
    return run;
  } catch (e) {
    d.releaseAll();
    run.result = { ok: false, fail: 'EXCEPTION: ' + (e && e.stack || e), final: d.state() };
    return run;
  }
}

/* ---------------- interrupt: pause / resume ---------------- */
function pauseResumeTest(h, d) {
  const G = d.G;
  const res = { at: 'world4-level1 start', hearts: G.hearts, fish: G.fish };
  try {
    d.releaseAll();
    const t0 = G.time;
    h.keyDown('KeyP');
    d.frame(5);
    res.paused = G.state === 'paused';
    d.frame(60);
    res.timeFrozen = G.time === t0;
    res.timeWhilePaused = fmt(G.time - t0);
    h.keyDown('KeyP');
    d.frame(5);
    res.resumed = G.state === 'playing';
    d.frame(30);
    res.timeAdvancesAfterResume = G.time > t0;
    res.pass = !!(res.paused && res.timeFrozen && res.resumed && res.timeAdvancesAfterResume);
    return res;
  } catch (e) {
    res.pass = false;
    res.fail = 'EXCEPTION: ' + (e && e.stack || e);
    return res;
  }
}

/* ---------------- interrupt: save + reload mid-campaign ----------------
 * Quit to title (the fresh game boots at the title screen with the
 * save loaded from localStorage), reload the accumulated save, verify
 * its records, then continue via level select (startGameAtWorld(5) —
 * the game's designed mid-campaign continuation) and play W5-L1. */
function saveReloadTest(h, d) {
  const res = { at: 'after world4-level3', pass: false };
  try {
    const saveStr = h.ls.getItem('penguinPeaksSaveV1');
    res.saveStringBytes = saveStr ? saveStr.length : 0;
    if (!saveStr) { res.fail = 'no save string in localStorage'; return res; }
    const h2 = loadGame({ seed: 12345, save: saveStr });
    const s2 = h2.game.save;
    const done12 = ORDER.slice(0, 12).every((sp) => s2.levels[sp.id] && s2.levels[sp.id].completed === true);
    const fish12 = ORDER.slice(0, 12).reduce((n, sp) => n + ((s2.levels[sp.id] && s2.levels[sp.id].bestFish) || 0), 0);
    res.reloadChecks = {
      twelveLevelsRecorded: done12,
      fishFirst12: fish12,
      unlockedWorld: s2.unlockedWorld,
      lifetimeFish: s2.lifetimeFish,
      wins: s2.wins,
      titleState: h2.game.G.state,
    };
    // Continue from the save: level select into World 5, play L1.
    const d2 = makeCampaignDriver(h2);
    h2.game.startGameAtWorld(5);
    d2.frame(30);
    const r1 = w5.runL1(d2, {});
    res.continuation = {
      world5Level1: !!r1.ok, fish: r1.fish, fail: r1.fail || null,
      state: d2.G.state, levelId: d2.G.levelId,
    };
    res.pass = !!(done12 && s2.unlockedWorld >= 5 && res.continuation.world5Level1);
    return res;
  } catch (e) {
    res.pass = false;
    res.fail = 'EXCEPTION: ' + (e && e.stack || e);
    return res;
  }
}

/* ---------------- interrupt: end-of-campaign save persistence ---------------- */
function savePersistenceCheck(saveStr) {
  const res = { pass: false };
  try {
    const h = loadGame({ seed: 7, save: saveStr });
    const s = h.game.save;
    const recs = {};
    for (const spec of ORDER) {
      const r = s.levels[spec.id];
      recs[spec.id] = !!r && r.completed === true && r.bestFish === spec.data.fish.length &&
        r.bestTime > 0 && ['bronze', 'silver', 'gold'].indexOf(r.medal) >= 0;
    }
    res.checks = {
      all24Records: Object.values(recs).every(Boolean),
      perLevel: recs,
      lifetimeFish: s.lifetimeFish,
      wins: s.wins,
      bestTime: s.bestTime,
      unlockedWorld: s.unlockedWorld,
      achievements: Object.keys(s.ach || {}),
    };
    res.pass = !!(res.checks.all24Records && s.lifetimeFish === TOTAL_FISH &&
      s.wins >= 1 && s.unlockedWorld === 8);
    return res;
  } catch (e) {
    res.fail = 'EXCEPTION: ' + (e && e.stack || e);
    return res;
  }
}

/* ---------------- interrupt: replay of a completed level ---------------- */
function replayTest(saveStr) {
  const res = { pass: false };
  try {
    const h = loadGame({ seed: 7, save: saveStr });
    const before = JSON.parse(JSON.stringify(h.game.save.levels['world1-level1'] || null));
    const d = makeCampaignDriver(h);
    h.game.startGameAtWorld(1);
    d.frame(30);
    const legs = s1.w1l1Legs(d);
    const r = runLegs(d, legs, 'world1-level1', 8, {}, 'campaign', 'L1');
    const after = h.game.save.levels['world1-level1'];
    /* lifetimeFish is CUMULATIVE (it grows by every fish collected,
       including replays — probe 2026-12-07: 207 -> 215 after replaying
       W1-L1's 8 fish), so "kept" means it does not SHRINK and the win
       is not lost, not that it stays exactly 207. The old === check
       wrongly failed a correct replay. Wins must stay >= 1. */
    res.replay = {
      ok: !!r.ok, fish: r.fish, fail: r.fail || null,
      recordBefore: before, recordAfter: after,
      campaignTotalsKept: h.game.save.lifetimeFish >= TOTAL_FISH && h.game.save.wins >= 1,
      lifetimeFishAfterReplay: h.game.save.lifetimeFish,
    };
    res.pass = !!(r.ok && after && after.completed === true && res.replay.campaignTotalsKept);
    return res;
  } catch (e) {
    res.fail = 'EXCEPTION: ' + (e && e.stack || e);
    return res;
  }
}

/* ---------------- deaths: forced fall at every checkpoint region ----------------
 * One fresh game per level, chained from the world's L1 (abilities and
 * entry exactly as world-mode play provides them). After each leg the
 * hook looks at the level's checkpoints: the penguin's respawn point is
 * always the MOST RECENTLY activated checkpoint (G.spawn), so the hook
 * tests the checkpoint the spawn currently sits on. A checkpoint that
 * activates in the same leg as a later one is superseded by design —
 * the game only keeps one spawn — and is reported as untested with
 * that reason, never silently counted as tested. */
/* PP-124 (WS-FIX4, 2026-12-07) — test-oracle weakness, NOT a game
 * defect. The old forceFall passed a checkpoint fall on the OBSERVABLE
 * outcome alone (exactly -1 heart + fish kept + penguin at the live
 * spawn), with the return walk between direction attempts UNMONITORED:
 * 8 of 40 checkpoint falls never actually fell (fell:false) yet
 * passed — including BOTH W8-L3 checkpoints, where all four directions
 * returned "no fall" and the -1 heart was spent during a return walk
 * (a crab hit on the way back, or a fall the harness never saw — the
 * evidence cannot tell which). The pass rule could therefore be
 * satisfied by a heart spent elsewhere plus a walk back to the spawn.
 * The oracle is fixed three ways, and the pass now REQUIRES an
 * observed fall:
 *  1. POSITION FIRST: the penguin is walked onto the checkpoint's own
 *     platform before any direction is tried. The old code attempted
 *     falls from wherever the leg ended — on a staircase level (W8-L3)
 *     every direction from there lands on a neighbouring platform.
 *     The positioning target is the spawn itself, unless the spawn
 *     sits inside the level goal's radius with fishRequired met (a
 *     goal checkpoint) — standing there completes the level — in which
 *     case it is the platform point farthest from the goal that is
 *     still outside the goal radius.
 *  2. MONITORED RETURNS: every return walk records fellCount/hearts
 *     before and after. A fall during a return walk IS an observed
 *     fall+respawn at this checkpoint (recorded as dir
 *     'return-walk'); a heart spent WITHOUT a fall is a hit, never
 *     the fall under test — it is restored and cannot satisfy the
 *     pass. A return walk that would complete the level (goal
 *     checkpoint, fish met) is skipped, so all four directions still
 *     get tried from wherever the penguin stands.
 *  3. FELL REQUIRED: res.pass now requires res.fell — a fall the
 *     driver actually observed (fellCount increase with respawn at
 *     this checkpoint, or the documented W4-L3 edge case below). A
 *     checkpoint with no observed fall is recorded UNTESTED
 *     (res.untested, pass:false), never passed. The deaths headline
 *     is the honest proven count, not 40/40 by construction.
 * The fall is judged against the ENTRY spawn (the checkpoint's pos),
 * not the live spawn: a fall that completes the level can move the
 * live spawn to the next level in the same frame (world-mode
 * chaining), and the penguin respawned at THIS checkpoint, not the
 * new one. fellAtSpawn records the respawn point at observation time.
 * The direction loop also stops if the live spawn moves away from the
 * entry spawn mid-test (a later checkpoint activated, or the level
 * chained) — a later fall would respawn elsewhere and must not be
 * attributed to this checkpoint. */
function forceFall(d, cp) {
  const G = d.G;
  const heartsBefore = G.hearts;
  // Read fish for the CHECKPOINT'S level, not G.levelId: the level can
  // complete (and G.levelId advance to the next level) during the fall
  // — e.g. falling at the goal checkpoint with fishRequired met — and
  // then G.levelFish[G.levelId] is the NEXT level's 0, wrongly failing
  // the "fish kept" check (deaths 2026-12-07: W5-L1/W8-L1 fish 7->0).
  const lvl = cp.levelId || G.levelId;
  const fishBefore = G.levelFish[lvl] || 0;
  const f0 = d.fellCount;
  const res = { checkpoint: cp.x + ',' + cp.z, fell: false, dir: null, fellAtSpawn: null, untested: false, untestedReason: null, attempts: [] };
  // The respawn point is the game's LIVE spawn (G.spawn), not the
  // checkpoint's pos frozen at entry: the level can complete during
  // the fall test — a return walk to the checkpoint pos crosses the
  // goal radius with fishRequired met (the goal sits 2 u from the
  // goal checkpoint's pos, inside the 3.2 trigger) — and completion
  // moves G.spawn to the NEXT level's spawn (PP-97 chaining). A fall
  // after that respawns at the new spawn: correct game behavior,
  // and the driver's fell detection (nearSpawn) reads the same live
  // spawn. Judging the respawn against a stale pos would fail every
  // goal-checkpoint fall whose first direction did not fall at once
  // (deaths 2026-12-07: W5-L1/W8-L1/W8-L2 CP2 respawned at the next
  // level's spawn, 2 u from the checkpoint pos, and the old
  // pos-based check failed them). The entry spawn is recorded for
  // the evidence, and a spawn move is flagged, never hidden.
  const spawnAtEntry = { x: cp.pos ? cp.pos.x : cp.x, y: cp.pos ? cp.pos.y : cp.top, z: cp.pos ? cp.pos.z : cp.z };
  const atSpawn = () => Math.hypot(G.pos.x - G.spawn.x, G.pos.z - G.spawn.z) < 0.1 && Math.abs(G.pos.y - G.spawn.y) < 0.15;
  // PP-124: the checkpoint's own respawn point. A fall is attributed
  // to THIS checkpoint only when the penguin respawns here — the live
  // spawn may have moved on (see the header comment).
  const nearEntrySpawn = () => Math.hypot(G.pos.x - spawnAtEntry.x, G.pos.z - spawnAtEntry.z) < 0.1 && Math.abs(G.pos.y - spawnAtEntry.y) < 0.15;
  const spawnIsEntry = () => Math.hypot(G.spawn.x - spawnAtEntry.x, G.spawn.z - spawnAtEntry.z) < 0.1 && Math.abs(G.spawn.y - spawnAtEntry.y) < 0.15;
  const game = d.game;
  const lvObj = game.levelById ? game.levelById(lvl) : null;
  const goal = lvObj && lvObj.goal ? lvObj.goal : null;
  const fishReq = lvObj ? (lvObj.fishRequired || 0) : 0;
  const spawnGoalDist = goal ? Math.hypot(spawnAtEntry.x - goal.x, spawnAtEntry.z - goal.z) : 99;
  // PP-124 (1): position the penguin on the checkpoint's own platform
  // before attempting a fall direction. From the leg-end position the
  // penguin can be a platform away, where every direction lands
  // somewhere (W8-L3: all four "no fall"). The target is the spawn
  // unless standing there completes the level (goal checkpoint, spawn
  // inside the goal radius, fishRequired met) — then it is the
  // platform point farthest from the goal that stays outside the goal
  // radius, so the level cannot complete under the penguin while it
  // walks to the edge.
  if (G.state === 'playing' && !atSpawn()) {
    const fishMetAtEntry = (G.levelFish[lvl] || 0) >= fishReq;
    let target = null;
    if (!fishMetAtEntry || spawnGoalDist > 4.0) {
      target = { x: spawnAtEntry.x, z: spawnAtEntry.z, why: 'checkpoint spawn' };
    } else if (goal) {
      let plat = null;
      try { plat = game.platformAt(spawnAtEntry.x, spawnAtEntry.z, spawnAtEntry.y); } catch (e) { plat = null; }
      if (plat) {
        const cands = [
          { x: plat.x - plat.w / 2 + 0.6, z: plat.z },
          { x: plat.x + plat.w / 2 - 0.6, z: plat.z },
          { x: plat.x, z: plat.z - plat.d / 2 + 0.6 },
          { x: plat.x, z: plat.z + plat.d / 2 + 0.6 },
        ];
        let best = null, bestD = 4.0;
        for (const c of cands) {
          const dd = Math.hypot(c.x - goal.x, c.z - goal.z);
          if (dd > bestD) { bestD = dd; best = c; }
        }
        if (best) target = { x: best.x, z: best.z, why: 'platform edge outside the goal radius (spawn is inside it)' };
      }
    }
    if (target) {
      const pFell = d.fellCount;
      const pw = d.walkTo(target.x, target.z, 'death: position at checkpoint', 10);
      const fellOnWalk = d.fellCount > pFell;
      res.attempts.push({ dir: 'position', outcome: fellOnWalk ? 'fell during the positioning walk, respawned at checkpoint' : (pw.ok ? 'positioned at checkpoint (' + target.why + ')' : 'positioning: ' + (pw.note || 'timeout')) });
      if (fellOnWalk) {
        // A real fall+respawn at this checkpoint, observed (fellCount),
        // even though it happened on the way to the edge rather than
        // in a cardinal direction. Labelled as such in the evidence.
        res.fell = true; res.dir = 'positioning-walk';
        res.fellAtSpawn = [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)];
      }
    }
  }
  // A forced fall must cost EXACTLY one heart. The old loop could spend
  // two: a fall during the "return to checkpoint" walk (after a
  // direction that did not itself fall) went unnoticed, and the next
  // direction then spent the last heart — game over, level fish reset
  // to 0 (deaths 2026-12-07: W5-L1 second checkpoint hearts 2->0).
  // Check hearts after EVERY step and stop the moment one is spent.
  // WS-FIX3: a hearts drop is NOT by itself a fall. Walking south off
  // W8-L2's goal checkpoint lands the penguin on the platform below
  // (#9, 0.4 lower, 2 u gap) instead of the void — and crab 42, which
  // patrols #9, then hits it. The old loop counted that hit as the
  // fall (fell=true, dir=south), left the penguin stranded on #9 with
  // a heart spent, and the next leg died (state=over). A direction
  // attempt counts as the fall ONLY when the penguin ends up AT the
  // respawn point (a real void fall + respawn, or the W4-L3 edge case
  // where the driver's fell detection misses it but the penguin is
  // observably at the spawn). A crab hit anywhere else is not the fall:
  // the heart is restored (recorded), the penguin walks back to the
  // checkpoint, and the next direction is tried — the fall under test
  // still costs exactly one heart from heartsBefore, and the restore is
  // a test-precondition adjustment of the same kind the hook already
  // makes (hearts to 3 when <2).
  // PP-124: the W4-L3 edge case (a fall the driver's fellCount misses,
  // penguin observably at the spawn with one heart spent) is tightened
  // with a speed discriminator. A crab hit knocks the penguin
  // (hurtPlayer sets |vel| to 8 and vy to 5.5); a respawn zeroes the
  // velocity (respawn() sets vel/vy to 0). So a heart spent with the
  // penguin at the spawn AND (near-)stationary is a missed fall, while
  // a heart spent with knock velocity is a hit at the spawn, not a
  // fall. Without this, a crab patrolling onto the checkpoint platform
  // could be counted as the fall.
  const dirs = [['KeyS', 'south'], ['KeyD', 'east'], ['KeyA', 'west'], ['KeyW', 'north']];
  for (const [code, name] of dirs) {
    if (G.state !== 'playing') break;
    // PP-124: stop once the live spawn is no longer this checkpoint
    // (a later checkpoint activated, or the level chained) — a fall
    // from here on would respawn elsewhere and must not be attributed
    // to this checkpoint.
    if (!spawnIsEntry()) {
      res.attempts.push({ dir: name, outcome: 'stopped: live spawn moved away from this checkpoint (level chained or a later checkpoint activated)' });
      break;
    }
    // A fall already observed (positioning walk): the checkpoint is
    // proven; no direction attempt is needed.
    if (res.fell) break;
    if (G.hearts < heartsBefore) {
      G.hearts = heartsBefore;
      res.attempts.push({ dir: name, outcome: 'hearts restored to ' + heartsBefore + ' before attempt (spent by an earlier attempt, not a fall)' });
    }
    const fAttempt = d.fellCount;
    d.hold(code);
    let fell = false, hit = false;
    for (let i = 0; i < 3 * FPS; i++) {
      if (d.fellCount > fAttempt) { fell = true; break; }
      if (G.hearts < heartsBefore) { hit = true; break; }
      if (!d.frame(1)) break;
    }
    d.releaseAll();
    // PP-124: re-check AFTER the loop. A fall and the win can land in
    // the same frame (fall -> respawn at a goal checkpoint -> level
    // completes -> frame() returns false), and the loop then breaks
    // before the next iteration's check would see the fellCount/hearts
    // change. Without this re-check the fall is never observed and the
    // checkpoint is wrongly untested (W4-L3/W5-L3/W7-L3 2026-12-07:
    // the south/east attempt ended at the spawn, hearts 3->2, state
    // won — a genuine fall+respawn recorded as fell:false).
    if (d.fellCount > fAttempt) fell = true;
    else if (G.hearts < heartsBefore) hit = true;
    // Record the attempt outcome BEFORE any state break: a fall (or
    // hit) can flip the state in the same frame — the goal
    // checkpoint's spawn sits inside the goal radius, so a respawn
    // there completes the level at once (W6-L3 CP2 2026-12-07: the
    // penguin fell south off the goal island, respawned at the
    // checkpoint, and the win fired in the same frame) — and the
    // early break below would otherwise leave the evidence with an
    // empty attempts list for a genuine fall. The restore and the
    // return walk still only run while the state is playing.
    // PP-124: judged against the ENTRY spawn, not the live spawn — a
    // fall that completes the level moves the live spawn in the same
    // frame (world-mode chaining), but the penguin respawned HERE.
    const speedNow = Math.hypot(G.vel.x, G.vel.z);
    if ((fell || hit) && nearEntrySpawn() && (fell || speedNow < 1.0)) {
      // A real fall + respawn at the checkpoint (fellCount caught it,
      // or the W4-L3 edge case: hearts spent with the penguin
      // observably at the spawn and stationary — a respawn, not a
      // knock). This is the fall under test.
      res.attempts.push({ dir: name, outcome: fell ? 'fell, respawned at checkpoint' : 'hearts spent, penguin at checkpoint spawn and stationary (fall, driver fell flag missed it)' });
      res.fell = true;
      res.dir = name;
      res.fellAtSpawn = [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)];
      break;
    }
    if (fell) res.attempts.push({ dir: name, outcome: 'fell but NOT at checkpoint spawn — not the respawn under test' });
    else if (hit) res.attempts.push({ dir: name, outcome: (nearEntrySpawn() ? 'enemy hit at checkpoint spawn (knock velocity ' + fmt(speedNow) + ' — not a fall)' : 'enemy hit, no fall (penguin not at checkpoint spawn)') });
    else res.attempts.push({ dir: name, outcome: 'no fall (walked onto another platform or timed out)' });
    if (G.state !== 'playing') break;
    // No fall in this direction: restore any heart an enemy spent
    // (it is not the fall under test), then walk back to the current
    // spawn before trying the next edge — the LIVE spawn (G.spawn),
    // which is the checkpoint's pos unless the level completed
    // mid-test (see above), in which case it is the next level's
    // spawn on the same island.
    if (G.hearts < heartsBefore) {
      G.hearts = heartsBefore;
      res.attempts.push({ dir: name, outcome: 'hearts restored to ' + heartsBefore + ' after non-fall attempt' });
    }
    // PP-124: the return walk is MONITORED, not a free heart. A fall
    // during the walk (fellCount up, respawn at this checkpoint) is
    // an observed fall and ends the test as proven; a heart spent
    // without a fall is a hit (restored below by the next iteration's
    // top-restore, recorded here) and can never satisfy the pass.
    // A return walk that would complete the level (goal checkpoint,
    // fishRequired met, live spawn inside the goal radius) is skipped
    // — walking back would end the test before the remaining
    // directions are tried — and the next direction is attempted from
    // wherever the penguin stands (a fall from there still respawns
    // at this checkpoint).
    const lvDoneNow = !!G.levelsDone[lvl];
    const fishMetNow = (G.levelFish[lvl] || 0) >= fishReq;
    const walkWouldComplete = !lvDoneNow && fishMetNow && goal &&
      Math.hypot(G.spawn.x - goal.x, G.spawn.z - goal.z) <= 3.4;
    if (G.state === 'playing' && !atSpawn()) {
      if (walkWouldComplete) {
        res.attempts.push({ dir: name, outcome: 'return walk skipped (would complete the level at the goal checkpoint) — next direction from here' });
      } else {
        const rwFell = d.fellCount, rwHearts = G.hearts;
        const rw = d.walkTo(G.spawn.x, G.spawn.z, 'death: return to checkpoint', 10);
        if (d.fellCount > rwFell) {
          res.attempts.push({ dir: name, outcome: 'fell during the return walk, respawned at checkpoint' });
          res.fell = true;
          res.dir = 'return-walk';
          res.fellAtSpawn = [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)];
          break;
        }
        if (G.hearts < rwHearts) {
          res.attempts.push({ dir: name, outcome: 'heart spent during the return walk WITHOUT a fall (enemy hit, not the fall under test) — restored before the next attempt' });
          G.hearts = heartsBefore;
        }
        void rw;
      }
    }
    if (G.state !== 'playing') break;
  }
  res.heartsBefore = heartsBefore;
  res.heartsAfter = G.hearts;
  res.fishBefore = fishBefore;
  res.fishAfter = G.levelFish[lvl] || 0;
  res.respawnPos = [fmt(G.pos.x), fmt(G.pos.y), fmt(G.pos.z)];
  res.spawnAtEntry = [fmt(spawnAtEntry.x), fmt(spawnAtEntry.y), fmt(spawnAtEntry.z)];
  res.expectedSpawn = [fmt(G.spawn.x), fmt(G.spawn.y), fmt(G.spawn.z)];
  res.spawnMovedDuringTest = res.expectedSpawn.join(',') !== res.spawnAtEntry.join(',');
  res.levelCompletedDuringTest = !!G.levelsDone[lvl];
  // PP-124: pass REQUIRES an observed fall. Exactly one heart spent
  // by that fall, fish not lost, respawned at the checkpoint's spawn
  // (the spawn live when the fall was observed — the live spawn may
  // have moved on since, if the fall completed the level). A crab hit
  // alone cannot teleport the penguin to the respawn point, so hearts
  // -1 + respawn-at-spawn IS the fall+respawn proof — but only when
  // the fall itself was observed (res.fell), never from the bare
  // outcome. The old rule passed W8-L3 CP1/CP2 on a heart spent
  // during an unmonitored return walk with fell:false; that hole is
  // closed. A checkpoint with no observed fall is UNTESTED, not
  // passed — the deaths headline counts proven falls only.
  const atRespawnPoint = res.fellAtSpawn
    ? (Math.hypot(G.pos.x - res.fellAtSpawn[0], G.pos.z - res.fellAtSpawn[2]) < 0.1 && Math.abs(G.pos.y - res.fellAtSpawn[1]) < 0.15)
    : (Math.hypot(G.pos.x - G.spawn.x, G.pos.z - G.spawn.z) < 0.1 && Math.abs(G.pos.y - G.spawn.y) < 0.15);
  res.pass = !!(res.fell && G.hearts === heartsBefore - 1 &&
    // Fish must not be LOST by the fall (respawn keeps them). Collecting
    // an extra fish while walking to the edge is fine (fishAfter can
    // exceed fishBefore — W1-L2 2026-12-07: 4->5 during the fall walk,
    // wrongly failed the === check). A reset to 0 (game over) fails.
    res.fishAfter >= fishBefore && atRespawnPoint);
  if (!res.fell) {
    res.untested = true;
    res.untestedReason = 'no fall observed: all attempted directions returned no fall and no fall occurred on a monitored return walk (a heart spent without a fall is an enemy hit, not the fall under test)';
  }
  return res;
}
function makeDeathHook(d, game, levelId, res) {
  const tested = new Set();
  return (li, r, dd) => {
    const G = d.G;
    if (G.state !== 'playing') return;
    // The checkpoint under test is the one the spawn sits on. The
    // respawn point is the checkpoint's pos (the CENTRE of the platform
    // the flag stands on, app/index.html makeCheckpoint), NOT the
    // flag's own (x,z) — W1-L1's flag is (3.8,-29) but its pos/spawn
    // is (0,1.2,-32), so matching on c.x/c.z never fires (deaths
    // 2026-12-07: falls=0 for every level). Match on c.pos.
    const cp = game.checkpoints.find((c) => c.levelId === levelId && c.active &&
      c.pos && Math.hypot(c.pos.x - G.spawn.x, c.pos.z - G.spawn.z) < 0.1);
    if (!cp) return;
    const key = cp.x + ',' + cp.z;
    if (tested.has(key)) return;
    tested.add(key);
    /* Test precondition: a fall costs exactly one heart, so a checkpoint
       can only be tested at hearts>=2. Hearts persist across the chain
       and the level's own legs can spend them (crabs), so without help
       a level's second checkpoint is often deferred (W4-L1 2026-12-07:
       1/2 tested). When hearts<2, restore them to 3 before the fall —
       the respawn mechanic under test (fall -> -1 heart -> respawn at
       the checkpoint -> fish kept) is identical at any starting hearts
       >=2, and this isolates it from hearts spent earlier. Recorded
       in the fall as heartsReset. */
    let heartsReset = false;
    if (G.hearts < 2) { G.hearts = 3; heartsReset = true; }
    const f = forceFall(d, cp);
    f.checkpoint = key;
    f.legIndex = li;
    f.heartsReset = heartsReset;
    /* WS-FIX3: after a fall passes, top hearts back up to 3 for the
       continuation legs. The fall itself still cost exactly one
       heart (recorded in the fall before this restore), and the
       deaths section tests respawn + continuation, not the heart
       economy — the campaign and per-world provers test that with
       no restores. Without the top-up, a level whose secret is
       legitimately uncollectible after the fall (W6-L2 seg-d after
       the CP2 fall: rune-3 unreachable across dark seg-c) dies on
       the shared legs' blind secret attempt with its last heart,
       before the post-fall goal-walk fallback can run — a harness
       artifact, not a respawn failure (a real player skips the dark
       secret and walks to the goal). Same category as the existing
       restores (hearts to 3 at target entry and before a fall when
       <2), and recorded in the fall evidence. */
    if (f.pass && G.hearts < 3) { G.hearts = 3; f.heartsRestoredAfterFall = true; }
    res.falls.push(f);
  };
}

function deathTestLevel(spec, seed) {
  const world = spec.world;
  const h = loadGame({ seed, save: unlockedSaveFor(world) });
  const d = makeCampaignDriver(h);
  const game = h.game;
  const G = d.G;
  const res = { id: spec.id, falls: [], deferred: [], result: null };
  try {
    game.startGameAtWorld(world);
    d.frame(30);
    const chain = ORDER.filter((s) => s.world === world && s.level <= spec.level);
    for (const s of chain) {
      const isTarget = s.id === spec.id;
      const hook = isTarget ? makeDeathHook(d, game, spec.id, res) : null;
      if (isTarget) {
        /* Test precondition: enter the target level with full hearts
           (3). Hearts persist across the world chain in world mode, so
           without this a level whose chain lost hearts to crabs could
           only test one of its two checkpoints (the hook defers at
           hearts<2) — deaths 2026-12-07: W4 levels tested 1/2. This
           isolates the checkpoint/respawn mechanic (the thing under
           test) from the heart economy of the earlier chain levels;
           the fall itself still costs exactly one heart, and the level
           must still complete with all fish. It is a test setup, not
           a gameplay bypass: the penguin still plays the level by
           keyboard only from its entry pad. */
        G.hearts = 3;
        res.heartsResetAtTarget = true;
      }
      const r = playLevel(d, game, s, { mode: 'all', onLegEnd: hook });
      d.releaseAll();
      if (!r.ok) {
        /* WS-FIX3: post-fall completion fallback. A secret may be
           legitimately uncollectible in this run after a checkpoint
           fall: its lit segment's rune sits behind the checkpoint
           across dark segments (W6-L2 seg-d after the CP2 fall: rune-3
           is on #6, unreachable across dark seg-c; W6-L3 seg-d, W7-L3
           seg-b the same), so the shared secret-detour leg falls
           through the dark segment. The level itself is still
           completable with fishRequired — a real player in that spot
           abandons the secret and walks to the goal. If the level
           already holds fishRequired and a fall was tested here, try
           the genuine goal walk before declaring the route failed;
           the level still has to complete (levelsDone) with
           fishRequired, and the fallback is recorded in the evidence.
           It never rescues a level short on required fish, and never
           runs when no fall was tested. Only in deathTestLevel — the
           campaign's playLevel is untouched. */
        if (isTarget && res.falls.length > 0 && !G.levelsDone[spec.id] &&
            (G.levelFish[spec.id] || 0) >= spec.data.fishRequired) {
          const gw = d.walkTo(spec.data.goal.x, spec.data.goal.z, 'deaths: finish at goal after fall', 25);
          res.fallback = { failedLeg: r.fail || null, goalWalk: { ok: gw.ok, note: gw.note || null }, completed: !!G.levelsDone[spec.id], fish: G.levelFish[spec.id] || 0 };
          d.releaseAll();
        }
        /* For the TARGET level, a runLegs ok=false with the level done
           and fish>=fishRequired is not a route failure — it means the
           level completed but short on secrets (a fall at the goal
           checkpoint can complete the level before a secret-detour leg
           runs; W4-L3/W5-L1 2026-12-07). The result computation below
           judges completion on levelsDone+fishRequired, and the
           campaign (not deaths) proves all-collectibles. A non-target
           chain level failing, or the target not completing, is a real
           route failure. */
        const targetDone = isTarget && G.levelsDone[spec.id] && (G.levelFish[spec.id] || 0) >= spec.data.fishRequired;
        if (!targetDone) {
          res.result = { ok: false, fail: 'route to ' + spec.id + ' failed at ' + s.id + ': ' + (r.fail || ''), final: d.state() };
          return res;
        }
      }
      if (s.id === spec.id) break;
      if (G.state !== 'playing') {
        res.result = { ok: false, fail: 'state=' + G.state + ' after ' + s.id, final: d.state() };
        return res;
      }
    }
    const cps = game.checkpoints.filter((c) => c.levelId === spec.id);
    const testedKeys = new Set(res.falls.map((f) => f.checkpoint));
    res.checkpointsTotal = cps.length;
    res.checkpointsTested = res.falls.filter((f) => f.pass).length;
    res.checkpointsUntested = cps.filter((c) => !testedKeys.has(c.x + ',' + c.z))
      .map((c) => ({ checkpoint: c.x + ',' + c.z, active: !!c.active,
        reason: 'never the active spawn when a hook ran (superseded by a later checkpoint in the same leg, or never activated)' }));
    res.result = {
      /* The level must COMPLETE with at least fishRequired after the
         falls (respawn + continuation). It need not hold ALL fish: a
         fall at the goal checkpoint can complete the level before a
         secret-detour leg runs (W4-L3/W5-L1 2026-12-07: 8/9 and 7/8
         after the goal-checkpoint fall, level won), and all-collectibles
         is the campaign's job (207/207 proven there), not the deaths
         test's. Requiring === total would fail a level whose respawn
         and continuation both worked. */
      ok: !!G.levelsDone[spec.id] && (G.levelFish[spec.id] || 0) >= spec.data.fishRequired &&
        res.falls.every((f) => f.pass) && res.deferred.length === 0 &&
        res.checkpointsUntested.length === 0,
      completed: !!G.levelsDone[spec.id],
      fish: G.levelFish[spec.id] || 0,
      hearts: G.hearts, state: G.state,
    };
    return res;
  } catch (e) {
    d.releaseAll();
    res.result = { ok: false, fail: 'EXCEPTION: ' + (e && e.stack || e), final: d.state() };
    return res;
  }
}

function runDeaths(seed) {
  console.log('\n== deaths: forced fall at every checkpoint region ==');
  const res = { seed, levels: [], pass: true };
  for (const spec of ORDER) {
    const r = deathTestLevel(spec, seed);
    res.levels.push(r);
    const ok = r.result && r.result.ok;
    const untested = (r.falls || []).filter((f) => f.untested).length;
    console.log('  ' + spec.id + ': ' + (ok ? 'PASS' : 'FAIL') +
      ' checkpoints ' + r.checkpointsTested + '/' + r.checkpointsTotal +
      ' falls=' + r.falls.length + ' deferred=' + r.deferred.length +
      (untested ? ' UNTESTED=' + untested : '') +
      (r.result && !r.result.ok ? ' (' + (r.result.fail || 'level not completed with all fish / fall check failed') + ')' : ''));
    if (!ok) res.pass = false;
  }
  // PP-124: the honest headline — respawn is PROVEN only at checkpoints
  // where a fall was actually observed (fell:true). A checkpoint with no
  // observed fall is UNTESTED, never passed; the counts come from the
  // fall entries, not from the pass flag alone.
  res.fallsTotal = res.levels.reduce((n, l) => n + (l.falls || []).length, 0);
  res.fallsProven = res.levels.reduce((n, l) => n + (l.falls || []).filter((f) => f.fell && f.pass).length, 0);
  res.fallsUntested = res.levels.reduce((n, l) => n + (l.falls || []).filter((f) => f.untested).length, 0);
  out.deaths = res;
  console.log('deaths: ' + (res.pass ? 'PASS' : 'FAIL') +
    ' (respawn proven at ' + res.fallsProven + '/' + res.fallsTotal + ' checkpoint falls' +
    (res.fallsUntested ? ', ' + res.fallsUntested + ' UNTESTED' : '') + ')');
  return res.pass;
}

/* ---------------- boot: live totals vs the level JSONs ---------------- */
function runBoot() {
  console.log('\n== boot: 24 levels / 207 fish ==');
  const h = loadGame({ seed: 12345, save: null });
  const game = h.game;
  game.startGameAtWorld(1);
  const files = fs.readdirSync(path.join(__dirname, '..', 'src', 'levels'))
    .filter((f) => f.endsWith('.json') && f !== 'manifest.json');
  const want = { levels: files.length, platforms: 0, fish: 0, checkpoints: 0, enemies: 0 };
  for (const f of files) {
    const dd = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'levels', f), 'utf8'));
    want.platforms += dd.platforms.length;
    want.fish += dd.fish.length;
    want.checkpoints += dd.checkpoints.length;
    want.enemies += dd.enemies.length;
  }
  const manifestIds = [];
  for (const w of MANIFEST.worlds) for (const f of w.levels) manifestIds.push(f.replace(/\.json$/, ''));
  // The game's registry is levelById(id) + worldLevels(w): every
  // manifest id must resolve, with the same fish count as the disk
  // JSON, and every world's registry list must equal its manifest list.
  let registryOk = true;
  const registryMismatches = [];
  for (const spec of ORDER) {
    const reg = game.levelById(spec.id);
    if (!reg || reg.fish.length !== spec.data.fish.length ||
        reg.fishRequired !== spec.data.fishRequired ||
        reg.world !== spec.world || reg.level !== spec.level) {
      registryOk = false;
      registryMismatches.push(spec.id);
    }
  }
  for (const w of MANIFEST.worlds) {
    const regIds = game.worldLevels(w.id).map((l) => l.id);
    const manIds = w.levels.map((f) => f.replace(/\.json$/, ''));
    if (JSON.stringify(regIds) !== JSON.stringify(manIds)) { registryOk = false; registryMismatches.push('world' + w.id + '-list'); }
  }
  const got = {
    levels: want.levels,
    platforms: game.platforms.length,
    fish: game.fishes.length,
    checkpoints: game.checkpoints.length,
    enemies: game.enemies.length,
    totalFish: game.totalFish(),
    manifestEqualsRegistry: registryOk,
    registryMismatches,
    manifestEqualsDisk: JSON.stringify(manifestIds.slice().sort()) === JSON.stringify(files.map((f) => f.replace(/\.json$/, '')).sort()),
  };
  const pass = got.platforms === want.platforms && got.fish === want.fish &&
    got.checkpoints === want.checkpoints && got.enemies === want.enemies &&
    got.totalFish === want.fish && want.levels === 24 && want.fish === 207 &&
    got.manifestEqualsRegistry && got.manifestEqualsDisk;
  out.boot = { want, got, pass };
  console.log('  want ' + JSON.stringify(want) + ' got ' + JSON.stringify(got) + ' -> ' + (pass ? 'PASS' : 'FAIL'));
  return pass;
}

/* ---------------- campaign section ---------------- */
function runCampaignSection() {
  console.log('\n== campaign: mandatory + completionist, 3 seeds ==');
  // PROOF_CAMPAIGN_SEEDS=12345 runs one seed only (debugging; the
  // committed evidence always uses the full default set).
  const seeds = process.env.PROOF_CAMPAIGN_SEEDS
    ? process.env.PROOF_CAMPAIGN_SEEDS.split(',').map((s) => +s)
    : [12345, 7, 999];
  let pass = true;
  const skipBySeed = {};
  const routeBySeed = {};
  // Completionist first (it produces the skip sets for the mandatory run).
  for (const seed of seeds) {
    const run = runCampaign(seed, 'all');
    out.campaign.push(run);
    const r = run.result;
    console.log('  completionist seed ' + seed + ': ' + (r.ok ? 'WON' : 'FAILED') +
      ' fish=' + r.fish + '/' + r.expectedFish + ' hearts=' + r.hearts +
      ' time=' + r.time + 's frames=' + r.frames +
      (r.levelFailedEarly ? ' early-fail=' + r.levelFailedEarly.join(',') : '') +
      (r.fail ? ' (' + r.fail + ')' : ''));
    for (const lv of run.levels) {
      console.log('    ' + lv.id + ': ' + (lv.ok ? 'ok' : 'FAIL') + ' fish=' + lv.fish + '/' + lv.fishTotal +
        ' time=' + lv.time + 's (measured ' + lv.levelTime + 's) medal=' + lv.medal + ' hearts=' + lv.hearts + ' falls=' + lv.falls +
        (lv.fail ? ' (' + lv.fail + ')' : ''));
    }
    if (!r.ok) pass = false;
    const { skipSets, skippedNames, routeSecrets } = computeSkipSets(run);
    skipBySeed[seed] = skipSets;
    routeBySeed[seed] = routeSecrets;
    // Sets do not JSON-serialise; store leg indexes as arrays.
    run.skipSets = Object.fromEntries(Object.entries(skipSets).map(([k, v]) => [k, [...v]]));
    run.skippedNames = skippedNames;
    run.routeSecrets = routeSecrets;
    // Sanity: no skipped leg may mention the goal (the goal leg must
    // never be skipped — it completes the level). Out-jump names need
    // not mention 'secret' (e.g. W8-L3 'photo-spot'), so there is no
    // name-content check here; the refined rule only skips by position
    // (end near a secret fish, or a named return from one).
    for (const [id, names] of Object.entries(skippedNames)) {
      for (const n of names) {
        if (/goal/i.test(n)) {
          console.log('    WARNING ' + id + ': skipped leg name mentions goal: ' + n);
        }
      }
    }
    for (const [id, rs] of Object.entries(routeSecrets)) {
      if (rs.length) console.log('    NOTE ' + id + ': route secret(s) fishIndex ' + rs.join(',') + ' collected incidentally in mandatory (expected fishRequired+' + rs.length + ')');
    }
  }
  // Mandatory (fishRequired only), same seeds, skip sets from above.
  for (const seed of seeds) {
    const run = runCampaign(seed, 'mandatory', { skipSets: skipBySeed[seed], routeSecrets: routeBySeed[seed] });
    out.campaign.push(run);
    const r = run.result;
    const exact = run.levels.every((lv) => lv.exactRequired);
    console.log('  mandatory seed ' + seed + ': ' + (r.ok && exact ? 'WON' : 'FAILED') +
      ' fish=' + r.fish + '/' + r.expectedFish + ' hearts=' + r.hearts +
      ' time=' + r.time + 's exactRequired=' + exact +
      (r.levelFailedEarly ? ' early-fail=' + r.levelFailedEarly.join(',') : '') +
      (r.fail ? ' (' + r.fail + ')' : ''));
    for (const lv of run.levels) {
      console.log('    ' + lv.id + ': ' + (lv.ok ? 'ok' : 'FAIL') + ' fish=' + lv.fish + '/' + lv.expectedFish +
        (lv.routeSecrets ? ' (routeSecrets+' + lv.routeSecrets + ')' : '') +
        ' (exact=' + lv.exactRequired + ') time=' + lv.time + 's (measured ' + lv.levelTime + 's) medal=' + lv.medal +
        ' hearts=' + lv.hearts + ' falls=' + lv.falls + (lv.fail ? ' (' + lv.fail + ')' : ''));
    }
    if (!r.ok || !exact) pass = false;
  }
  out.campaignPass = pass;
  return pass;
}

/* ---------------- interrupt section ---------------- */
function runInterruptSection() {
  console.log('\n== interrupt: pause/resume + save/reload + replay + persistence ==');
  // One completionist campaign run carries the pause test (W4-L1) and
  // the mid-campaign save+reload test (after W4-L3).
  const run = runCampaign(12345, 'all', { interrupt: true });
  out.campaign.push(run);
  const r = run.result;
  console.log('  interrupt campaign seed 12345: ' + (r.ok ? 'WON' : 'FAILED') +
    ' fish=' + r.fish + '/' + r.expectedFish + ' hearts=' + r.hearts + ' time=' + r.time + 's' +
    (r.fail ? ' (' + r.fail + ')' : ''));
  console.log('  pause/resume: ' + JSON.stringify(run.pause));
  console.log('  save+reload mid-campaign: ' + JSON.stringify(run.saveReload));
  let pass = !!r.ok;
  // End-of-campaign save persistence + replay, from the win save.
  const winSave = JSON.stringify(r.save);
  const persist = savePersistenceCheck(winSave);
  out.interrupt.persistence = persist;
  console.log('  save persistence after win: ' + (persist.pass ? 'PASS' : 'FAIL') +
    ' lifetimeFish=' + (persist.checks && persist.checks.lifetimeFish) +
    ' wins=' + (persist.checks && persist.checks.wins) +
    ' unlockedWorld=' + (persist.checks && persist.checks.unlockedWorld) +
    ' achievements=' + (persist.checks && persist.checks.achievements.join(',')));
  if (!persist.pass) pass = false;
  const replay = replayTest(winSave);
  out.interrupt.replay = replay;
  console.log('  replay of completed W1-L1: ' + (replay.pass ? 'PASS' : 'FAIL') + ' ' + JSON.stringify(replay.replay));
  if (!replay.pass) pass = false;
  if (!run.pause || !run.pause.pass) { console.log('  pause/resume: FAIL'); pass = false; }
  if (!run.saveReload || !run.saveReload.pass) { console.log('  save+reload: FAIL'); pass = false; }
  out.interrupt.pass = pass;
  out.interrupt.campaignRun = { seed: 12345, mode: 'all', ok: !!r.ok };
  console.log('interrupt: ' + (pass ? 'PASS' : 'FAIL'));
  return pass;
}

/* ---------------- main ---------------- */
/* F-03 (WS-FIX4): out.base names the code actually run. The old literal
 * ('88c57a3') could never name the HEAD it ran on, so the base /
 * generatedAt mismatch was a labelling gap by construction. Read the
 * worktree's HEAD at run time; fall back to an explicit 'unknown',
 * never to a stale literal. */
function gitHead() {
  try {
    const { execFileSync } = require('child_process');
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: path.join(__dirname, '..'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch (e) { return 'unknown (not a git checkout)'; }
}
function main() {
  const args = process.argv.slice(2);
  const sections = args.length ? args : ['all'];
  const want = (s) => sections.includes('all') || sections.includes(s);
  out.base = gitHead();
  let pass = true;
  if (want('boot')) pass = runBoot() && pass;
  if (want('campaign')) pass = runCampaignSection() && pass;
  if (want('deaths')) pass = runDeaths(12345) && pass;
  if (want('interrupt')) pass = runInterruptSection() && pass;
  fs.writeFileSync(path.join(EVIDENCE, 'proof-campaign.json'), JSON.stringify(out, null, 2));
  console.log('\nproof-campaign: ' + (pass ? 'ALL CHECKS PASSED' : 'FAILURES PRESENT') +
    ' (evidence tests/evidence/proof-campaign.json)');
  process.exit(pass ? 0 : 1);
}
if (require.main === module) main();
module.exports = { makeCampaignDriver, playLevel, computeSkipSets, ORDER, TOTAL_FISH, TOTAL_REQUIRED };
