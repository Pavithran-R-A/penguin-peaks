'use strict';
/**
 * WS-W4 — World 4 screenshot set (LEVEL_VALIDATION_PLAN §F, F7).
 *
 * Captures 4 viewpoints per World 4 level (entry / mid / goal / secret)
 * at 1080p from the shipping Electron build, for the §7 visual
 * checklist. This is a RENDER check, not a playthrough: the penguin is
 * positioned via window.__game for framing only (the task allows
 * __game positioning for framing), and the game is started via its own
 * startGameAtWorld(4) after unlocking World 4 in the save. No
 * completion, fish, or win state is claimed from these shots.
 *
 * Usage: node tests/shot-w4.cjs [--port 9251] [--display :111]
 * Output: tests/evidence/shot-w4-<level>-<view>.png (1920x1080)
 *   + tests/evidence/shot-w4.json (viewpoint list + capture log)
 *
 * Xvfb display :111 / CDP port 9251 are OURS (proof-live uses :110 /
 * 9250 — never pkill, kill only our own PIDs).
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const ELECTRON = path.join(REPO, 'node_modules', '.bin', 'electron');
const EVIDENCE = path.join(__dirname, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const argv = process.argv.slice(2);
const opt = (name, dflt) => { const i = argv.indexOf(name); return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt; };
const PORT = Number(opt('--port', '9251'));
const DISPLAY = opt('--display', ':111');
const PROFILE = `/tmp/pp-shot-w4-profile`;

/* Viewpoints: [levelId, view, x, y, z, note]. The camera looks north
 * (-z) from behind the penguin, so each shot shows what lies ahead.
 * Coords track the POST-REDESIGN geometry (WS-W4FIX 2/3): the L2 goal
 * island moved north 8 to (0,-211), the L2 secret ledge to (-8,-201),
 * L3 shifted north 8 (entry pad (0,-211), moving platform (3,-232)
 * raised to top 6.2, goal island (0,-272) raised to top 10.2, Heart
 * ledge (9,-273)). Each viewpoint sits ON its platform top, so the
 * penguin stands on solid geometry at capture time. */
const VIEWS = [
  ['world4-level1', 'entry', 0, 5.2, -120, 'spawn pad, slippery platforms ahead'],
  ['world4-level1', 'mid', 0, 6.4, -146, 'crab platform + rest ledge + collapsing bridge'],
  ['world4-level1', 'goal', 0, 7.0, -161, 'goal platform, Heart ledge west'],
  ['world4-level1', 'secret', -12, 8.5, -163, 'hidden ledge, goal island behind'],
  ['world4-level2', 'entry', 0, 7.0, -159, 'descent start, checkpoint ledge'],
  ['world4-level2', 'mid', 3, 4.2, -183, 'collapsing bridge + secret ledge below'],
  ['world4-level2', 'goal', 0, 0.5, -211, 'goal platform, lower half'],
  ['world4-level2', 'secret', -8, 2.5, -201, 'under-bridge ledge'],
  ['world4-level3', 'entry', 0, 0.5, -209, 'entry pad, slippery #1 + collapsing #2'],
  ['world4-level3', 'mid', 3, 6.2, -232, 'moving platform + gauntlet island'],
  ['world4-level3', 'goal', 0, 10.2, -272, 'goal island + Crystal Heart'],
  ['world4-level3', 'secret', 9, 9.8, -273, 'Heart ledge, Heart behind'],
];

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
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
    if (r.exceptionDetails) throw new Error('page eval threw: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result.value;
  }
  async shot(name) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    const p = path.join(EVIDENCE, name);
    fs.writeFileSync(p, Buffer.from(r.data, 'base64'));
    return p;
  }
}

let xvfbChild = null;
function startXvfb() {
  try { xvfbChild = spawn('Xvfb', [DISPLAY, '-screen', '0', '1920x1080x24', '-nolisten', 'tcp'], { stdio: 'ignore', detached: true }); }
  catch (e) { /* may already run */ }
}
function stopXvfb() {
  if (xvfbChild) { try { process.kill(-xvfbChild.pid, 'SIGKILL'); } catch (e) { try { xvfbChild.kill('SIGKILL'); } catch (e2) {} } xvfbChild = null; }
}

async function main() {
  const out = { generatedAt: new Date().toISOString(), width: 1920, height: 1080, shots: [], errors: [] };
  startXvfb();
  await sleep(1500);
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const child = spawn(ELECTRON, ['.', `--remote-debugging-port=${PORT}`, '--no-sandbox'], {
    cwd: REPO, detached: true, stdio: 'ignore',
    env: { ...process.env, DISPLAY, PP_WIDTH: '1920', PP_HEIGHT: '1080', PP_SOFTWARE_RENDERING: '1', PP_TEST_USER_DATA: PROFILE, ELECTRON_DISABLE_SANDBOX: '1' },
  });
  try {
    let page = null;
    for (let i = 0; i < 240; i++) {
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
    /* The game only exposes window.__game when window.__PP_TEST_BUILD__
       is true at load time (PP-26/SEC-06 — production loads never set
       it). Register the flag for the next document load and reload,
       the same way tests/live-electron-check.cjs does. */
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__PP_TEST_BUILD__=true;' });
    await cdp.send('Page.reload', { ignoreCache: true });
    // Poll until the game has initialised and exposed window.__game.
    let hasGame = false;
    for (let i = 0; i < 120; i++) {
      try {
        hasGame = await cdp.eval(`!!(window.__game && window.__game.G)`);
        if (hasGame) break;
      } catch (e) { /* not ready */ }
      await sleep(500);
    }
    if (!hasGame) throw new Error('window.__game never appeared');
    await sleep(2000);
    // Full quality for the shots (the shipping visuals, not the
    // low/0.5 playability setting proof-live uses).
    const started = await cdp.eval(`(() => {
      const g = window.__game;
      if (!g) return 'no __game';
      g.save.unlockedWorld = 4; g.persist(); g.renderLevelSelect();
      g.startGameAtWorld(4);
      return g.G.state + ' level=' + g.G.levelId + ' music=' + g.G.musicTrack;
    })()`);
    console.log('started:', started);
    if (typeof started !== 'string' || !started.startsWith('playing')) throw new Error('game did not start: ' + started);
    // let the first frames render
    await sleep(8000);
    /* WS-W4FIX (shot framing, 2026-12-05): every viewpoint starts from a
       clean slate and is re-seated just before the capture. The original
       loop teleported once and waited 6 s: a penguin left standing on
       collapsing ice cracks it (0.8 s) and falls, hearts bleed across
       viewpoints, and the run ends in "Out of Hearts" — the 2026-12-04
       retake and the 2026-12-05 re-run both shot L2-goal/L3-goal under
       the game-over overlay, and L2-mid with the penguin missing.
       placeFresh() restarts World 4 (startGameAtWorld calls resetGame:
       overlays closed, 3 hearts, fallen bridges back to idle) and then
       teleports; the 6 s settle lets the camera + software renderer
       catch up. reseat() then re-seats the penguin on the viewpoint
       (resetting any bridge that fell during the settle to idle, same
       fields resetGame uses) 0.5 s before the capture — inside the
       0.8 s crack window, so the penguin is standing in the frame. */
    async function placeFresh(levelId, x, y, z) {
      return cdp.eval(`(() => {
        const g = window.__game; const G = g.G;
        g.save.unlockedWorld = 4; g.persist(); g.renderLevelSelect();
        g.startGameAtWorld(4);
        G.levelId = ${JSON.stringify(levelId)};
        G.pos.set(${x}, ${y}, ${z}); G.vel.set(0, 0, 0);
        return G.state;
      })()`);
    }
    async function reseat(levelId, x, y, z) {
      return cdp.eval(`(() => {
        const g = window.__game; const G = g.G;
        if (G.state === 'over' || G.state === 'won') {
          g.save.unlockedWorld = 4; g.persist();
          g.startGameAtWorld(4);
        }
        g.platforms.forEach(function(p){
          if(p.collapse){ p.collapse.state='idle'; p.collapse.t=0; p.collapse.sink=0;
            if(p.crackGroup)p.crackGroup.visible=false;
            p.mesh.position.y=p.top-1.1; if(p.tip)p.tip.position.y=p.top-3.5; }
        });
        G.levelId = ${JSON.stringify(levelId)};
        G.pos.set(${x}, ${y}, ${z}); G.vel.set(0, 0, 0); G.hearts = 3;
        return G.state;
      })()`);
    }
    for (const [levelId, view, x, y, z, note] of VIEWS) {
      try {
        await placeFresh(levelId, x, y, z);
        // let the camera settle on the new position + the software
        // renderer catch up at 1080p
        await sleep(6000);
        await reseat(levelId, x, y, z);
        /* Freeze the simulation for the capture: the software renderer
           needs seconds per screenshot, and a live penguin falls off
           collapsing ice / mid-air viewpoints during the capture
           itself (the 2026-12-05 re-run caught L3-mid mid-respawn).
           step() still runs while paused, so the camera keeps
           converging and the renderer keeps presenting — only the
           playing-gated physics, collapse timers and moving platforms
           freeze. Setting G.state directly (unlike pauseGame()) opens
           no overlay. */
        await cdp.eval(`window.__game.G.state='paused';`);
        await sleep(3000);
        const p = await cdp.shot(`shot-w4-${levelId}-${view}.png`);
        await cdp.eval(`window.__game.G.state='playing';`);
        const size = fs.statSync(p).size;
        out.shots.push({ levelId, view, x, y, z, note, file: path.basename(p), bytes: size });
        console.log('shot', levelId, view, size + ' bytes');
      } catch (e) {
        out.errors.push({ levelId, view, error: String(e && e.message || e) });
        console.log('FAILED', levelId, view, String(e && e.message || e));
      }
    }
  } finally {
    try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { try { child.kill('SIGKILL'); } catch (e2) {} }
    stopXvfb();
  }
  out.pass = out.shots.length === VIEWS.length && out.errors.length === 0;
  fs.writeFileSync(path.join(EVIDENCE, 'shot-w4.json'), JSON.stringify(out, null, 2));
  console.log('\nSHOT-W4: ' + out.shots.length + '/' + VIEWS.length + ' shots' + (out.pass ? ' PASS' : ' FAIL'));
  process.exitCode = out.pass ? 0 : 1;
}
main().catch((e) => { console.error('SHOT-W4 ERROR:', e); process.exitCode = 1; });
