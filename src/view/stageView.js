import { clamp } from '../state.js';
import { getSkillEffectiveness } from '../data/skills.js';
import { getLimbCenterInViewport } from './enemyStage.js';
import { playCanvasStrike, spawnCanvasBlood } from './attackCanvas.js';

// inimigo e trauma vivem em módulos próprios (limite de 250 linhas)
export * from './enemyStage.js';
export * from './traumaOverlays.js';
export * from './background.js';

const HANDS = 'assets/penitentes/guerreiro_bastardo/espada_enferrujada/';
const BOTH = HANDS + 'both_hand_sword.png';
const BLOCK = 'assets/penitentes/guerreiro_bastardo/skills/bloqueio.png';
const FADE_MS = 220;
const SHAKE_MS = { light: 200, heavy: 420 };
const FLASH_MS = { red: 320, white: 180, dark: 420 };

const $ = (id) => document.getElementById(id);
const root = $('game-root');
const viewport = $('world-viewport');
const bgImg = $('bg-img');
const bgFallback = $('bg-fallback');
const lightOverlay = $('light-overlay');
const penitentLayer = $('penitent-layer');

function el(tag, className, parent) {
  const node = document.createElement(tag);
  node.className = className;
  parent?.appendChild(node);
  return node;
}

const flashNode = el('div', 'fx-flash');
root.insertBefore(flashNode, $('hud-layer'));
const fadeNode = el('div', 'fx-fade', root);

// pré-carrega o viewmodel: troca de pose sem piscar
for (const src of ['both_hand_sword', 'left_hand_sword', 'right_hand_sword', 'left_hand_severed', 'right_hand_severed']) {
  new Image().src = `${HANDS}${src}.png`;
}

export function setBackground(path) {
  if (bgImg.dataset.currentPath === path) return;
  bgImg.dataset.currentPath = path;
  const loader = new Image();
  // ignora respostas atrasadas de um path já substituído
  const isStale = () => bgImg.dataset.currentPath !== path;
  loader.onload = () => {
    if (isStale()) return;
    bgImg.src = path;
    bgImg.hidden = false;
    bgFallback.textContent = '';
  };
  loader.onerror = () => {
    if (isStale()) return;
    bgImg.hidden = true;
    bgFallback.textContent = `[asset ausente: ${path}]`;
  };
  loader.src = path;
}

export function updateTorchOverlay(state, time) {
  const light = clamp(0, 100, state.player.light) / 100;
  const flicker = Math.sin(time * 7) * 1.2 + Math.sin(time * 13.7) * 0.6;
  const inner = 8 + light * 28 + flicker;
  const outer = inner + 25 + light * 30;
  const layers = [`radial-gradient(circle at 50% 55%, transparent ${inner.toFixed(1)}%, rgb(0 0 0 / ${(0.95 - light * 0.25).toFixed(2)}) ${outer.toFixed(1)}%)`];
  if (state.floor >= 7 || Math.abs(state.depth) >= 65000) {
    layers.unshift('radial-gradient(ellipse at center, transparent 45%, rgb(90 17 20 / 0.65))');
  }
  lightOverlay.style.background = layers.join(', ');
}

function handSprites({ guarding, limbs }) {
  const left = limbs.leftArm.status === 'severed';
  const right = limbs.rightArm.status === 'severed';
  if (guarding && !(left && right)) return [BLOCK];
  if (left && right) return [HANDS + 'left_hand_severed.png', HANDS + 'right_hand_severed.png'];
  if (left) return [HANDS + 'right_hand_sword.png', HANDS + 'left_hand_severed.png'];
  if (right) return [HANDS + 'left_hand_sword.png', HANDS + 'right_hand_severed.png'];
  return [BOTH];
}

export function renderPenitentHands(state) {
  const sprites = handSprites(state.player);
  const signature = sprites.join('|');
  if (penitentLayer.dataset.signature === signature) return;
  penitentLayer.dataset.signature = signature;
  penitentLayer.replaceChildren(...sprites.map((src) => {
    const img = el('img', 'penitent-sprite');
    img.alt = '';
    if (src === BLOCK) {
      img.onerror = () => {
        img.onerror = null;
        img.classList.add('guard-fallback-tilt');
        img.src = BOTH;
      };
    }
    img.src = src;
    return img;
  }));
}

/** Troca o viewmodel no mesmo instante da decepação. */
export function triggerPlayerSeverFX(state) {
  renderPenitentHands(state);
  triggerFlash('dark');
}

export function setPenitentHandsVisible(visible) {
  penitentLayer.classList.toggle('hands-hidden', !visible);
}

export function applyCameraTransform(scale = 1, txPct = 0, tyPct = 0) {
  viewport.style.transform = `translate(${txPct}%, ${tyPct}%) scale(${scale})`;
}

let shakeTimer = 0;
export function triggerShake(intensity = 'light') {
  const kind = intensity === 'heavy' ? 'heavy' : 'light';
  clearTimeout(shakeTimer);
  viewport.classList.remove('shake-light', 'shake-heavy');
  void viewport.offsetWidth; // reinicia a animação
  viewport.classList.add(`shake-${kind}`);
  shakeTimer = setTimeout(() => viewport.classList.remove(`shake-${kind}`), SHAKE_MS[kind]);
}

let flashTimer = 0;
export function triggerFlash(type = 'red') {
  const kind = FLASH_MS[type] ? type : 'red';
  clearTimeout(flashTimer);
  flashNode.className = 'fx-flash';
  void flashNode.offsetWidth;
  flashNode.classList.add(`flash-${kind}`);
  flashTimer = setTimeout(() => { flashNode.className = 'fx-flash'; }, FLASH_MS[kind]);
}

let fadeTimer = 0;
/** Novo fade substitui o anterior (o midpoint pendente é descartado). Retorna cancelador. */
export function triggerSceneFade(onMidpoint) {
  const cancel = () => {
    clearTimeout(fadeTimer);
    fadeNode.classList.remove('is-active');
  };
  clearTimeout(fadeTimer);
  fadeNode.classList.add('is-active');
  fadeTimer = setTimeout(() => {
    try {
      onMidpoint?.();
    } finally {
      fadeNode.classList.remove('is-active');
    }
  }, FADE_MS);
  return cancel;
}

// Coreografia 1ª pessoa. Pose = [scale, tx%, ty%]; passos `slow` usam gameDt.
const REST = [1, 0, 0];
const BOB = 1.2;
const fxCanvas = $('fx-canvas');
const screenCenter = () => ({ x: fxCanvas.clientWidth / 2, y: fxCanvas.clientHeight / 2 });
let choreo = null;

// puxa o alvo para o centro sem expor a borda do cenário
function closeUp(scale, { x, y }) {
  const max = (scale - 1) * 50 - BOB;
  const pull = (pos, size) => clamp(-max, max, (0.5 - pos / (size || 1)) * 100 * scale);
  return [scale, pull(x, fxCanvas.clientWidth), pull(y, fxCanvas.clientHeight)];
}

/** false = já há coreografia ativa (nada é chamado). */
function runChoreo(steps, onComplete) {
  if (choreo) return false;
  choreo = { steps, onComplete, i: 0, t: 0, from: REST };
  return true;
}

export function updateCameraChoreo(rawDt, gameDt) {
  const run = choreo;
  if (!run) return;
  const step = run.steps[run.i];
  run.t += step.slow ? gameDt : rawDt;
  const done = run.t >= step.dur - 1e-6;
  const p = done ? 1 : run.t / step.dur;
  const ease = p * p * (3 - 2 * p);
  const pose = run.from.map((v, k) => v + (step.to[k] - v) * ease);
  if (step.bob) pose[2] += Math.sin(p * Math.PI * 4) * BOB;
  applyCameraTransform(...pose);
  if (!done) return;
  run.i += 1;
  const next = run.steps[run.i];
  // sobra de tempo só passa entre passos do mesmo relógio real
  run.t = next && !next.slow && !step.slow ? run.t - step.dur : 0;
  run.from = step.to;
  step.end?.();
  if (choreo !== run || next) return; // callback pode ter resetado
  choreo = null;
  run.onComplete?.();
}

/** onImpact pode retornar { isEffective, isSever, isCrit, miss } para o FX. */
export function startPlayerAttackChoreo(limbKey, skill, onImpact, onComplete) {
  const target = () => getLimbCenterInViewport(limbKey) ?? screenCenter();
  const near = closeUp(1.34, target());
  const impact = () => {
    const { x, y } = target(); // antes do onImpact: o corte pode mover o membro
    const hit = { isEffective: getSkillEffectiveness(skill.id, limbKey) >= 1, ...onImpact?.() };
    playCanvasStrike(skill.canvasAnim, x, y, hit);
    if (hit.miss) return;
    triggerShake(hit.isSever || hit.isCrit ? 'heavy' : 'light');
    spawnCanvasBlood(x, y, hit.isSever ? 90 : 36, hit.isSever ? 1.4 : 1);
  };
  const started = runChoreo([
    { dur: 0.14, to: [0.97, 0, 0] },
    { dur: 0.14, to: near, bob: true, end: impact },
    { dur: 0.16, to: near, slow: true, end: () => setPenitentHandsVisible(true) },
    { dur: 0.24, to: REST },
  ], onComplete);
  if (started) setPenitentHandsVisible(false);
  return started;
}

export function startEnemyAttackChoreo(skill, onImpact, onComplete) {
  const lunge = [1.22, 0, 2];
  const impact = () => {
    const { x, y } = screenCenter();
    const hit = { ...onImpact?.(), isEnemy: true };
    playCanvasStrike(skill.canvasAnim, x, y, hit);
    if (hit.miss) return;
    triggerShake('heavy');
    if (!hit.isSever) triggerFlash('red');
    spawnCanvasBlood(x, y, hit.isSever ? 100 : 60, hit.isSever ? 1.5 : 1.2);
  };
  return runChoreo([
    { dur: 0.18, to: lunge, end: impact },
    { dur: 0.14, to: lunge, slow: true },
    { dur: 0.22, to: REST },
  ], onComplete);
}

/** Interrompe sem disparar callbacks pendentes. */
export function resetCameraChoreo() {
  choreo = null;
  applyCameraTransform();
  setPenitentHandsVisible(true);
}
