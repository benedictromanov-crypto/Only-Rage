import { createInitialState } from './state.js';
import {
  setBackground, updateTorchOverlay, renderPenitentHands, renderTraumaOverlays, syncEnemyVisuals,
  updateCameraChoreo, resetCameraChoreo, startPlayerAttackChoreo, startEnemyAttackChoreo,
  triggerLimbSeverFX, triggerFlash, triggerPlayerSeverFX, triggerSceneFade,
  getBackgroundForState, preloadEnemyAssets, mountEnemyStage,
} from './view/stageView.js';
import {
  updateCombat, triggerPlayerSkill, executePlayerSkillImpact, triggerBloodGamble, pressParry,
  useItemInCombat, finalizeCombatVictory,
} from './systems/combat.js';
import { startRun, enterRoom, continueDescent, endRun, isResting } from './systems/tower.js';
import { ITEMS } from './data/items.js';
import { getAvailableAttackSkills, BLOCK_SKILL_ID } from './data/skills.js';
import { initHitboxDebug } from './view/hitboxDebug.js';
import { initHud } from './view/hudView.js';
import {
  initAttackCanvas, updateAndDrawAttackCanvas, playCanvasStrike,
} from './view/attackCanvas.js';

const MAX_DT = 0.05;
const SLOWMO_SCALE = 0.22;
const RUN_MODES = ['EXPLORE', 'COMBAT', 'EVENT'];
const LIMB_BY_DIGIT = ['head', 'torso', 'rightArm', 'leftArm', 'legs'];
const CHOREO_STOP = ['DEATH', 'VICTORY', 'STRATUM_CLEAR', 'MENU'];
const SKILL_KEYS = { KeyQ: 'Q', KeyW: 'W', KeyE: 'E', KeyR: 'R' };
const ITEM_KEYS = {
  KeyZ: ITEMS.bandagem.id, KeyX: ITEMS.ferro_cauterizar.id, KeyC: ITEMS.elixir_luz.id,
};

const root = document.getElementById('game-root');
const state = createInitialState();
let lastTime = performance.now();
let debugKeys = null;
let stopScreen = null;

const tick = (value, dt) => Math.max(0, value - dt);

const combatFx = {
  onCombatStart(enemy) {
    preloadEnemyAssets(enemy);
    mountEnemyStage(state, selectLimb);
  },
  onStartPlayerAttack(limbKey, skill) {
    const fight = state.combat;
    const target = state.enemy.limbs[limbKey]?.severed ? 'torso' : limbKey;
    let result = null;
    const impact = () => {
      result = executePlayerSkillImpact(state, target, skill, combatFx);
      return { ...result, miss: !result.hit };
    };
    const done = () => {
      if (result?.defeated) combatFx.onCombatVictory?.(state);
      else fight.submode = 'ACTIVE';
    };
    if (startPlayerAttackChoreo(target, skill, impact, done)) return;
    impact(); // câmera ocupada: resolve sem animar
    done();
  },
  onEnemyLimbSevered(limbKey, limb) {
    triggerLimbSeverFX(limbKey, limb);
  },
  onPlayerLimbSevered() {
    triggerPlayerSeverFX(state);
  },
  onPlayerDeath() {
    triggerFlash('dark');
  },
  onCombatVictory() {
    state.combat.submode = 'VICTORY';
    finalizeCombatVictory(state);
  },
  onEnemyAttack(skill, impact, done) {
    return startEnemyAttackChoreo(skill, impact, done);
  },
  onParry(result) {
    if (result !== 'critical') return;
    triggerFlash('white');
    playCanvasStrike('parry_spark', undefined, undefined, { isCrit: true }); // centro da tela
  },
};

// troca de tela da torre sob fade; limpa o inimigo que ficou montado
function transition(change) {
  triggerSceneFade(() => {
    change();
    if (!state.enemy) mountEnemyStage(state);
  });
}

const towerActions = {
  begin: () => transition(() => startRun(state)),
  enter: (id) => {
    if (state.mode === 'EXPLORE' && state.modal === null) transition(() => enterRoom(state, id, combatFx));
  },
  proceed: () => transition(() => continueDescent(state)),
  end: () => transition(() => endRun(state)),
};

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

// reseta só na entrada da tela (mode ou modal)
function resetChoreoOnStopScreen() {
  const screen = [state.mode, state.modal].find((s) => CHOREO_STOP.includes(s)) ?? null;
  if (screen && screen !== stopScreen) resetCameraChoreo();
  stopScreen = screen;
}

function render(now, gameDt) {
  setBackground(getBackgroundForState(state));
  updateTorchOverlay(state, now / 1000);
  renderPenitentHands(state);
  renderTraumaOverlays(state);
  syncEnemyVisuals(state);
  updateAndDrawAttackCanvas(gameDt);
  renderHud();
}

function frame(now) {
  // now do rAF pode ser anterior ao lastTime reiniciado
  const rawDt = clampDt((now - lastTime) / 1000);
  lastTime = now;
  const gameDt = update(rawDt);
  resetChoreoOnStopScreen();
  if (state.modal === null && !isResting(state)) updateCombat(state, gameDt, rawDt, combatFx);
  updateCameraChoreo(rawDt, gameDt); // antes do render: o golpe sai no mesmo frame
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

function useSkillByKey(code) {
  if (state.modal !== null) return;
  if (code === 'KeyB') {
    triggerBloodGamble(state, combatFx);
    return;
  }
  if (code === 'Space') {
    if (pressParry(state, combatFx)) return;
    if (state.qte?.justFinishedGuard > 0) return; // toque atrasado não vira bloqueio
  }
  const itemKey = ITEM_KEYS[code];
  if (itemKey) {
    useItemInCombat(state, itemKey, combatFx);
    return;
  }
  const key = SKILL_KEYS[code];
  const id = code === 'Space'
    ? BLOCK_SKILL_ID
    // findLast: sem braços, a Cabeçada assume a tecla Q
    : key && getAvailableAttackSkills(state.player).findLast((s) => s.key === key).id;
  if (id) triggerPlayerSkill(state, id, combatFx);
}

function onKeyDown(e) {
  if (e.code === 'Space') e.preventDefault();
  if (debugKeys?.(e)) {
    e.preventDefault();
    return;
  }
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' && state.modal === 'HELP') state.modal = null;
  const digit = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
  if (digit && state.mode === 'EXPLORE') towerActions.enter(Number(digit[1]));
  else if (digit) selectLimb(LIMB_BY_DIGIT[digit[1] - 1]);
  else useSkillByKey(e.code);
}

const renderHud = initHud(state, {
  press: useSkillByKey,
  parry: () => pressParry(state, combatFx),
  gamble: () => triggerBloodGamble(state, combatFx),
  item: (id) => useItemInCombat(state, id, combatFx),
  ...towerActions,
});

document.addEventListener('visibilitychange', () => { lastTime = performance.now(); });
window.addEventListener('keydown', onKeyDown);

initAttackCanvas();
debugKeys = initHitboxDebug(state, selectLimb);
requestAnimationFrame(frame);
