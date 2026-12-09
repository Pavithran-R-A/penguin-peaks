'use strict';
/**
 * WS-STORE — genuine store screenshots + live v1.0.0-format save migration
 * check (brief §11 upgrade testing, §12 screenshots).
 *
 * Captures SIX real 1280x720 frames from the live Electron game — title
 * screen plus genuine gameplay in Worlds 1, 2, 4, 6 and 8 — for the Steam
 * and Microsoft Store listings. These are RENDER captures, not a
 * playthrough: the penguin is positioned via window.__game for framing
 * only (the pattern tests/shot-w4.cjs documents), except shot 02, which
 * is driven by a real Start click + real KeyW input. No completion,
 * fish, medal or win state is claimed from any shot.
 *
 * The migration check (step B) seeds a genuine v2 save — the shape the
 * shipped v1.0.0 game wrote (schemaVersion 2, bestZone, lifetimeFish,
 * unlockedWorld 3; see tests/test-prod-save-upgrade.js) — into the live
 * game's localStorage, reloads, and verifies the live game migrates it
 * to schema v3 with progress intact. The harness test proves the
 * migration logic; this proves it through the real load path.
 *
 * Usage: node scripts/capture-store-screenshots.cjs
 * Output: docs/release/steam/screenshots/0{1..6}-*.png (1280x720)
 *   + docs/release/steam/screenshots/capture-log.json
 *
 * Xvfb display :112 / CDP port 9252 are OURS (proof-live uses :110 /
 * 9250, shot-w4 uses :111 / 9251 — never pkill, kill only our own PIDs).
 * Software rendering on this VM runs at ~0.11 fps at 1280x720, so every
 * gameplay wait polls off GAME time with generous wall-clock budgets.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const ELECTRON = path.join(REPO, 'node_modules', '.bin', 'electron');
const OUT = path.join(REPO, 'docs', 'release', 'steam', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PORT = 9252;
const DISPLAY = ':112';
const PROFILE = path.join(os.tmpdir(), 'pp-store-shots-profile');

const { defaultBindings } = require('../src/input');

/* A genuine v2 save as the shipped v1.0.0 game wrote it (same shape as
   tests/test-prod-save-upgrade.js v2Save()). */
const V2_SAVE = JSON.stringify({
  schemaVersion: 2, bestZone: [8, 6, 0], lifetimeFish: 42,
  wins: 1, bestTime: 50.5, ach: { ACH_FIRST_CATCH: true },
  settings: {
    quality: 'high', renderScale: 1, musicVol: 0.8, sfxVol: 0.8,
    muted: false, reduceShake: false, reduceFlash: false,
    bindings: defaultBindings(),
  },
  unlockedWorld: 3,
  worldBest: { 1: { time: 40, fish: 8 }, 2: { time: 60, fish: 7 }, 3: null },
});

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onclose = () => {
      for (const { rej } of this.pending.values()) rej(new Error('CDP socket closed'));
      this.pending.clear();
    };
    this.ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) {
      throw new Error('page eval threw: ' +
        (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    }
    return r.result.value;
  }
  async keyDown(code, key, vk) {
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: vk });
  }
  async keyUp(code, key, vk) {
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk });
  }
  async shot(name) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    const p = path.join(OUT, name);
    fs.writeFileSync(p, Buffer.from(r.data, 'base64'));
    return p;
  }
}

let xvfbChild = null;
function startXvfb() {
  try { xvfbChild = spawn('Xvfb', [DISPLAY, '-screen', '0', '1280x720x24', '-nolisten', 'tcp'], { stdio: 'ignore', detached: true }); }
  catch (e) { /* may already run */ }
}
function stopXvfb() {
  if (xvfbChild) { try { process.kill(-xvfbChild.pid, 'SIGKILL'); } catch (e) { try { xvfbChild.kill('SIGKILL'); } catch (e2) {} } xvfbChild = null; }
}

async function waitForGame(cdp, timeoutMs) {
  const deadline = Date.now() + (timeoutMs || 90000);
  while (Date.now() < deadline) {
    try {
      if (await cdp.eval(`!!(window.__game && window.__game.G)`)) return true;
    } catch (e) { /* not ready */ }
    await sleep(1000);
  }
  return false;
}

async function main() {
  const log = {
    generatedAt: new Date().toISOString(), width: 1280, height: 720,
    source: 'live Electron build, repo tip (see gitSha in build-info.json)',
    migration: null, shots: [], errors: [],
  };
  startXvfb();
  await sleep(1500);
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const child = spawn(ELECTRON, ['.', `--remote-debugging-port=${PORT}`, '--no-sandbox'], {
    cwd: REPO, detached: true, stdio: 'ignore',
    env: {
      ...process.env, DISPLAY, PP_WIDTH: '1280', PP_HEIGHT: '720',
      PP_SOFTWARE_RENDERING: '1', PP_TEST_USER_DATA: PROFILE, ELECTRON_DISABLE_SANDBOX: '1',
    },
  });
  let exited = false;
  child.on('exit', () => { exited = true; });
  try {
    let page = null;
    for (let i = 0; i < 240 && !exited; i++) {
      try {
        const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        page = targets.find((t) => t.type === 'page' && t.url.includes('index.html'));
        if (page) break;
      } catch (e) { /* not up yet */ }
      await sleep(500);
    }
    if (!page) throw new Error('Electron page target never appeared');
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__PP_TEST_BUILD__=true;' });
    await cdp.send('Page.reload', { ignoreCache: true });
    if (!await waitForGame(cdp, 90000)) throw new Error('window.__game never appeared');
    await sleep(2000);

    /* Step B — live v2 -> v3 migration through the real load path. */
    const migrated = await cdp.eval(`(() => {
      localStorage.setItem('penguinPeaksSaveV1', ${JSON.stringify(V2_SAVE)});
      return true;
    })()`);
    if (!migrated) throw new Error('could not seed the v2 save');
    await cdp.send('Page.reload', { ignoreCache: true });
    if (!await waitForGame(cdp, 90000)) throw new Error('window.__game never re-appeared after migration reload');
    /* The load migrates in memory (SaveStore.load migrates v2 -> v3 on
       read); the stored bytes are only rewritten on the next persist().
       So: assert the in-memory migration first, then persist and assert
       the stored save is v3. A stored v2 that re-migrates on every load
       loses nothing — but a persist that fails to write v3 would. */
    const mig = await cdp.eval(`(() => {
      const g = window.__game;
      const raw = localStorage.getItem('penguinPeaksSaveV1');
      let parsed = null; try { parsed = JSON.parse(raw); } catch (e) {}
      return {
        saveSchemaVersion: g.save ? g.save.schemaVersion : null,
        bestZone: g.save ? g.save.bestZone : null,
        lifetimeFish: g.save ? g.save.lifetimeFish : null,
        unlockedWorld: g.save ? g.save.unlockedWorld : null,
        storedSchemaVersionOnLoad: parsed ? parsed.schemaVersion : null,
        storedBytes: raw ? raw.length : 0,
      };
    })()`);
    log.migration = mig;
    console.log('migration on load:', JSON.stringify(mig));
    const migLoadOk = mig.saveSchemaVersion === 3 &&
      JSON.stringify(mig.bestZone) === JSON.stringify([8, 6, 0]) &&
      mig.lifetimeFish === 42 && mig.unlockedWorld === 3;
    if (!migLoadOk) { log.errors.push('v2 save migration failed on load: ' + JSON.stringify(mig)); throw new Error('v2 save did not migrate to v3 with progress intact'); }
    console.log('PASS live v2 -> v3 migration on load (progress intact)');
    const persisted = await cdp.eval(`(() => {
      window.__game.persist();
      const raw = localStorage.getItem('penguinPeaksSaveV1');
      let parsed = null; try { parsed = JSON.parse(raw); } catch (e) {}
      return { storedSchemaVersionAfterPersist: parsed ? parsed.schemaVersion : null, storedBytes: raw ? raw.length : 0 };
    })()`);
    log.migration.afterPersist = persisted;
    console.log('migration after persist:', JSON.stringify(persisted));
    if (persisted.storedSchemaVersionAfterPersist !== 3) {
      log.errors.push('persist did not write a v3 save: ' + JSON.stringify(persisted));
      throw new Error('persist did not write a v3 save after migration');
    }
    console.log('PASS persist writes v3 after migration');
    /* Clean slate for the screenshots: a fresh profile shows the title
       screen a new customer sees. */
    await cdp.eval(`localStorage.clear();`);
    await cdp.send('Page.reload', { ignoreCache: true });
    if (!await waitForGame(cdp, 90000)) throw new Error('window.__game never re-appeared after clearing storage');
    await sleep(4000);

    /* Shot 01 — title screen, fresh profile. */
    {
      const p = await cdp.shot('01-title-screen.png');
      const size = fs.statSync(p).size;
      log.shots.push({ file: '01-title-screen.png', bytes: size, what: 'Title screen, fresh profile (new-customer first sight)' });
      console.log('shot 01-title-screen.png', size, 'bytes');
    }

    /* Shot 02 — World 1 gameplay under REAL input: Start click + KeyW. */
    await cdp.eval(`document.getElementById('startBtn').click()`);
    const readState = () => cdp.eval(`(() => { const G = window.__game.G;
      return { state: G.state, x: +G.pos.x.toFixed(2), y: +G.pos.y.toFixed(2), z: +G.pos.z.toFixed(2), time: +G.time.toFixed(2) }; })()`).catch(() => null);
    let stepped = false;
    for (let i = 0; i < 120; i++) {
      await sleep(500);
      const s = await readState();
      if (s && s.state === 'playing' && s.time >= 1.0) { stepped = true; break; }
    }
    if (!stepped) throw new Error('game loop never stepped after Start');
    const before = await readState();
    await cdp.keyDown('KeyW', 'w', 87);
    let moved = false;
    for (let i = 0; i < 120; i++) {
      await sleep(500);
      const s = await readState();
      if (s && s.state === 'playing' && Math.hypot(s.x - before.x, s.z - before.z) >= 2) { moved = true; break; }
    }
    await cdp.keyUp('KeyW', 'w', 87);
    if (!moved) throw new Error('penguin did not move under real KeyW input');
    await cdp.eval(`window.__game.G.state='paused';`);
    await sleep(3000);
    {
      const p = await cdp.shot('02-world1-sunset-shallows.png');
      const size = fs.statSync(p).size;
      log.shots.push({ file: '02-world1-sunset-shallows.png', bytes: size, what: 'World 1 (Sunset Shallows) gameplay after a real Start click + real KeyW walk; penguin mid-level, fish and stepping stones ahead' });
      console.log('shot 02-world1-sunset-shallows.png', size, 'bytes');
    }
    await cdp.eval(`window.__game.G.state='playing';`);

    /* Shots 03-06 — framed gameplay views, one per world (framing via
       __game only, the documented shot-w4 pattern; no state claimed). */
    const VIEWS = [
      { world: 2, levelId: 'world2-level2', x: 0, y: 3.2, z: -178, file: '03-world2-crab-crossing.png', what: 'World 2 (Crab Crossing): moving platform and crab patrol, fish above the drifting platform' },
      { world: 4, levelId: 'world4-level1', x: 0, y: 5.6, z: -437, file: '04-world4-crystal-caverns.png', what: 'World 4 (Crystal Caverns): slippery ice platforms and crystal formations' },
      { world: 6, levelId: 'world6-level1-first-light', x: 0, y: 16.4, z: -776, file: '05-world6-aurora-isles.png', what: 'World 6 (Aurora Isles): aurora-lit ice islands, rune ledges ahead' },
      { world: 8, levelId: 'world8-level3-the-summit', x: 0, y: 44, z: -1348, file: '06-world8-the-last-summit.png', what: 'World 8 (The Last Summit): final climb toward the summit flag' },
    ];
    for (const v of VIEWS) {
      await cdp.eval(`(() => {
        const g = window.__game; const G = g.G;
        g.save.unlockedWorld = ${v.world}; g.persist(); g.renderLevelSelect();
        g.startGameAtWorld(${v.world});
        G.levelId = ${JSON.stringify(v.levelId)};
        G.pos.set(${v.x}, ${v.y}, ${v.z}); G.vel.set(0, 0, 0); G.hearts = 3;
        return G.state;
      })()`);
      await sleep(6000);
      await cdp.eval(`(() => {
        const g = window.__game; const G = g.G;
        g.platforms.forEach(function(p){
          if(p.collapse){ p.collapse.state='idle'; p.collapse.t=0; p.collapse.sink=0;
            if(p.crackGroup)p.crackGroup.visible=false;
            p.mesh.position.y=p.top-1.1; if(p.tip)p.tip.position.y=p.top-3.5; }
        });
        G.levelId = ${JSON.stringify(v.levelId)};
        G.pos.set(${v.x}, ${v.y}, ${v.z}); G.vel.set(0, 0, 0); G.hearts = 3;
        return G.state;
      })()`);
      await cdp.eval(`window.__game.G.state='paused';`);
      await sleep(3000);
      const p = await cdp.shot(v.file);
      const size = fs.statSync(p).size;
      log.shots.push({ file: v.file, bytes: size, what: v.what, levelId: v.levelId });
      console.log('shot', v.file, size, 'bytes');
      await cdp.eval(`window.__game.G.state='playing';`);
    }

    /* Clean termination. */
    cdp.eval(`window.close()`).catch(() => {});
    for (let i = 0; i < 40; i++) {
      if (exited) break;
      await sleep(500);
    }
    log.cleanExit = exited;
    if (!exited) log.errors.push('process did not exit on its own after window.close()');
  } finally {
    try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { try { child.kill('SIGKILL'); } catch (e2) {} }
    stopXvfb();
    try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { /* best effort */ }
    fs.writeFileSync(path.join(OUT, 'capture-log.json'), JSON.stringify(log, null, 2) + '\n');
  }
  if (log.errors.length || log.shots.length !== 6) {
    console.log('\nSCREENSHOT CAPTURE FAILED: ' + JSON.stringify(log.errors));
    process.exit(1);
  }
  console.log('\nSCREENSHOT CAPTURE PASSED: 6 shots + live v2->v3 migration');
  process.exit(0);
}

main().catch((e) => { console.error('CAPTURE ERROR: ' + (e && e.stack || e)); process.exit(2); });
