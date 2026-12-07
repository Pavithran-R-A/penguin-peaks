'use strict';
/**
 * Penguin Peaks — input abstraction (Phase C prototype).
 *
 * Extracted from the input handling that today lives inline in
 * app/index.html (lines ~1004-1132, 1374-1500): keyboard codes, touch
 * buttons and gamepad buttons are three PHYSICAL sources for the same
 * LOGICAL actions. This module owns that merge, and nothing else — it
 * knows no DOM, no THREE, no game state — so it is unit-testable in Node
 * and reusable by the menu system (PP-22 controller navigation) as well
 * as by gameplay.
 *
 * Rules it enforces (each is a regression in the existing suite):
 *  - PP-03: releasing one alias (W) must not clear a direction another
 *    alias (ArrowUp) still holds. Sources are tracked independently and
 *    the logical action is the OR of all sources.
 *  - PP-15: focus loss clears EVERY held source, so no key can stick.
 *  - PP-16: rebinding rejects duplicate bindings and reserved keys, and
 *    defaults can always be restored.
 *  - PP-20/21: jump/dash are EDGE actions (press queues, sim consumes);
 *    slide is a LEVEL action (held). Touch uses the same press/hold/
 *    release semantics as keyboard, so variable-height jump works on
 *    every device.
 *  - PP-108: the code map is built from supported actions only — unknown
 *    actions, non-array values, reserved codes and duplicate codes can
 *    never throw in _buildCodeMap or silently shadow a real action.
 *  - PP-112: a pad button still held across a disconnect re-asserts its
 *    level on reconnect without a fresh edge; a level (re-)asserted
 *    while the game is not playing is dropped (and suppressed until
 *    release) by a resume.
 *
 * The game will adopt this module in migration Step 2 (ARCHITECTURE.md
 * §4) by replacing recomputeKeys()/activeCodes/touchHeld/gamepadHeld
 * with one InputState instance; the public behaviour (keys object shape,
 * window.__game._input in test builds) is preserved.
 */

var ACTIONS = ['forward', 'back', 'left', 'right', 'jump', 'dash', 'slide'];
var DIRECTIONS = ['forward', 'back', 'left', 'right'];
// Codes the game reserves for UI / browser function; rebinding onto them
// would make navigation or gameplay unusable (PP-16). PP-108: the
// game's fixed UI keys (Collection / Trophies / Restart / Settings +
// Enter) are reserved here too, so the module's code map and its
// rebind() enforce the same set the game's setBinding() does — a saved
// binding that puts jump on KeyR can never reach the map. Escape is
// deliberately NOT in the UI set: the pause binding legitimately uses
// it (and rebind() already refuses it as a browser key).
var RESERVED_CODES = ['Escape', 'F5', 'F11', 'F12', 'Tab', 'KeyC', 'KeyT', 'KeyR', 'KeyO', 'Enter'];

function defaultBindings() {
  return {
    forward: ['KeyW', 'ArrowUp'],
    back: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    jump: ['Space'],
    dash: ['ShiftLeft', 'ShiftRight', 'KeyK'],
    slide: ['KeyX']
  };
}

function InputState(bindings) {
  this.bindings = bindings ? JSON.parse(JSON.stringify(bindings)) : defaultBindings();
  // Physical sources, tracked independently (PP-03).
  this.keyboardCodes = {};   // code -> true while the key is physically down
  this.touch = {};           // action -> true while a touch button is held
  this.gamepad = {};         // action -> true while a pad button/axis is held
  DIRECTIONS.forEach(function (d) { this.touch[d] = false; this.gamepad[d] = false; }, this);
  this.touch.jump = false; this.touch.dash = false; this.touch.slide = false;
  this.gamepad.jump = false; this.gamepad.dash = false; this.gamepad.slide = false;
  // Edge-action queues: set on press, consumed once by the simulation.
  this._jumpQueued = false;
  this._dashQueued = false;
  this.jumpHeld = false;     // held state, for variable-height jump (PP-21)
  // PP-112: pad-interruption bookkeeping. A gamepad is polled, not
  // edge-tracked, so after a disconnect/reconnect or a pause the polled
  // state is untrusted — a button still held is not a fresh press.
  // _padHeldAtDisconnect[action] is set when the pad vanishes while the
  // action was held: the re-assertion on reconnect sets the level but
  // queues no edge (no phantom jump). _padStaleWhilePaused[action] is
  // set when a level goes false->true while the game is not playing:
  // resumeGame() drops those levels and _padLevelSuppressed[action]
  // keeps them dropped until the control is observed released.
  this._padHeldAtDisconnect = {};
  this._padStaleWhilePaused = {};
  this._padLevelSuppressed = {};
  this._codeToAction = this._buildCodeMap();
}

InputState.prototype._buildCodeMap = function () {
  var map = {};
  var self = this;
  /* PP-108: the map is built from supported actions only, in canonical
     order — a binding table that reaches the constructor unsanitized
     (a hand-edited save, a future caller) must never throw here and
     must never silently shadow a real action:
     - unknown actions (not in ACTIONS) and non-array values are skipped;
     - reserved codes (RESERVED_CODES) are skipped — KeyR never becomes jump;
     - the FIRST action to claim a code keeps it: a duplicate code bound
       to two actions cannot unbind the earlier one (Space stays jump
       when dash also lists it).
     sanitize() (saveStore) applies the same rules at the load boundary
     and falls back to defaults, so a loaded table is clean by
     construction; this is the second layer, so a raw table can never
     fail the boot either. */
  ACTIONS.forEach(function (action) {
    var list = self.bindings[action];
    if (!Array.isArray(list)) return;
    list.forEach(function (code) {
      if (typeof code !== 'string') return;
      if (RESERVED_CODES.indexOf(code) >= 0) return;
      if (map[code] !== undefined) return; // first writer wins
      map[code] = action;
    });
  });
  return map;
};

/* ---- physical source events (called by DOM / gamepad polling) ---- */

InputState.prototype.keyDown = function (code) {
  if (this.keyboardCodes[code]) return; // OS key repeat: ignore, do not re-queue
  this.keyboardCodes[code] = true;
  var action = this._codeToAction[code];
  if (action === 'jump') { this._jumpQueued = true; this.jumpHeld = true; }
  if (action === 'dash') { this._dashQueued = true; }
};

InputState.prototype.keyUp = function (code) {
  delete this.keyboardCodes[code];
  if (this._codeToAction[code] === 'jump') {
    // jumpHeld is false only when NO jump source is still held (PP-21).
    this.jumpHeld = this._anyJumpSourceHeld();
  }
};

InputState.prototype._anyJumpSourceHeld = function () {
  var self = this;
  var held = this.bindings.jump.some(function (code) { return !!self.keyboardCodes[code]; });
  return held || this.touch.jump || this.gamepad.jump;
};

InputState.prototype.setTouch = function (action, held) {
  if (ACTIONS.indexOf(action) < 0) throw new Error('unknown action "' + action + '"');
  var was = !!this.touch[action];
  this.touch[action] = !!held;
  if (action === 'jump') {
    if (held && !was) this._jumpQueued = true;
    this.jumpHeld = this._anyJumpSourceHeld();
  }
  if (action === 'dash' && held && !was) this._dashQueued = true;
};

InputState.prototype.setGamepad = function (action, held, whilePaused) {
  if (ACTIONS.indexOf(action) < 0) throw new Error('unknown action "' + action + '"');
  /* PP-112: a level suppressed after a resume stays dropped until the
     control is observed released — only a release re-arms it, so a
     hold re-asserted behind a pause can never drive the game again
     without a fresh press. */
  if (this._padLevelSuppressed[action]) {
    if (!held) this._padLevelSuppressed[action] = false;
    this.gamepad[action] = false;
    this.jumpHeld = this._anyJumpSourceHeld();
    return;
  }
  var was = !!this.gamepad[action];
  this.gamepad[action] = !!held;
  if (action === 'jump') {
    /* PP-112: a jump level that goes false->true while the game is not
       playing was (re-)asserted behind a pause — resumeGame() drops it. */
    if (held && !was && whilePaused) this._padStaleWhilePaused[action] = true;
    /* A button still held across a disconnect re-asserts its level on
       reconnect but queues NO edge: the press predates the
       interruption, so it is not a fresh press (no phantom jump). */
    if (held && !was && this._padHeldAtDisconnect[action]) {
      this._padHeldAtDisconnect[action] = false;
      this.jumpHeld = this._anyJumpSourceHeld();
      return;
    }
    if (held && !was) this._jumpQueued = true;
    this.jumpHeld = this._anyJumpSourceHeld();
  }
  if (action === 'dash') {
    if (held && !was && whilePaused) this._padStaleWhilePaused[action] = true;
    if (held && !was && this._padHeldAtDisconnect[action]) {
      this._padHeldAtDisconnect[action] = false;
      return;
    }
    if (held && !was) this._dashQueued = true;
  }
  /* A level (direction/slide) re-asserted behind a pause is stale too. */
  if (held && !was && whilePaused) this._padStaleWhilePaused[action] = true;
  /* An observed release re-arms the action: the next press is fresh. */
  if (!held) this._padHeldAtDisconnect[action] = false;
};

/** PP-112: the pad vanished — drop every gamepad source (PP-86) and
 * remember which buttons were held, so a button still held on
 * reconnect re-asserts its level without a fresh edge. Idempotent:
 * with no pad connected the levels are already false. The queues are
 * the caller's job (the game drains them on the transition). */
InputState.prototype.clearGamepad = function () {
  var self = this;
  ACTIONS.forEach(function (a) {
    if (self.gamepad[a]) self._padHeldAtDisconnect[a] = true;
    self.gamepad[a] = false;
  });
  this.jumpHeld = this._anyJumpSourceHeld();
};

/** PP-112: drop every pad level that was (re-)asserted while the game
 * was not playing, and suppress it until the control is observed
 * released — a hold re-asserted behind a pause must not survive a
 * resume without a fresh press. Called by resumeGame(). Holds that
 * were live before the pause (never false->true behind it) are
 * untouched. */
InputState.prototype.clearStaleGamepadLevels = function () {
  var self = this;
  ACTIONS.forEach(function (a) {
    if (self._padStaleWhilePaused[a]) {
      self.gamepad[a] = false;
      self._padLevelSuppressed[a] = true;
      self._padStaleWhilePaused[a] = false;
    }
  });
  this.jumpHeld = this._anyJumpSourceHeld();
};

/** Focus loss / pause / overlay open: clear every held source (PP-15). */
InputState.prototype.clearAll = function () {
  this.keyboardCodes = {};
  var self = this;
  ACTIONS.forEach(function (a) { self.touch[a] = false; self.gamepad[a] = false; });
  this._jumpQueued = false;
  this._dashQueued = false;
  this.jumpHeld = false;
};

/* ---- logical actions (what the simulation reads, once per fixed step) ---- */

InputState.prototype.actions = function () {
  var self = this;
  var out = { forward: false, back: false, left: false, right: false, slide: false };
  DIRECTIONS.forEach(function (dir) {
    var kb = self.bindings[dir].some(function (code) { return !!self.keyboardCodes[code]; });
    out[dir] = kb || self.touch[dir] || self.gamepad[dir];
  });
  var slideKb = this.bindings.slide.some(function (code) { return !!this.keyboardCodes[code]; }, this);
  out.slide = slideKb || this.touch.slide || this.gamepad.slide;
  out.jumpHeld = this.jumpHeld;
  return out;
};

/** Consume a queued jump press (edge). Returns true once per press. */
InputState.prototype.consumeJump = function () {
  var q = this._jumpQueued; this._jumpQueued = false; return q;
};
InputState.prototype.consumeDash = function () {
  var q = this._dashQueued; this._dashQueued = false; return q;
};
InputState.prototype.hasQueuedJump = function () { return this._jumpQueued; };
InputState.prototype.hasQueuedDash = function () { return this._dashQueued; };

/* ---- rebinding (PP-16 / PP-17) ---- */

/**
 * Assign `code` to `action`. Returns { ok: true } or
 * { ok: false, reason } — the caller shows the reason and leaves the old
 * binding untouched. A code already bound to another action is rejected
 * (no silent duplicates); reserved codes are rejected outright.
 */
InputState.prototype.rebind = function (action, code) {
  if (ACTIONS.indexOf(action) < 0) return { ok: false, reason: 'unknown action' };
  if (RESERVED_CODES.indexOf(code) >= 0) return { ok: false, reason: 'reserved key' };
  var self = this;
  var conflict = null;
  Object.keys(this.bindings).forEach(function (a) {
    if (a !== action && self.bindings[a].indexOf(code) >= 0) conflict = a;
  });
  if (conflict) return { ok: false, reason: 'already bound to ' + conflict };
  this.bindings[action] = [code];
  this._codeToAction = this._buildCodeMap();
  return { ok: true };
};

InputState.prototype.restoreDefaults = function () {
  this.bindings = defaultBindings();
  this._codeToAction = this._buildCodeMap();
};

/**
 * Replace the whole binding table (e.g. after the user rebinds a key in
 * settings — the game owns the binding UI and its PP-16 conflict rules,
 * InputState just tracks the result). Deep-copies, so later caller-side
 * edits cannot corrupt live state. M4 Step 2: rebuildKeyMap() calls this
 * so the game's saved bindings and the input state can never drift.
 */
InputState.prototype.setBindings = function (bindings) {
  this.bindings = JSON.parse(JSON.stringify(bindings));
  this._codeToAction = this._buildCodeMap();
};

InputState.prototype.serializeBindings = function () {
  return JSON.parse(JSON.stringify(this.bindings));
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    InputState: InputState, ACTIONS: ACTIONS, DIRECTIONS: DIRECTIONS,
    RESERVED_CODES: RESERVED_CODES, defaultBindings: defaultBindings
  };
}
