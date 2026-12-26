// Calibrador de hitbox: ativo só com ?debug=hitbox
import { pickEnemyForFloor, spawnEnemy } from '../data/enemies.js';
import {
  setBackground, triggerShake, triggerFlash, preloadEnemyAssets, mountEnemyStage,
  syncEnemyVisuals, getLimbCenterInViewport, triggerLimbSeverFX, setSeveredPreview, applyHitbox,
} from './stageView.js';
import { clamp } from '../state.js';

const ARROWS = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['y', -1], ArrowDown: ['y', 1] };
const HELP = '1-5 mira · setas movem · Shift+setas redimensionam · T decepado · Shift+C copia JSON · K ataque';
const TEST_SEC = 1.2;

/** Retorna o handler de teclado (true = tecla consumida) ou null fora do debug. */
export function initHitboxDebug(state, onSelectLimb) {
  if (new URLSearchParams(location.search).get('debug') !== 'hitbox') return null;

  state.enemy = spawnEnemy(pickEnemyForFloor(1));
  state.mode = 'COMBAT';
  setBackground('assets/background/bg_corridor_0.jpg');
  preloadEnemyAssets(state.enemy);
  mountEnemyStage(state, onSelectLimb);

  const container = document.getElementById('enemy-hitboxes');
  container.classList.add('debug-hitbox');
  const panel = document.createElement('div');
  panel.className = 'debug-panel';
  panel.textContent = HELP;
  document.getElementById('hud-layer').appendChild(panel);
  const say = (msg) => { panel.textContent = `${HELP}\n${msg}`; };

  const button = (key) => container.querySelector(`.limb-hitbox[data-limb="${key}"]`);
  const label = (key) => {
    const { left, top, width, height } = state.enemy.limbs[key].hitbox;
    button(key).dataset.label = `${key} L${left}% T${top}% W${width}% H${height}%`;
  };
  Object.keys(state.enemy.limbs).forEach(label);

  function nudge(code, resize) {
    const key = state.enemy.selectedLimb;
    const box = state.enemy.limbs[key].hitbox;
    const [axis, step] = ARROWS[code];
    const pos = axis === 'x' ? 'left' : 'top';
    const size = axis === 'x' ? 'width' : 'height';
    if (resize) box[size] = clamp(1, 100 - box[pos], box[size] + step);
    else box[pos] = clamp(0, 100 - box[size], box[pos] + step);
    applyHitbox(button(key), box);
    label(key);
  }

  function copyJson() {
    const data = Object.fromEntries(Object.entries(state.enemy.limbs).map(([k, l]) => [k, l.hitbox]));
    const json = JSON.stringify(data, null, 2);
    console.log(json);
    const fail = () => say('Clipboard bloqueado: JSON no console.');
    if (!navigator.clipboard) return fail();
    navigator.clipboard.writeText(json).then(() => say('JSON copiado.'), fail);
  }

  let testTimer = 0;
  function testAttack() {
    const key = state.enemy.selectedLimb;
    state.slowMoTimer = TEST_SEC;
    state.redPaletteTimer = TEST_SEC;
    state.enemy.pendingLimb = key;
    triggerFlash('white');
    triggerShake('heavy');
    triggerLimbSeverFX(key, state.enemy.limbs[key]);
    const point = getLimbCenterInViewport(key);
    const canvas = document.getElementById('fx-canvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    if (point) {
      ctx.strokeStyle = '#ff2a32';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(point.x - 45, point.y - 45);
      ctx.lineTo(point.x + 45, point.y + 45);
      ctx.stroke();
    }
    clearTimeout(testTimer);
    testTimer = setTimeout(() => {
      state.enemy.pendingLimb = null;
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    }, TEST_SEC * 1000);
  }

  let preview = false;
  return (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (ARROWS[e.code]) {
      nudge(e.code, e.shiftKey);
    } else if (e.code === 'KeyT') {
      if (!e.repeat) {
        preview = !preview;
        setSeveredPreview(preview);
        syncEnemyVisuals(state);
      }
    } else if (e.code === 'KeyC' && e.shiftKey) { // C sem Shift fica livre (Elixir)
      if (!e.repeat) copyJson();
    } else if (e.code === 'KeyK') {
      if (!e.repeat) testAttack();
    } else {
      return false;
    }
    return true;
  };
}
