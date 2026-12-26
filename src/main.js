import { createInitialState } from './state.js';
import {
  setBackground, updateTorchOverlay, renderPenitentHands, renderTraumaOverlays,
} from './view/stageView.js';

const MAX_DT = 0.05;
const SLOWMO_SCALE = 0.22;
const RUN_MODES = ['EXPLORE', 'COMBAT', 'EVENT'];

const root = document.getElementById('game-root');
const canvas = document.getElementById('fx-canvas');
const state = createInitialState();
let lastTime = performance.now();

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

  return gameDt; // consumido pelos sistemas das próximas fases
}

function render(now) {
  updateTorchOverlay(state, now / 1000);
  renderPenitentHands(state);
  renderTraumaOverlays(state);
}

function frame(now) {
  // now do rAF pode ser anterior ao lastTime reiniciado
  const rawDt = clampDt((now - lastTime) / 1000);
  lastTime = now;
  update(rawDt);
  render(now);
  requestAnimationFrame(frame);
}

function clampDt(dt) {
  return Math.max(0, Math.min(dt, MAX_DT));
}

function onResize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
}

function onKeyDown(e) {
  if (e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  // ações de teclado entram com o combate
}

document.addEventListener('visibilitychange', () => { lastTime = performance.now(); });
window.addEventListener('keydown', onKeyDown);
window.addEventListener('resize', onResize);

onResize();
setBackground('assets/background/bg_menu.jpg');
requestAnimationFrame(frame);
