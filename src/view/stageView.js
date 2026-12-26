import { clamp } from '../state.js';

// camadas do inimigo vivem em módulo próprio (limite de 250 linhas)
export * from './enemyStage.js';

const HANDS = 'assets/penitentes/guerreiro_bastardo/espada_enferrujada/';
const BOTH = HANDS + 'both_hand_sword.png';
const BLOCK = 'assets/penitentes/guerreiro_bastardo/skills/bloqueio.png';
const EYE_LOST = 'assets/ui/overlay_eye_lost.png';
const BLOOD = 'assets/ui/overlay_blood_vignette.png';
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
const traumaLayer = $('trauma-layer');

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

function overlay(src, fallbackClass) {
  const wrap = el('div', 'trauma-overlay', traumaLayer);
  wrap.hidden = true;
  const img = el('img', 'trauma-img', wrap);
  img.alt = '';
  img.onerror = () => {
    img.remove();
    wrap.classList.add(fallbackClass);
  };
  img.src = src;
  return wrap;
}

const eyeOverlay = overlay(EYE_LOST, 'eye-mask-fallback');
const bloodOverlay = overlay(BLOOD, 'blood-fallback');

export function renderTraumaOverlays(state) {
  const { limbs, bleeding } = state.player;
  eyeOverlay.hidden = limbs.eye.status !== 'severed';
  bloodOverlay.hidden = !(bleeding > 0);
  bloodOverlay.style.opacity = bleeding > 0 ? String(clamp(0, 1, 0.3 + bleeding * 0.14)) : '';
}
