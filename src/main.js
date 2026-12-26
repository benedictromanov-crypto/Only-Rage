import { createInitialState } from './state.js';
import {
  setBackground, updateTorchOverlay, renderPenitentHands, renderTraumaOverlays, syncEnemyVisuals,
} from './view/stageView.js';
import { initHitboxDebug } from './view/hitboxDebug.js';
import { initAttackCanvas, updateAndDrawAttackCanvas } from './view/attackCanvas.js';

const MAX_DT = 0.05;
const SLOWMO_SCALE = 0.22;
const RUN_MODES = ['EXPLORE', 'COMBAT', 'EVENT'];
const LIMB_BY_DIGIT = ['head', 'torso', 'rightArm', 'leftArm', 'legs'];

const root = document.getElementById('game-root');
const state = createInitialState();
let lastTime = performance.now();
let debugKeys = null;

const tick = (value, dt) => Math.max(0, value - dt);

function update(rawDt) {
  state.hitstopTimer = tick(state.hitstopTimer, rawDt);
  state.slowMoTimer = tick(state.slowMoTimer, rawDt);
  state.redPaletteTimer = tick(state.redPaletteTimer, rawDt);
  if (state.qte?.justFinishedGuard > 0) {
    state.qte.justFinishedGuard = tick(state.qte.justFinishedGuard, rawDt);
  }

  state.timeScale = state.slowMoTimer > 0 ? SLOWMO_SCALE : 1;
  const gameDt = state.hitstopTimer > 0 ? 0 : rawDt * state.timeScale;

  root.classList.toggle('is-hitstop', state.hitstopTimer > 0);
  root.classList.toggle('red-palette-active', state.redPaletteTimer > 0);

  if (RUN_MODES.includes(state.mode) && state.modal === null) state.runTimeSec += rawDt;

  return gameDt;
}

function render(now, gameDt) {
  updateTorchOverlay(state, now / 1000);
  renderPenitentHands(state);
  renderTraumaOverlays(state);
  syncEnemyVisuals(state);
  updateAndDrawAttackCanvas(gameDt);
}

function frame(now) {
  // now do rAF pode ser anterior ao lastTime reiniciado
  const rawDt = clampDt((now - lastTime) / 1000);
  lastTime = now;
  const gameDt = update(rawDt);
  render(now, gameDt);
  requestAnimationFrame(frame);
}

function clampDt(dt) {
  return Math.max(0, Math.min(dt, MAX_DT));
}

function selectLimb(key) {
  const limb = state.enemy?.limbs[key];
  if (state.mode !== 'COMBAT' || state.modal !== null || !limb || limb.severed) return;
  state.enemy.selectedLimb = key;
}

function onKeyDown(e) {
  if (e.code === 'Space') e.preventDefault();
  if (debugKeys?.(e)) {
    e.preventDefault();
    return;
  }
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const digit = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
  if (digit) selectLimb(LIMB_BY_DIGIT[digit[1] - 1]);
}

document.addEventListener('visibilitychange', () => { lastTime = performance.now(); });
window.addEventListener('keydown', onKeyDown);

initAttackCanvas();
setBackground('assets/background/bg_menu.jpg');
debugKeys = initHitboxDebug(state, selectLimb);
requestAnimationFrame(frame);
