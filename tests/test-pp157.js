'use strict';
/* PP-157 (Medium) — Fixed CDP port lets two concurrent suites
 * cross-drive each other's packaged app (REAUDIT-B F-08, WS-FIX9).
 *
 * REPRODUCTION (base 9904a5b, both re-audits 2026-12-08): two full
 * suites running in parallel both failed pp134 only (139/140) with
 * complementary signatures — one saw `__game` already present on a
 * "cold boot" (the other instance had injected the hook and reloaded)
 * and a null startBtn (already clicked by the other runner); the
 * other saw "G.time stayed at 0.5" / "Space jump maxVy 0" (its inputs
 * went to an app in the wrong state). Standalone pp134 re-runs passed
 * in both cases. Root cause: scripts/verify-package-launch.cjs:59
 * defaulted to fixed CDP port 9345 and tests/test-pp134.js passed no
 * port, so both runners shared one DevTools endpoint; the live check
 * (tests/live-electron-check.cjs) had the same class of bug on fixed
 * port 9224 (plus a fixed /tmp profile dir shared by concurrent runs).
 *
 * FIX: scripts/free-port.cjs picks a random free port per invocation
 * (bind port 0, use the assigned port); both launchers default to it
 * (an explicit port argument is still honoured); the launchers retry
 * once on a fresh port if the DevTools endpoint never opens (the
 * signature of a stolen port); the live check also suffixes its /tmp
 * profile dir with the process pid. tests/test-pp134.js picks one
 * random port per process and passes it through
 * scripts/verify-package.cjs to the launcher.
 *
 * This test proves the picker itself is concurrency-safe (two
 * processes picking + holding ports at the same time never collide)
 * and that no launcher in the pp134/live-check path still defaults
 * to a fixed port. A full two-pack concurrency run is pp134 itself
 * (two parallel suites); the picker test below is the cheap,
 * deterministic core of that proof.
 * Run: node tests/test-pp157.js
 */
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}
async function checkAsync(name, fn) {
  try { await fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

const repo = path.join(__dirname, '..');
const { pickFreePort } = require('../scripts/free-port.cjs');

console.log('PP-157 — one random free CDP port per launcher invocation (no cross-driving)');

(async () => {
  await checkAsync('ten sequential picks are all distinct, numeric and bindable', async () => {
    const ports = [];
    for (let i = 0; i < 10; i++) ports.push(await pickFreePort());
    assert.equal(new Set(ports).size, 10, 'picker repeated a port: ' + ports.join(','));
    for (const p of ports) {
      assert.ok(Number.isInteger(p) && p > 1024 && p < 65536, 'picker returned an out-of-range port: ' + p);
    }
  });

  await checkAsync('two processes picking + holding ports concurrently never collide', async () => {
    /* Each child picks a port, binds it, holds it for 2 s and prints
       it. If the picker ever handed the same port to both, the second
       bind fails with EADDRINUSE and the child exits 1. */
    const helper = `const { pickFreePort } = require(${JSON.stringify(path.join(repo, 'scripts', 'free-port.cjs'))});` +
      `(async () => { const p = await pickFreePort(); const s = require('net').createServer();` +
      ` s.on('error', (e) => { console.error('BIND FAILED ' + p + ' ' + e.code); process.exit(1); });` +
      ` s.listen(p, '127.0.0.1', () => { console.log('HELD ' + p); setTimeout(() => process.exit(0), 2000); }); })();`;
    const run = () => spawnSync('node', ['-e', helper], { encoding: 'utf8' });
    const a = run();
    // Run both "concurrently": spawnSync is blocking, so overlap is
    // simulated by starting the second child while the first holds —
    // instead, launch both with spawn and await them together.
    const { spawn } = require('node:child_process');
    const held = await new Promise((resolve, reject) => {
      const kids = [spawn('node', ['-e', helper]), spawn('node', ['-e', helper])];
      const outs = ['', ''];
      kids.forEach((k, i) => {
        k.stdout.on('data', (d) => { outs[i] += d; });
        k.stderr.on('data', (d) => { outs[i] += d; });
      });
      let done = 0;
      kids.forEach((k) => k.on('close', (code) => {
        if (code !== 0) reject(new Error('concurrent picker child exited ' + code + ': ' + outs.join('|')));
        if (++done === 2) resolve(outs);
      }));
    });
    assert.ok(!/BIND FAILED/.test(held.join('|')), 'concurrent picks collided: ' + held.join('|'));
    const ports = held.join(' ').match(/HELD (\d+)/g).map((s) => s.split(' ')[1]);
    assert.equal(ports.length, 2, 'expected two HELD ports, got: ' + held.join('|'));
    assert.notEqual(ports[0], ports[1], 'concurrent picks returned the same port: ' + ports.join(','));
    console.log('    concurrent picks held distinct ports ' + ports.join(' and '));
    void a;
  });

  check('no launcher in the pp134 / live-check path defaults to a fixed CDP port', () => {
    const launch = fs.readFileSync(path.join(repo, 'scripts', 'verify-package-launch.cjs'), 'utf8');
    assert.ok(!/\|\|\s*['"]9345['"]/.test(launch), 'verify-package-launch.cjs still defaults to fixed port 9345');
    assert.ok(/pickFreePort/.test(launch), 'verify-package-launch.cjs does not use pickFreePort');
    const live = fs.readFileSync(path.join(__dirname, 'live-electron-check.cjs'), 'utf8');
    assert.ok(!/const PORT = 9224/.test(live), 'live-electron-check.cjs still defaults to fixed port 9224');
    assert.ok(/pickFreePort/.test(live), 'live-electron-check.cjs does not use pickFreePort');
    const verifier = fs.readFileSync(path.join(repo, 'scripts', 'verify-package.cjs'), 'utf8');
    assert.ok(!/9345/.test(verifier), 'verify-package.cjs still references the fixed port 9345');
    const pp134 = fs.readFileSync(path.join(__dirname, 'test-pp134.js'), 'utf8');
    assert.ok(/pickFreePort/.test(pp134), 'test-pp134.js does not pick its own port per invocation');
  });

  check('the live check no longer shares one /tmp profile dir between concurrent runs', () => {
    const live = fs.readFileSync(path.join(__dirname, 'live-electron-check.cjs'), 'utf8');
    assert.ok(!/pp-electron-profile-m2-\$\{w\}x\$\{h\}`/.test(live) ||
      /process\.pid/.test(live), 'live-electron-check.cjs profile dir is not per-process');
    assert.ok(/process\.pid/.test(live), 'live-electron-check.cjs profile dir carries no per-process suffix');
  });

  if (failures) { console.log('\n' + failures + ' check(s) FAILED'); process.exit(1); }
  console.log('\nALL PP-157 CHECKS PASSED');
})().catch((e) => { console.log('  FAIL harness error: ' + (e && e.stack || e)); process.exit(1); });
