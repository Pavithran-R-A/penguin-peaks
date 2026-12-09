'use strict';
/**
 * WS-STORE — one-off retake of store screenshot 04.
 *
 * The first capture of 04-world4-crystal-caverns.png framed the penguin
 * directly behind a foreground crystal (the (0, 5.6, -437) viewpoint
 * sits on the crystal arch's sightline), so the penguin was hidden.
 * This script re-captures the same world/level from an east-offset
 * viewpoint (2.5, 5.6, -437) and updates capture-log.json in place.
 * Same framing rules as scripts/capture-store-screenshots.cjs.
 *
 * Usage: node scripts/retake-store-shot04.cjs
 */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const ELECTRON = path.join(REPO, 'node_modules', '.bin', 'electron');
const OUT = path.join(REPO, 'docs', 'release', 'steam', 'screenshots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 9253;
const DISPLAY = ':113';
const PROFILE = path.join(os.tmpdir(), 'pp-store-shot04-profile');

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
    if (r.exceptionDetails) throw new Error('page eval threw: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result.value;
  }
  async shot(name) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    const p = path.join(OUT, name);
    fs.writeFileSync(p, Buffer.from(r.data, 'base64'));
    return p;
  }
}

let xvfbChild = null;
async function main() {
  try { xvfbChild = spawn('Xvfb', [DISPLAY, '-screen', '0', '1280x720x24', '-nolisten', 'tcp'], { stdio: 'ignore', detached: true }); } catch (e) { /* may already run */ }
  await sleep(1500);
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const child = spawn(ELECTRON, ['.', `--remote-debugging-port=${PORT}`, '--no-sandbox'], {
    cwd: REPO, detached: true, stdio: 'ignore',
    env: { ...process.env, DISPLAY, PP_WIDTH: '1280', PP_HEIGHT: '720', PP_SOFTWARE_RENDERING: '1', PP_TEST_USER_DATA: PROFILE, ELECTRON_DISABLE_SANDBOX: '1' },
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
    let hasGame = false;
    for (let i = 0; i < 120; i++) {
      try { hasGame = await cdp.eval(`!!(window.__game && window.__game.G)`); if (hasGame) break; } catch (e) { /* not ready */ }
      await sleep(500);
    }
    if (!hasGame) throw new Error('window.__game never appeared');
    await sleep(2000);
    await cdp.eval(`(() => {
      const g = window.__game; const G = g.G;
      g.save.unlockedWorld = 4; g.persist(); g.renderLevelSelect();
      g.startGameAtWorld(4);
      G.levelId = 'world4-level1';
      G.pos.set(2.5, 5.6, -437); G.vel.set(0, 0, 0); G.hearts = 3;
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
      G.levelId = 'world4-level1';
      G.pos.set(2.5, 5.6, -437); G.vel.set(0, 0, 0); G.hearts = 3;
      return G.state;
    })()`);
    await cdp.eval(`window.__game.G.state='paused';`);
    await sleep(3000);
    const p = await cdp.shot('04-world4-crystal-caverns.png');
    const size = fs.statSync(p).size;
    console.log('retake 04-world4-crystal-caverns.png', size, 'bytes');
    const logPath = path.join(OUT, 'capture-log.json');
    const log = JSON.parse(fs.readFileSync(logPath, 'utf8'));
    log.shots = log.shots.map((s) => s.file === '04-world4-crystal-caverns.png'
      ? { file: s.file, bytes: size, what: 'World 4 (Crystal Caverns): slippery ice platforms and crystal formations — RETAKE 2026-12-08, east-offset viewpoint (2.5, 5.6, -437); first take hid the penguin behind a foreground crystal', levelId: 'world4-level1' }
      : s);
    log.retake04 = { generatedAt: new Date().toISOString(), reason: 'first take hid the penguin behind a foreground crystal', viewpoint: [2.5, 5.6, -437] };
    fs.writeFileSync(logPath, JSON.stringify(log, null, 2) + '\n');
    cdp.eval(`window.close()`).catch(() => {});
    for (let i = 0; i < 40; i++) { if (exited) break; await sleep(500); }
    console.log(exited ? 'RETAKE PASSED' : 'RETAKE WARNING: process did not exit on its own');
    process.exit(exited ? 0 : 1);
  } finally {
    try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { try { child.kill('SIGKILL'); } catch (e2) {} }
    if (xvfbChild) { try { process.kill(-xvfbChild.pid, 'SIGKILL'); } catch (e) { try { xvfbChild.kill('SIGKILL'); } catch (e2) {} } }
    try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { /* best effort */ }
  }
}
main().catch((e) => { console.error('RETAKE ERROR: ' + (e && e.stack || e)); process.exit(2); });
