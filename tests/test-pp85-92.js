'use strict';
/* PP-85..PP-92 — owner briefs 2026-12-06 (WS-D85).
 *
 * PP-85: controller navigation hardcodes Worlds 1-4 (navList in
 *   app/index.html) — Worlds 5-6 (and any future world) cannot be
 *   reached by a gamepad-only player from the title screen.
 * PP-86: controller disconnection (pollGamepad !pad branch) clears
 *   movement + slide but NOT jump/dash held state or queued jump/dash.
 * PP-87: releasing one jump source cuts the jump even while another
 *   jump source is still held (releaseJumpCut ignores aggregate state).
 * PP-88: platform collision, moving-platform simulation and rune
 *   activation have no world-isolation rule — a foreign world's
 *   platform can be the ground, its moving platforms keep moving, and
 *   its runes can light during another world's play.
 * PP-89: legacy migration marks a level completed when at least one
 *   fish was collected (migrate() in src/saveStore.js).
 * PP-90: restart does not reset wind-zone _wasActive, so the first
 *   gust after a restart never fires its onset sfx/toast.
 * PP-91: no return-to-title / world-selection navigation from the
 *   pause screen or the results (win/game-over) screen.
 * PP-92: introduction text hardcodes "twelve levels across six
 *   worlds" / "99 fish ... six worlds" instead of deriving them.
 *
 * Usage: node tests/test-pp85-92.js (wired into run-all.js as pp8592).
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');
const { SaveStore, SAVE_KEY } = require('../src/saveStore');

const FPS = 60;
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
function unlockedSave() {
  return JSON.stringify({
    bestZone: [8, 8, 8], lifetimeFish: 24, wins: 1, bestTime: 100, ach: {},
    unlockedWorld: 6, schemaVersion: 3, worldBest: {}, levels: {},
    cosmetics: { owned: ['scarf-red'], equipped: { scarf: 'scarf-red', hat: null, trail: null } },
    bestRuns: {},
  });
}
function memStorage(seed) {
  const store = {};
  if (seed) for (const k of Object.keys(seed)) store[k] = seed[k];
  return {
    getItem(k) { return k in store ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; },
  };
}
function makePad() {
  return {
    connected: true, id: 'Test Pad',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  };
}
function press(pad, i) { pad.buttons[i].pressed = true; }
function release(pad, i) { pad.buttons[i].pressed = false; }
/* One D-pad press: press, run frames (edge fires), release, settle. */
function dpad(h, pad, i) {
  press(pad, i);
  h.runFrames(3, 1 / FPS);
  release(pad, i);
  h.runFrames(3, 1 / FPS);
}

console.log('PP-85..PP-92 — controller nav, input release, world isolation, migration, wind restart, title nav, intro text');

/* ---------------- PP-85 ---------------- */

check('PP-85: D-pad navigation reaches the World 5 and World 6 level-select buttons', () => {
  const h = loadGame({ save: unlockedSave() });
  const pad = makePad();
  h.setGamepad(pad);
  assert.equal(h.game.G.state, 'start', 'setup: not on the start screen');
  // From no focus: down cycles startBtn, lvlBtn1..lvlBtn6, ... — 7
  // downs land on lvlBtn6 (startBtn=1, lvlBtn1=2, ..., lvlBtn6=7).
  for (let i = 0; i < 7; i++) dpad(h, pad, 13);
  assert.ok(h.elsById.lvlBtn6.classList.contains('pad-focus'),
    'World 6 button never received controller focus');
  assert.ok(!h.elsById.lvlBtn5.classList.contains('pad-focus'),
    'focus is on the wrong button after 7 downs');
});

check('PP-85: the start-screen nav list is generated from the campaign manifest', () => {
  const h = loadGame({ save: unlockedSave() });
  assert.equal(typeof h.game.navList, 'function', 'navList is not exposed for inspection');
  const list = h.game.navList();
  const worlds = h.game.campaign.worlds.length;
  for (let w = 1; w <= worlds; w++) {
    assert.ok(list.indexOf('lvlBtn' + w) >= 0, 'nav list omits lvlBtn' + w);
  }
  assert.ok(list.indexOf('startBtn') === 0, 'startBtn is not first in the nav list');
});

/* ---------------- PP-86 ---------------- */

check('PP-86: pad disconnect (poll path, no event) clears jump/dash held state and pending actions', () => {
  const h = loadGame({ save: unlockedSave() });
  const pad = makePad();
  h.setGamepad(pad);
  h.game.startGame();
  h.keyDown('KeyP'); // pause: step() will not consume a queued jump while paused
  h.runFrames(3, 1 / FPS);
  assert.equal(h.game.G.state, 'paused', 'setup: P did not pause');
  h.keyDown('KeyC'); // open the collection panel: A no longer resumes while it is open
  h.runFrames(3, 1 / FPS);
  assert.ok(!h.elsById.collectionScreen.classList.contains('hidden'), 'setup: collection panel did not open');
  press(pad, 0); // A held: gamepad jump + queued jump
  press(pad, 2); // X held: gamepad dash + queued dash
  h.runFrames(3, 1 / FPS);
  const input = h.game._input.input;
  assert.equal(input.gamepad.jump, true, 'setup: pad jump not held');
  assert.equal(input.gamepad.dash, true, 'setup: pad dash not held');
  assert.equal(input.hasQueuedJump(), true, 'setup: jump not queued while paused');
  assert.equal(input.hasQueuedDash(), true, 'setup: dash not queued while paused');
  h.keyDown('KeyW'); // a held keyboard key must survive a pad disconnect
  h.runFrames(2, 1 / FPS);
  h.setGamepad(null); // the pad is gone; NO gamepaddisconnected event is dispatched
  h.runFrames(3, 1 / FPS);
  assert.equal(input.gamepad.jump, false, 'pad jump stayed held after disconnect');
  assert.equal(input.gamepad.dash, false, 'pad dash stayed held after disconnect');
  assert.equal(input.hasQueuedJump(), false, 'pad-queued jump survived the disconnect');
  assert.equal(input.hasQueuedDash(), false, 'pad-queued dash survived the disconnect');
  assert.equal(input.jumpHeld, false, 'jumpHeld stayed true after disconnect');
  assert.equal(h.game.keys.forward, true, 'pad disconnect ate a held keyboard key');
  h.keyUp('KeyW');
});

/* ---------------- PP-87 ---------------- */

check('PP-87: releasing pad A does NOT cut the jump while Space is still held', () => {
  const h = loadGame();
  const pad = makePad();
  h.setGamepad(pad);
  h.game.startGame();
  h.keyDown('Space'); // jump; keep holding Space throughout
  h.runFrames(2, 1 / FPS);
  assert.ok(h.game.G.vy > 5, 'setup: jump did not fire (vy ' + h.game.G.vy + ')');
  h.game.G.vy = 8; // deterministic rising speed for the cut check
  press(pad, 0); // pad A joins as a second held jump source
  h.runFrames(1, 1 / FPS);
  release(pad, 0); // release A — Space is still held
  h.runFrames(1, 1 / FPS);
  // No cut: vy is 8 minus one frame of gravity (~0.43), not 8*0.55.
  assert.ok(h.game.G.vy > 6.5, 'jump was cut when pad A released although Space is still held (vy ' + h.game.G.vy.toFixed(2) + ')');
  h.keyUp('Space');
});

check('PP-87: releasing the LAST held jump source still cuts the jump (PP-21 preserved)', () => {
  const h = loadGame();
  h.game.startGame();
  h.keyDown('Space');
  h.runFrames(2, 1 / FPS);
  h.game.G.vy = 8;
  h.keyUp('Space'); // the only jump source releases
  h.runFrames(1, 1 / FPS);
  assert.ok(h.game.G.vy < 5, 'releasing the last jump source did not cut the jump (vy ' + h.game.G.vy.toFixed(2) + ')');
});

check('PP-87: releasing the touch jump button does NOT cut the jump while Space is still held', () => {
  const h = loadGame();
  h.game.startGame();
  h.keyDown('Space');
  h.runFrames(2, 1 / FPS);
  h.game.G.vy = 8;
  h.elsById.jumpBtn.dispatch('pointerdown', { preventDefault() {} });
  h.runFrames(1, 1 / FPS);
  h.elsById.jumpBtn.dispatch('pointerup', { preventDefault() {} });
  h.runFrames(1, 1 / FPS);
  assert.ok(h.game.G.vy > 6.5, 'jump was cut when the touch button released although Space is still held (vy ' + h.game.G.vy.toFixed(2) + ')');
  h.keyUp('Space');
});

/* ---------------- PP-88 ---------------- */

check('PP-88: the shared entry pad grounds the penguin on the CURRENT world\'s copy, not the foreign one', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(6);
  G.pos.set(0, 16, -764); // W6-L1 entry pad — WS-REZ: was −457
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / FPS);
  assert.ok(G.grounded, 'setup: penguin is not grounded on the entry pad');
  assert.ok(G.groundPlat, 'setup: no ground platform');
  assert.equal(G.groundPlat.levelId, 'world6-level1-first-light',
    'penguin stands on the foreign W5 platform during W6 play (groundPlat ' + G.groundPlat.levelId + ')');
});

check('PP-88: a foreign moving platform cannot be boarded — the penguin falls through it', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  // W6 L1 platform #1 (0,-776, 7x6, top 16.4) sits just north of the
  // shared W5 L3 goal island. In W5 play it is foreign: not solid.
  G.pos.set(0, 17, -776); // W6 L1 platform #1 (0,−776, top 16.4) — WS-REZ: was −469
  G.vel.set(0, 0, 0);
  h.runFrames(30, 1 / FPS);
  assert.equal(G.grounded, false, 'penguin grounded on a foreign moving platform');
  assert.ok(G.pos.y < 16.4, 'penguin did not fall through the foreign platform (y ' + G.pos.y.toFixed(2) + ')');
});

check('PP-88: only the current world\'s moving platforms move during world-mode play', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  const moving = g.platforms.filter((p) => p.moveAxis);
  assert.ok(moving.length >= 2, 'setup: fewer than 2 moving platforms in the build');
  const before = moving.map((p) => ({ id: p.levelId, x: p.x, z: p.z, top: p.top }));
  g.startGameAtWorld(6);
  G.pos.set(0, 16, -764); // W6-L1 entry pad — WS-REZ: was −457
  G.vel.set(0, 0, 0);
  h.runFrames(600, 1 / FPS); // 10 s
  assert.ok(G.gameClock >= 9, 'sim did not run the full 10 s');
  moving.forEach((p, i) => {
    const foreign = (p.levelId || '').indexOf('world6-') !== 0;
    if (foreign) {
      assert.strictEqual(p.x, before[i].x, 'foreign moving platform moved in x: ' + p.levelId);
      assert.strictEqual(p.z, before[i].z, 'foreign moving platform moved in z: ' + p.levelId);
      assert.strictEqual(p.top, before[i].top, 'foreign moving platform moved in top: ' + p.levelId);
    }
  });
  const ownMoved = moving.some((p, i) =>
    (p.levelId || '').indexOf('world6-') === 0 &&
    (Math.abs(p.x - before[i].x) > 0.05 || Math.abs(p.z - before[i].z) > 0.05 || Math.abs(p.top - before[i].top) > 0.05));
  assert.ok(ownMoved, 'no World 6 moving platform moved — the sim may be frozen, not gated');
});

check('PP-88: a foreign rune cannot light during another world\'s play, but the current world\'s rune still lights', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  // Stand grounded on the W5 L3 goal island (shared pad, top 16).
  G.pos.set(0, 16, -769); // W5 L3 goal island — WS-REZ: was −459
  G.vel.set(0, 0, 0);
  h.runFrames(5, 1 / FPS);
  assert.ok(G.grounded, 'setup: penguin is not grounded on the goal island');
  // Bring the W6 L1 rune within reach of the standing penguin (its
  // real position is one platform north, over foreign ground).
  const foreign = g.runes.find((r) => r.id === 'w6l1-rune-1' && r.levelId === 'world6-level1-first-light');
  assert.ok(foreign, 'setup: W6 L1 rune-1 not found');
  foreign.x = 0; foreign.z = -769; // WS-REZ: was −459
  h.runFrames(5, 1 / FPS);
  assert.equal(foreign.lit, false, 'a World 6 rune lit during World 5 play');

  // The current world's rune still lights: W6 play, stand on rune-1.
  const h2 = loadGame({ save: unlockedSave() });
  const g2 = h2.game, G2 = g2.G;
  g2.startGameAtWorld(6);
  G2.pos.set(0, 16.4, -776); // W6 L1 platform #1 — WS-REZ: was −469
  G2.vel.set(0, 0, 0);
  h2.runFrames(5, 1 / FPS);
  assert.ok(G2.grounded, 'setup: penguin is not grounded on the rune platform');
  const own = g2.runes.find((r) => r.id === 'w6l1-rune-1' && r.levelId === 'world6-level1-first-light');
  assert.ok(own && own.lit, 'the current world\'s rune did not light');
});

/* ---------------- PP-89 ---------------- */

check('PP-89: legacy migration preserves fish counts but never invents level completion', () => {
  const v2 = {
    schemaVersion: 2, bestZone: [8, 5, 1], lifetimeFish: 120, wins: 3,
    bestTime: 110.2, ach: {}, unlockedWorld: 3,
  };
  const store = new SaveStore(memStorage({ [SAVE_KEY]: JSON.stringify(v2) }));
  const r = store.load();
  assert.strictEqual(r.status, 'migrated', 'setup: v2 save did not migrate');
  assert.strictEqual(r.data.levels['world1-level1'].bestFish, 8, 'W1 fish count lost');
  assert.strictEqual(r.data.levels['world2-level1'].bestFish, 5, 'W2 fish count lost');
  assert.strictEqual(r.data.levels['world3-level1'].bestFish, 1, 'W3 fish count lost');
  assert.strictEqual(r.data.levels['world1-level1'].completed, false,
    'collecting 8 fish in v2 invented a W1 completion');
  assert.strictEqual(r.data.levels['world2-level1'].completed, false,
    'collecting 5 fish in v2 invented a W2 completion');
  assert.strictEqual(r.data.levels['world3-level1'].completed, false,
    'collecting ONE fish in v2 invented a W3 completion');
});

/* ---------------- PP-90 ---------------- */

check('PP-90: restart resets wind-zone _wasActive, so the next gust onset fires its sfx/toast', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(5);
  // W5 L1 wind zone 1: (0,-589, 8x7), period 5.5, duration 2, phase 0 —
  // active from gameClock 0. Stand inside it until the gust onset fires.
  const zone = g.windZones.find((z) => z.x === 0 && z.z === -589); // WS-REZ: was −282
  assert.ok(zone, 'setup: W5 L1 wind zone not found');
  G.pos.set(0, 10.4, -589); // W5 L1 wind zone 1 — WS-REZ: was −282
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(zone._wasActive, true, 'setup: gust onset never fired in the zone');
  assert.equal(G._gustToastFor, G.levelId, 'setup: first-gust toast never recorded');
  g.resetGame(true);
  assert.equal(zone._wasActive, false, 'restart left _wasActive true on the wind zone');
  // Re-enter the same gust window after the restart: the onset must
  // fire again (the reset clock is 0, the zone is active from t=0).
  G.pos.set(0, 10.4, -589); // W5 L1 wind zone 1 — WS-REZ: was −282
  G.vel.set(0, 0, 0);
  h.runFrames(10, 1 / FPS);
  assert.equal(zone._wasActive, true, 'gust never became active again after the restart');
  // _gustToastFor is set in the same onset block as the gust toast, so
  // this proves the onset (sfx + toast call) fired again. The toast
  // ELEMENT itself is not asserted: it shows only the latest toast,
  // and a fish pickup in the same frames overwrites the gust text.
  assert.equal(G._gustToastFor, G.levelId, 'first-gust toast did not fire after the restart');
});

/* ---------------- PP-91 ---------------- */

check('PP-91: pause screen returns to the title / world select', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGame();
  h.keyDown('KeyP');
  h.runFrames(3, 1 / FPS);
  assert.equal(G.state, 'paused', 'setup: P did not pause');
  assert.ok(!h.elsById.pauseScreen.classList.contains('hidden'), 'setup: pause screen not shown');
  const btn = h.elsById.pauseTitleBtn;
  assert.equal(typeof btn.click, 'function', 'pause title button missing');
  btn.click();
  assert.equal(G.state, 'start', 'return-to-title did not leave the paused state');
  assert.ok(!h.elsById.startScreen.classList.contains('hidden'), 'title screen not shown after return');
  assert.ok(h.elsById.pauseScreen.classList.contains('hidden'), 'pause screen still shown after return');
  assert.ok(h.elsById.levelSelect.innerHTML.indexOf('World 6') >= 0,
    'world select does not offer World 6 after returning to the title');
  // World selection from the title actually starts that world.
  h.elsById.lvlBtn5.click();
  assert.equal(G.state, 'playing', 'clicking World 5 did not start the game');
  assert.equal(G.world, 5, 'clicking World 5 started the wrong world');
});

check('PP-91: results screen returns to the title / world select', () => {
  const h = loadGame({ save: unlockedSave() });
  const g = h.game, G = g.G;
  g.startGameAtWorld(4);
  g.winWorld();
  assert.equal(G.state, 'won', 'setup: winWorld did not reach the results screen');
  assert.ok(!h.elsById.winScreen.classList.contains('hidden'), 'setup: results screen not shown');
  h.elsById.winTitleBtn.click();
  assert.equal(G.state, 'start', 'return-to-title did not leave the results screen');
  assert.ok(!h.elsById.startScreen.classList.contains('hidden'), 'title screen not shown after return');
  assert.ok(h.elsById.winScreen.classList.contains('hidden'), 'results screen still shown after return');
});

check('PP-91: controller navigation includes the return-to-title buttons', () => {
  const h = loadGame({ save: unlockedSave() });
  const pad = makePad();
  h.setGamepad(pad);
  assert.equal(typeof h.game.navList, 'function', 'navList is not exposed for inspection');
  h.game.startGame();
  h.keyDown('KeyP');
  h.runFrames(3, 1 / FPS);
  assert.ok(h.game.navList().indexOf('pauseTitleBtn') >= 0, 'paused nav list omits the title button');
  // D-pad down through resume, collection, achievements, restart lands
  // on the title button (5th).
  for (let i = 0; i < 5; i++) dpad(h, pad, 13);
  assert.ok(h.elsById.pauseTitleBtn.classList.contains('pad-focus'),
    'controller focus never reached the pause title button');
});

/* ---------------- PP-92 ---------------- */

check('PP-92: introduction text is derived from the campaign data, not hardcoded', () => {
  const h = loadGame({ save: unlockedSave() });
  const levels = h.game.campaign.worlds.reduce((n, w) => n + w.levels.length, 0);
  const worlds = h.game.campaign.worlds.length;
  const fish = h.game.totalFish();
  // renderIntroText sets innerHTML (the lines carry <b> markup); the
  // harness stub keeps innerHTML and textContent as separate fields,
  // so the derived markup is read back through innerHTML.
  const intro = h.elsById.introLine.innerHTML;
  const introFish = h.elsById.introFish.innerHTML;
  assert.ok(intro.indexOf('twelve') < 0, 'intro still says "twelve": "' + intro + '"');
  assert.ok(intro.indexOf(levels + ' levels') >= 0, 'intro does not name the level count (' + levels + '): "' + intro + '"');
  assert.ok(intro.indexOf(worlds + ' worlds') >= 0, 'intro does not name the world count (' + worlds + '): "' + intro + '"');
  assert.ok(introFish.indexOf(fish + ' fish') >= 0, 'intro does not name the fish total (' + fish + '): "' + introFish + '"');
  assert.ok(introFish.indexOf(worlds + ' worlds') >= 0, 'intro fish line does not name the world count: "' + introFish + '"');
  h.game.startGame();
  const toast = h.elsById.toast.textContent;
  assert.ok(toast.indexOf('twelve') < 0, 'start toast still says "twelve": "' + toast + '"');
  assert.ok(toast.indexOf(levels + ' levels') >= 0, 'start toast does not name the level count: "' + toast + '"');
  assert.ok(toast.indexOf(worlds + ' worlds') >= 0, 'start toast does not name the world count: "' + toast + '"');
});

if (failures) { console.log(`PP-85..92: ${failures} FAILURE(S)`); process.exitCode = 1; }
else console.log('PP-85..92: ALL PASS');
