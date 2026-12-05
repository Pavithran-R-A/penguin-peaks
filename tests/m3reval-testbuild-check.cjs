'use strict';
/* WS-M3REVAL follow-up: positive control for PP-26 — re-check the
 * test-build flag injection alone, with polling until the page boots
 * (the first attempt's 6 s fixed sleep was too short after reload).
 * Run: node tests/m3reval-testbuild-check.cjs
 * Output: tests/evidence/m3reval-testbuild-check.json
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const ELECTRON = path.join(REPO, 'node_modules', '.bin', 'electron');
const EVIDENCE = path.join(__dirname, 'evidence');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0; this.pending = new Map(); this.events = [];
    this.ready = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      } else if (msg.method) this.events.push(msg);
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => { this.pending.set(id, { res, rej }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error('page eval threw: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result.value;
  }
}

async function main() {
  const PORT = 9228;
  const profile = '/tmp/m3reval-profile-testbuild';
  fs.rmSync(profile, { recursive: true, force: true });
  const child = spawn('xvfb-run', ['-a', ELECTRON, '.', `--remote-debugging-port=${PORT}`, '--no-sandbox'], {
    cwd: REPO,
    env: { ...process.env, PP_SOFTWARE_RENDERING: '1', PP_TEST_USER_DATA: profile },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d; });
  const out = { date: new Date().toISOString(), attempts: [] };
  const deadline = Date.now() + 90000;
  let list = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      list = await res.json();
      if (list && list.find((t) => t.type === 'page')) break;
    } catch (e) { /* not up yet */ }
    await sleep(500);
  }
  const page = list.find((t) => t.type === 'page');
  const cdp = new CDP(page.webSocketDebuggerUrl);
  await cdp.ready;
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__PP_TEST_BUILD__=true;' });
  await cdp.send('Page.reload', { ignoreCache: true });
  // Poll until the game canvas exists (max 60 s after reload).
  let booted = false;
  for (let i = 0; i < 30; i++) {
    await sleep(2000);
    try {
      const canvas = await cdp.eval('!!document.querySelector("canvas")');
      out.attempts.push({ t: i * 2 + 2, canvas });
      if (canvas) { booted = true; break; }
    } catch (e) { out.attempts.push({ t: i * 2 + 2, error: String(e).slice(0, 120) }); }
  }
  out.booted = booted;
  if (booted) {
    out.gameHookType = await cdp.eval('typeof window.__game');
    out.hookHasWinGame = await cdp.eval('typeof window.__game === "object" && typeof window.__game.winGame');
    out.hookHasG = await cdp.eval('typeof window.__game === "object" && typeof window.__game.G');
    out.titleVisible = await cdp.eval(`!document.getElementById('startScreen').classList.contains('hidden')`);
  }
  out.consoleErrors = cdp.events.filter((e) => e.method === 'Runtime.exceptionThrown').map((e) => (e.params.exceptionDetails && e.params.exceptionDetails.text) || '?');
  out.mainStderr = stderr.slice(0, 1000);
  fs.writeFileSync(path.join(EVIDENCE, 'm3reval-testbuild-check.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  child.kill('SIGKILL');
}

main().catch((e) => { console.error('CHECK FAILED:', e); process.exit(1); });
