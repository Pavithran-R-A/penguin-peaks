'use strict';
/* WS-A Phase A evidence for PP-18 (incomplete mute).
 * The ambient wind loop's gain ignores the mute flag at BOTH sites that
 * set it: startWind() (app/index.html:218) and applySettings()
 * (app/index.html:1029) both compute 0.05*musicVol with no muted factor,
 * so toggling "Mute all audio" leaves the wind audible. tone()/music are
 * correctly gated; only the wind loop escapes the mute.
 * The harness has no AudioContext, so a minimal fake one is injected
 * into the sandbox (window.AudioContext is read at call time by audio()).
 * Run: node tests/test-pp18-evidence.js — EXPECTED: FAIL on current source.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-18 evidence — incomplete mute (wind loop)');

function fakeAudioContext(gains) {
  function FakeAC() {
    return {
      sampleRate: 44100, currentTime: 0, state: 'running', destination: {},
      resume() {},
      createBuffer(ch, len) { return { getChannelData() { return new Float32Array(len); } }; },
      createBufferSource() { return { buffer: null, loop: false, connect() {}, start() {} }; },
      createBiquadFilter() { return { type: '', frequency: { value: 0 }, connect() {} }; },
      createGain() { const g = { gain: { value: 0 }, connect() {} }; gains.push(g); return g; },
      createOscillator() {
        return { type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} };
      },
    };
  }
  return FakeAC;
}

check('muting silences the ambient wind loop', () => {
  const h = loadGame();
  const gains = [];
  h.sandbox.AudioContext = fakeAudioContext(gains);
  h.keyDown('Space'); // first gesture: audio() creates the context + wind loop
  assert.ok(gains.length >= 1, 'setup failed: wind gain was never created');
  const windGain = gains[0];
  assert.ok(windGain.gain.value > 0, 'setup failed: wind gain is 0 before muting (got ' + windGain.gain.value + ')');
  h.game.save.settings.muted = true;
  h.game.applySettings();
  assert.equal(windGain.gain.value, 0, 'wind still audible after mute-all (gain=' + windGain.gain.value + ', expected 0)');
});

check('unmuting restores the wind loop', () => {
  const h = loadGame();
  const gains = [];
  h.sandbox.AudioContext = fakeAudioContext(gains);
  h.keyDown('Space');
  h.game.save.settings.muted = true;
  h.game.applySettings();
  h.game.save.settings.muted = false;
  h.game.applySettings();
  assert.ok(gains[0].gain.value > 0, 'wind did not come back after unmuting (gain=' + gains[0].gain.value + ')');
});

console.log(failures ? `\n${failures} FAILURES (defect reproduced)` : '\nALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
