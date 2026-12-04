'use strict';
/* PP-32 (WS-A, Low) — Renderer init failure has no user-facing
 * recovery path.
 * `new THREE.WebGLRenderer(...)` (app/index.html:265) is unguarded: if
 * WebGL context creation fails (no GPU, driver block, SwiftShader
 * unavailable), the only feedback is window.onerror's raw exception
 * string in #errBox ("Error: ... (line N)") — no explanation, no
 * guidance (update drivers / relaunch with software rendering), no
 * retry control, and window.__game never exists. A player on a GPU-less
 * machine gets a cryptic error and a blank page.
 * This test runs the real inline script in a vm with a throwing
 * WebGLRenderer, then invokes the registered window.onerror handler the
 * way a browser would for a script error, and checks the message.
 * Run: node tests/test-pp32.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const vm = require('vm');
const path = require('path');
const { extractInlineScript } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-32 — WebGL init failure has no guidance or retry');

function runWithThrowingRenderer() {
  const script = extractInlineScript(path.join(__dirname, '..', 'app', 'index.html'));
  function makeEl() {
    return {
      style: {}, textContent: '', innerHTML: '', value: '',
      classList: { add() {}, remove() {}, contains() { return true; }, toggle() {} },
      addEventListener() {}, removeEventListener() {}, appendChild(c) { return c; },
      setAttribute() {}, getAttribute() { return null; }, focus() {}, click() {},
      getContext() { return new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }); },
    };
  }
  const els = {};
  const sandbox = {
    console,
    document: {
      hidden: false,
      getElementById(id) { return (els[id] = els[id] || makeEl()); },
      createElement() { return makeEl(); },
      querySelectorAll() { return []; },
      addEventListener() {}, removeEventListener() {},
      body: makeEl(),
    },
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    navigator: { getGamepads: () => [], userAgent: 'node' },
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    setTimeout, clearTimeout, setInterval, clearInterval,
    performance: { now: () => 0 },
    requestAnimationFrame() { return 0; },
    THREE: {
      // NB: a plain function expression, not a method shorthand — the
      // game calls `new THREE.WebGLRenderer(...)`, and method-shorthand
      // functions are not constructable.
      WebGLRenderer: function () { throw new Error('WebGL unavailable (simulated)'); },
    },
    Math,
  };
  sandbox.window = sandbox;
  sandbox.addEventListener = function () {};
  sandbox.removeEventListener = function () {};
  vm.createContext(sandbox);
  let threw = null;
  try { vm.runInContext(script, sandbox, { filename: 'app/index.html' }); }
  catch (e) { threw = e; }
  // A browser routes a synchronous script error through window.onerror.
  if (typeof sandbox.onerror === 'function' && threw) sandbox.onerror(threw.message, 'app/index.html', 265);
  return { threw, errBoxText: els.errBox ? els.errBox.textContent : '', game: sandbox.__game };
}

check('a WebGL failure tells the player what to do (not just a raw exception)', () => {
  const r = runWithThrowingRenderer();
  assert.ok(r.threw, 'setup failed: the script did not throw with a throwing WebGLRenderer');
  assert.ok(!r.threw || r.errBoxText.length > 0, 'setup failed: no error was shown at all');
  assert.ok(/try|retry|driver|update|software rendering|restart/i.test(r.errBoxText),
    'failure message gives no actionable guidance: "' + r.errBoxText + '"');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
