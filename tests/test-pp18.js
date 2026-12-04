'use strict';
/* PP-18 — incomplete mute (WS-A pin: startWind() and applySettings()
 * both set wind gain to 0.05*musicVol with no muted factor; after
 * mute-all the gain stays 0.04. tone()/music are correctly gated —
 * only the wind loop escapes).
 * Repair: one effective-wind-gain rule (muted ? 0 : 0.05*musicVol) used
 * both where the wind loop starts and where settings are applied, so
 * mute silences existing AND future wind immediately.
 */
const assert = require('node:assert/strict');
const { loadGame } = require('./harness');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log('  PASS ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + ': ' + e.message); }
}

console.log('PP-18 incomplete mute (ambient wind)');

/* Minimal fake AudioContext: enough for audio()/startWind() to run and
 * expose the wind gain the game sets. */
class FakeGain {
  constructor() { this.gain = { value: 0 }; }
  connect() {}
}
class FakeAudioContext {
  constructor() {
    this.sampleRate = 44100;
    this.currentTime = 0;
    this.state = 'running';
    this.destination = {};
    this.gains = [];
  }
  createBuffer(_ch, len) { return { getChannelData: () => new Float32Array(len) }; }
  createBufferSource() { return { buffer: null, loop: false, connect() {}, start() {} }; }
  createBiquadFilter() { return { type: '', frequency: { value: 0 }, connect() {} }; }
  createGain() { const g = new FakeGain(); this.gains.push(g); return g; }
  resume() {}
}

function startAudio(h) {
  h.keyDown('Space'); // jump binding triggers audio() (first gesture)
  h.runFrames(2, 1 / 60);
}

check('wind gain follows music volume while unmuted', () => {
  const h = loadGame({ audioContext: FakeAudioContext });
  h.game.startGame();
  startAudio(h);
  assert.notEqual(h.game.windGainValue, null, 'wind loop never started (no AudioContext?)');
  assert.ok(Math.abs(h.game.windGainValue - 0.05 * 0.8) < 1e-9,
    'wind gain is ' + h.game.windGainValue + ', expected 0.04 at musicVol 0.8');
});

check('mute-all silences the existing wind loop immediately', () => {
  const h = loadGame({ audioContext: FakeAudioContext });
  h.game.startGame();
  startAudio(h);
  assert.ok(h.game.windGainValue > 0, 'setup failed: wind was not audible');
  h.game.settings.muted = true;
  h.game.applySettings();
  assert.equal(h.game.windGainValue, 0, 'wind still audible after mute-all (gain=' + h.game.windGainValue + ')');
});

check('muting before the first gesture keeps the wind silent from the start', () => {
  const h = loadGame({ audioContext: FakeAudioContext });
  h.game.settings.muted = true;
  h.game.startGame();
  startAudio(h);
  assert.equal(h.game.windGainValue, 0, 'wind started audible while muted (gain=' + h.game.windGainValue + ')');
});

check('unmuting restores the wind at the current music volume', () => {
  const h = loadGame({ audioContext: FakeAudioContext });
  h.game.startGame();
  startAudio(h);
  h.game.settings.muted = true;
  h.game.applySettings();
  assert.equal(h.game.windGainValue, 0);
  h.game.settings.muted = false;
  h.game.settings.musicVol = 0.5;
  h.game.applySettings();
  assert.ok(Math.abs(h.game.windGainValue - 0.025) < 1e-9,
    'wind did not return at musicVol 0.5 (gain=' + h.game.windGainValue + ')');
});

check('musicVol 0 silences the wind even without mute', () => {
  const h = loadGame({ audioContext: FakeAudioContext });
  h.game.settings.musicVol = 0;
  h.game.startGame();
  startAudio(h);
  assert.equal(h.game.windGainValue, 0, 'wind audible with musicVol 0');
});

if (failures) { console.log(`PP-18: ${failures} FAILURE(S) — defect reproduced on baseline`); process.exitCode = 1; }
else console.log('PP-18: ALL PASS');
