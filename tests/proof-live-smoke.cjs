'use strict';
/**
 * System 2 smoke test: launch the REAL Electron app under our own Xvfb
 * (:110) + CDP port 9250, measure the game-time rate, click Start with a
 * real mouse event, walk north with real key events, screenshot.
 * Usage: node tests/proof-live-smoke.cjs
 * Output: tests/evidence/proof-live-smoke.json + proof-live-smoke-*.png
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const ELECTRON = path.join(REPO, 'node_modules', '.bin', 'electron');
const PORT = 9250;
const DISPLAY = ':110';
const EVIDENCE = path.join(__dirname, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });
const PROFILE = '/tmp/pp-proof-live-smoke-profile';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method) this.events.push(msg);
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression, awaitPromise = false) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) throw new Error('page eval threw: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result.value;
  }
  async shot(name) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    const p = path.join(EVIDENCE, name);
    fs.writeFileSync(p, Buffer.from(r.data, 'base64'));
    return p;
  }
  async key(type, code, key, vk) {
    await this.send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: vk });
  }
  async click(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
}

let xvfbChild = null;
function startXvfb() {
  // Spawn (do NOT execFileSync — Xvfb is a daemon and never exits).
  try {
    xvfbChild = spawn('Xvfb', [DISPLAY, '-screen', '0', '1280x1024x24', '-nolisten', 'tcp'],
      { stdio: 'ignore', detached: true });
  } catch (e) { /* may already run */ }
}
function stopXvfb() {
  if (xvfbChild) { try { process.kill(-xvfbChild.pid, 'SIGKILL'); } catch (e) { try { xvfbChild.kill('SIGKILL'); } catch (e2) {} } }
}
async function launchElectron() {
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const child = spawn(ELECTRON, ['.', `--remote-debugging-port=${PORT}`, '--no-sandbox'], {
    cwd: REPO, detached: true, stdio: 'ignore',
    env: { ...process.env, DISPLAY, PP_WIDTH: '640', PP_HEIGHT: '400', PP_SOFTWARE_RENDERING: '1', PP_TEST_USER_DATA: PROFILE, ELECTRON_DISABLE_SANDBOX: '1' },
  });
  let page = null;
  for (let i = 0; i < 120; i++) {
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
  await cdp.send('Log.enable');
  await sleep(2000);
  return { child, cdp };
}
function stopElectron(child) {
  try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { try { child.kill('SIGKILL'); } catch (e2) {} }
}
function pageErrors(cdp) {
  return cdp.events.filter((e) =>
    (e.method === 'Runtime.exceptionThrown') ||
    (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
    (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'));
}

(async () => {
  startXvfb();
  await sleep(1000);
  const { child, cdp } = await launchElectron();
  const out = { display: DISPLAY, port: PORT, errors: [] };
  try {
    out.title = await cdp.eval('document.title');
    out.hasGame = await cdp.eval('!!window.__game');
    await cdp.shot('proof-live-smoke-start.png');
    // Measure game-time rate over 10 s real (game not started yet: G.time
    // only advances while playing, so measure rAF rate instead).
    out.raf = await cdp.eval(`new Promise(res => { let n = 0; const t0 = performance.now();
      (function f() { n++; if (performance.now() - t0 < 5000) requestAnimationFrame(f);
        else res({ frames: n, fps: +(n / 5).toFixed(2) }); })(); })`, true);
    // Click Start with a REAL mouse event at the button's centre.
    const btn = await cdp.eval(`(() => { const b = document.getElementById('startBtn').getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2, visible: b.bottom <= innerHeight && b.top >= 0 }; })()`);
    out.startBtn = btn;
    await cdp.click(Math.round(btn.x), Math.round(btn.y));
    await sleep(1000);
    out.stateAfterStart = await cdp.eval('window.__game.G.state');
    // Measure game-time rate while playing (10 s real).
    const t0 = await cdp.eval('window.__game.G.time');
    const wall0 = Date.now();
    await cdp.key('keyDown', 'KeyW', 'w', 87);
    await sleep(10000);
    const t1 = await cdp.eval('window.__game.G.time');
    const wall1 = Date.now();
    out.gameTimeRate = +(((t1 - t0) / ((wall1 - wall0) / 1000)).toFixed(3));
    out.gameTimeAdvanced = +(t1 - t0).toFixed(2);
    out.afterWalk = await cdp.eval(`(() => { const G = window.__game.G;
      return { state: G.state, pos: [+G.pos.x.toFixed(2), +G.pos.y.toFixed(2), +G.pos.z.toFixed(2)],
        fish: G.fish, hearts: G.hearts, time: +G.time.toFixed(1), speed: +Math.hypot(G.vel.x, G.vel.z).toFixed(2) }; })()`);
    await cdp.shot('proof-live-smoke-walk.png');
    await cdp.key('keyUp', 'KeyW', 'w', 87);
    out.errors = pageErrors(cdp).map((e) => JSON.stringify(e.params).slice(0, 300));
  } finally {
    stopElectron(child);
    stopXvfb();
    await sleep(1000);
  }
  fs.writeFileSync(path.join(EVIDENCE, 'proof-live-smoke.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  process.exitCode = out.errors.length ? 1 : 0;
})().catch((e) => { console.error('SMOKE FAILED:', e); process.exit(1); });
