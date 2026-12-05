'use strict';
/**
 * WS-W6 — World 6 screenshot set (LEVEL_VALIDATION_PLAN §F, F7).
 *
 * Captures 4 viewpoints per World 6 level (entry / mid / goal / secret)
 * at 1080p from the shipping Electron build, for the §7 visual
 * checklist. This is a RENDER check, not a playthrough: the penguin is
 * positioned via window.__game for framing only (the task allows
 * __game positioning for framing), and the game is started via its own
 * startGameAtWorld(6) after unlocking World 5 in the save. No
 * completion, fish, or win state is claimed from these shots.
 *
 * Usage: node tests/shot-w6.cjs [--port 9253] [--display :113]
 * Output: tests/evidence/shot-w6-<level>-<view>.png (1920x1080)
 *   + tests/evidence/shot-w6.json (viewpoint list + capture log)
 *
 * Xvfb display :113 / CDP port 9253 are OURS (shot-w5 uses :112 /
 * 9252, shot-w4 uses :111 / 9251, proof-live uses :110 / 9250 — never
 * pkill, kill only our own PIDs).
 *
 * W6 difference from shot-w5: the penguin is PAUSED immediately after
 * each placement (state='paused') so the wisps cannot drift into the
 * frame during the 6 s camera settle. The level's runes are lit via
 * window.__game.lightRune for framing (the lit paths are the world's
 * signature visual — an unlit level would show missing segments, not
 * the world as played). step() still runs while paused, so the camera
 * keeps converging and the renderer keeps presenting; only the
 * playing-gated physics freeze. There is no collapsing ice in W6, so
 * no bridge reset is needed in reseat().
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
const PORT = Number(opt('--port', '9253'));
const DISPLAY = opt('--display', ':113');
const PROFILE = `/tmp/pp-shot-w6-profile`;

/* Viewpoints: [levelId, view, x, y, z, note]. The camera looks north
 * (-z) from behind the penguin, so each shot shows what lies ahead.
 * Each viewpoint sits ON its platform top. Mid viewpoints are placed
 * OFF the wisp patrol lines (L1 mid is the rune isle itself, L2 mid
 * is the lit segment, L3 mid is the checkpoint isle) so a wisp does
 * not overlap the penguin in the frame. */
const VIEWS = [
  ['world6-level1-first-light', 'entry', 0, 16, -457, 'spawn pad, rune isle + aurora ahead'],
  ['world6-level1-first-light', 'mid', 0, 16.4, -469, 'rune isle — first rune, lit path ahead'],
  ['world6-level1-first-light', 'goal', 0, 18.8, -516, 'goal island, lantern arch + aurora bands'],
  ['world6-level1-first-light', 'secret', -9, 21.3, -518, 'secret ledge behind the arch'],
  ['world6-level2-rune-garden', 'entry', 0, 18.8, -514, 'spawn pad, rune garden ahead'],
  ['world6-level2-rune-garden', 'mid', 0, 20, -541, 'lit path segment, moving platform ahead'],
  ['world6-level2-rune-garden', 'goal', 0, 22, -581, 'goal island, lantern arch'],
  ['world6-level2-rune-garden', 'secret', 9, 24.5, -581, 'secret ledge lit by the third rune'],
  ['world6-level3-the-long-night', 'entry', 0, 22, -579, 'spawn pad, the long night ahead'],
  ['world6-level3-the-long-night', 'mid', 0, 24, -621, 'checkpoint isle, wisp crossing ahead'],
  ['world6-level3-the-long-night', 'goal', 0, 26, -656, 'goal island, lantern arch + aurora'],
  ['world6-level3-the-long-night', 'secret', 9, 28.5, -658, 'secret ledge behind the chain'],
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
      g.save.unlockedWorld = 6; g.persist(); g.renderLevelSelect();
      g.startGameAtWorld(6);
      return g.G.state + ' level=' + g.G.levelId + ' music=' + g.G.musicTrack;
    })()`);
    console.log('started:', started);
    if (typeof started !== 'string' || !started.startsWith('playing')) throw new Error('game did not start: ' + started);
    // let the first frames render
    await sleep(8000);
    /* placeFresh() restarts World 6 (startGameAtWorld calls resetGame:
       overlays closed, 3 hearts) and then teleports the penguin onto
       the viewpoint, freezing the sim immediately (state='paused') so
       the wind cannot drift it during the 6 s camera settle. reseat()
       re-seats the penguin on the viewpoint 0.5 s before the capture
       (same position — a no-op unless something moved it) and restores
       3 hearts. */
    async function placeFresh(levelId, x, y, z) {
      return cdp.eval(`(() => {
        const g = window.__game; const G = g.G;
        g.save.unlockedWorld = 6; g.persist(); g.renderLevelSelect();
        g.startGameAtWorld(6);
        G.levelId = ${JSON.stringify(levelId)};
        G.pos.set(${x}, ${y}, ${z}); G.vel.set(0, 0, 0);
        /* Light this level's runes for framing: the lit paths are the
           world's signature visual (see header). */
        g.runes.forEach(function (r) { if (r.levelId === ${JSON.stringify(levelId)}) g.lightRune(r); });
        /* The L1 teach toast re-fires on every startGameAtWorld(6)
           restart and would cover the centre of every shot; hide it
           via the DOM (hideTeach/updateHUD are NOT on window.__game,
           so call them through the elements they write). Refresh the
           objective + fish-target lines so they name the shot level,
           not the L1 label startGameAtWorld just wrote. */
        var _lv = g.w6LevelById(${JSON.stringify(levelId)});
        var _teach = document.getElementById('teach'); if (_teach) _teach.style.opacity = 0;
        var _obj = document.getElementById('objective');
        if (_obj && _lv) _obj.textContent = 'World 6 — ' + _lv.name + ': collect ' + _lv.fishRequired + ' fish, then reach the goal · 🐟 0/' + _lv.fishRequired;
        var _ft = document.getElementById('fishTarget');
        if (_ft && _lv) _ft.textContent = ' / ' + _lv.fishRequired + ' in this level';
        G.state = 'paused';
        return G.state;
      })()`);
    }
    async function reseat(levelId, x, y, z) {
      return cdp.eval(`(() => {
        const g = window.__game; const G = g.G;
        if (G.state === 'over' || G.state === 'won') {
          g.save.unlockedWorld = 6; g.persist();
          g.startGameAtWorld(6);
        }
        G.levelId = ${JSON.stringify(levelId)};
        G.pos.set(${x}, ${y}, ${z}); G.vel.set(0, 0, 0); G.hearts = 3;
        g.runes.forEach(function (r) { if (r.levelId === ${JSON.stringify(levelId)}) g.lightRune(r); });
        var _lv = g.w6LevelById(${JSON.stringify(levelId)});
        var _teach = document.getElementById('teach'); if (_teach) _teach.style.opacity = 0;
        var _obj = document.getElementById('objective');
        if (_obj && _lv) _obj.textContent = 'World 6 — ' + _lv.name + ': collect ' + _lv.fishRequired + ' fish, then reach the goal · 🐟 0/' + _lv.fishRequired;
        var _ft = document.getElementById('fishTarget');
        if (_ft && _lv) _ft.textContent = ' / ' + _lv.fishRequired + ' in this level';
        G.state = 'paused';
        return G.state;
      })()`);
    }
    for (const [levelId, view, x, y, z, note] of VIEWS) {
      try {
        await placeFresh(levelId, x, y, z);
        // let the camera settle on the new position + the software
        // renderer catch up at 1080p (paused: the penguin cannot drift)
        await sleep(6000);
        await reseat(levelId, x, y, z);
        await sleep(500);
        const p = await cdp.shot(`shot-w6-${levelId}-${view}.png`);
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
  fs.writeFileSync(path.join(EVIDENCE, 'shot-w6.json'), JSON.stringify(out, null, 2));
  console.log('\nSHOT-W6: ' + out.shots.length + '/' + VIEWS.length + ' shots' + (out.pass ? ' PASS' : ' FAIL'));
  process.exitCode = out.pass ? 0 : 1;
}
main().catch((e) => { console.error('SHOT-W6 ERROR:', e); process.exitCode = 1; });
