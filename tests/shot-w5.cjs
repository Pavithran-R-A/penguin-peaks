'use strict';
/**
 * WS-W5 — World 5 screenshot set (LEVEL_VALIDATION_PLAN §F, F7).
 *
 * Captures 4 viewpoints per World 5 level (entry / mid / goal / secret)
 * at 1080p from the shipping Electron build, for the §7 visual
 * checklist. This is a RENDER check, not a playthrough: the penguin is
 * positioned via window.__game for framing only (the task allows
 * __game positioning for framing), and the game is started via its own
 * startGameAtWorld(5) after unlocking World 5 in the save. No
 * completion, fish, or win state is claimed from these shots.
 *
 * Usage: node tests/shot-w5.cjs [--port 9252] [--display :112]
 * Output: tests/evidence/shot-w5-<level>-<view>.png (1920x1080)
 *   + tests/evidence/shot-w5.json (viewpoint list + capture log)
 *
 * Xvfb display :112 / CDP port 9252 are OURS (shot-w4 uses :111 /
 * 9251, proof-live uses :110 / 9250 — never pkill, kill only our own
 * PIDs).
 *
 * W5 difference from shot-w4: the penguin is PAUSED immediately after
 * each placement (state='paused') so the wind cannot drift it off its
 * viewpoint during the 6 s camera settle — a standing penguin drifts
 * to the platform edge and stops, but that would still move it out of
 * frame. step() still runs while paused, so the camera keeps
 * converging and the renderer keeps presenting; only the
 * playing-gated physics freeze. There is no collapsing ice in W5, so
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
const PORT = Number(opt('--port', '9252'));
const DISPLAY = opt('--display', ':112');
const PROFILE = `/tmp/pp-shot-w5-profile`;

/* Viewpoints: [levelId, view, x, y, z, note]. The camera looks north
 * (-z) from behind the penguin, so each shot shows what lies ahead.
 * Each viewpoint sits ON its platform top. Mid viewpoints are placed
 * OFF the crab patrol lines (L1 mid at the alcove's east edge, L2 mid
 * 2.4u east of crab1's patrol extreme) so a crab does not overlap the
 * penguin in the frame. */
const VIEWS = [
  ['world5-level1-first-gust', 'entry', 0, 10.2, -270, 'spawn pad, wide safe bridge + windsock ahead'],
  ['world5-level1-first-gust', 'mid', 8.5, 10.4, -282, 'shelter alcove + lantern, crab patrol west'],
  ['world5-level1-first-gust', 'goal', 0, 12.4, -320, 'goal island, windmill + windsock'],
  ['world5-level1-first-gust', 'secret', -9, 14.9, -322, 'secret ledge behind the windmill'],
  ['world5-level2-shelter-run', 'entry', 0, 12.4, -318, 'spawn pad, shelter platform ahead'],
  ['world5-level2-shelter-run', 'mid', -3, 12.8, -336, 'shelter platform + lantern, crab patrol west'],
  ['world5-level2-shelter-run', 'goal', 0, 13.8, -388, 'goal island, windsock + shelter'],
  ['world5-level2-shelter-run', 'secret', -5, 16.6, -374, 'updraft ledge, high fish'],
  ['world5-level3-whiteout-pass', 'entry', 0, 13.8, -386, 'spawn pad, first gust bridge ahead'],
  ['world5-level3-whiteout-pass', 'mid', 0, 14.8, -427, 'shelter checkpoint platform + lantern, crab west'],
  ['world5-level3-whiteout-pass', 'goal', 0, 16.0, -459, 'hut island, windmill hut landmark'],
  ['world5-level3-whiteout-pass', 'secret', 9, 18.5, -461, 'hut ledge behind the windmill hut'],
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
      g.save.unlockedWorld = 5; g.persist(); g.renderLevelSelect();
      g.startGameAtWorld(5);
      return g.G.state + ' level=' + g.G.levelId + ' music=' + g.G.musicTrack;
    })()`);
    console.log('started:', started);
    if (typeof started !== 'string' || !started.startsWith('playing')) throw new Error('game did not start: ' + started);
    // let the first frames render
    await sleep(8000);
    /* placeFresh() restarts World 5 (startGameAtWorld calls resetGame:
       overlays closed, 3 hearts) and then teleports the penguin onto
       the viewpoint, freezing the sim immediately (state='paused') so
       the wind cannot drift it during the 6 s camera settle. reseat()
       re-seats the penguin on the viewpoint 0.5 s before the capture
       (same position — a no-op unless something moved it) and restores
       3 hearts. */
    async function placeFresh(levelId, x, y, z) {
      return cdp.eval(`(() => {
        const g = window.__game; const G = g.G;
        g.save.unlockedWorld = 5; g.persist(); g.renderLevelSelect();
        g.startGameAtWorld(5);
        G.levelId = ${JSON.stringify(levelId)};
        G.pos.set(${x}, ${y}, ${z}); G.vel.set(0, 0, 0);
        /* The L1 teach toast re-fires on every startGameAtWorld(5)
           restart and would cover the centre of every shot; hide it
           via the DOM (hideTeach/updateHUD are NOT on window.__game,
           so call them through the elements they write). Refresh the
           objective + fish-target lines so they name the shot level,
           not the L1 label startGameAtWorld just wrote. */
        var _lv = g.w5LevelById(${JSON.stringify(levelId)});
        var _teach = document.getElementById('teach'); if (_teach) _teach.style.opacity = 0;
        var _obj = document.getElementById('objective');
        if (_obj && _lv) _obj.textContent = 'World 5 — ' + _lv.name + ': collect ' + _lv.fishRequired + ' fish, then reach the goal · 🐟 0/' + _lv.fishRequired;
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
          g.save.unlockedWorld = 5; g.persist();
          g.startGameAtWorld(5);
        }
        G.levelId = ${JSON.stringify(levelId)};
        G.pos.set(${x}, ${y}, ${z}); G.vel.set(0, 0, 0); G.hearts = 3;
        var _lv = g.w5LevelById(${JSON.stringify(levelId)});
        var _teach = document.getElementById('teach'); if (_teach) _teach.style.opacity = 0;
        var _obj = document.getElementById('objective');
        if (_obj && _lv) _obj.textContent = 'World 5 — ' + _lv.name + ': collect ' + _lv.fishRequired + ' fish, then reach the goal · 🐟 0/' + _lv.fishRequired;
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
        const p = await cdp.shot(`shot-w5-${levelId}-${view}.png`);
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
  fs.writeFileSync(path.join(EVIDENCE, 'shot-w5.json'), JSON.stringify(out, null, 2));
  console.log('\nSHOT-W5: ' + out.shots.length + '/' + VIEWS.length + ' shots' + (out.pass ? ' PASS' : ' FAIL'));
  process.exitCode = out.pass ? 0 : 1;
}
main().catch((e) => { console.error('SHOT-W5 ERROR:', e); process.exitCode = 1; });
