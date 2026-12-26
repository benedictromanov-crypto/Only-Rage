// Camadas do inimigo: imagens por membro, hitboxes clicáveis e FX. Sem HP na tela.
const layers = document.getElementById('enemy-layers');
const hitboxes = document.getElementById('enemy-hitboxes');
const canvas = document.getElementById('fx-canvas');

let severedPreview = false;

export function setSeveredPreview(on) {
  severedPreview = on;
}

export function applyHitbox(node, { left, top, width, height }) {
  Object.assign(node.style, { left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` });
}

// U+200B (invisível) sai do texto exibido, não do caminho
const basename = (src) => src.split('/').pop().replace(/\u200B/g, '');

export function preloadEnemyAssets(enemy) {
  const srcs = Object.values(enemy.limbs).flatMap((l) => [l.intactSrc, l.severedSrc]);
  return Promise.all(srcs.map((src) => new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => resolve(); // 404 não bloqueia
    img.src = src;
  })));
}

function createLimbImg(key, limb) {
  const img = document.createElement('img');
  img.className = 'enemy-limb-img';
  img.dataset.limb = key;
  img.alt = '';
  img.draggable = false;
  img.style.zIndex = limb.zIndex;
  let fallback = null;
  img.onload = () => {
    img.hidden = false;
    fallback?.remove();
    fallback = null;
  };
  img.onerror = () => {
    img.hidden = true;
    if (!fallback) {
      fallback = document.createElement('div');
      fallback.className = 'limb-fallback';
      fallback.dataset.limb = key;
      fallback.style.zIndex = limb.zIndex;
      applyHitbox(fallback, limb.hitbox);
      img.after(fallback);
    }
    fallback.textContent = `${limb.nome}\n${basename(img.dataset.activeSrc)}`;
  };
  img.dataset.activeSrc = limb.intactSrc;
  return img;
}

function createHitbox(key, limb, onSelectLimb) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'limb-hitbox';
  btn.dataset.limb = key;
  btn.setAttribute('aria-label', limb.nome);
  btn.style.zIndex = limb.zIndex;
  applyHitbox(btn, limb.hitbox);
  btn.addEventListener('click', () => onSelectLimb?.(key));
  // Space é do bloqueio: não pode "clicar" o botão focado
  btn.addEventListener('keyup', (e) => { if (e.code === 'Space') e.preventDefault(); });
  return btn;
}

export function mountEnemyStage(state, onSelectLimb) {
  layers.replaceChildren();
  hitboxes.replaceChildren();
  layers.classList.remove('enemy-collapsed');
  hitboxes.classList.remove('enemy-collapsed');
  if (!state.enemy) return;

  const sorted = Object.entries(state.enemy.limbs).sort(([, a], [, b]) => a.zIndex - b.zIndex);
  for (const [key, limb] of sorted) {
    const img = createLimbImg(key, limb);
    layers.appendChild(img);
    img.src = limb.intactSrc; // após anexar, para o fallback ter onde entrar
    hitboxes.appendChild(createHitbox(key, limb, onSelectLimb));
  }
  syncEnemyVisuals(state);
}

export function syncEnemyVisuals(state) {
  const { enemy } = state;
  if (!enemy) return;

  for (const [key, limb] of Object.entries(enemy.limbs)) {
    const img = layers.querySelector(`.enemy-limb-img[data-limb="${key}"]`);
    const btn = hitboxes.querySelector(`.limb-hitbox[data-limb="${key}"]`);
    if (!img || !btn) continue;

    const src = limb.severed || severedPreview ? limb.severedSrc : limb.intactSrc;
    if (img.dataset.activeSrc !== src) {
      img.dataset.activeSrc = src;
      img.src = src;
    }

    const flags = {
      'limb-selected': enemy.selectedLimb === key,
      'limb-telegraph': enemy.pendingLimb === key,
      'limb-wounded-mark': !limb.severed && limb.hp <= enemy.maxHp[key] * 0.5,
    };
    for (const [cls, on] of Object.entries(flags)) {
      img.classList.toggle(cls, on);
      btn.classList.toggle(cls, on);
    }
    btn.disabled = limb.severed === true;
  }

  const collapsed = enemy.limbs.legs.severed === true;
  layers.classList.toggle('enemy-collapsed', collapsed);
  hitboxes.classList.toggle('enemy-collapsed', collapsed);
}

/** Centro da hitbox em px CSS do #fx-canvas (compensa zoom/shake da câmera). */
export function getLimbCenterInViewport(limbKey) {
  const btn = hitboxes.querySelector(`.limb-hitbox[data-limb="${limbKey}"]`);
  const base = canvas.getBoundingClientRect();
  if (!btn || !base.width || !base.height) return null;
  const box = btn.getBoundingClientRect();
  return {
    x: (box.left + box.width / 2 - base.left) * (canvas.clientWidth / base.width),
    y: (box.top + box.height / 2 - base.top) * (canvas.clientHeight / base.height),
  };
}

export function triggerLimbSeverFX(limbKey, limb) {
  const piece = document.createElement('img');
  piece.className = 'limb-fall-fx';
  piece.dataset.limb = limbKey;
  piece.alt = '';
  piece.style.zIndex = limb.zIndex + 10;
  piece.onerror = () => piece.remove();
  piece.addEventListener('animationend', () => piece.remove());
  piece.src = limb.intactSrc;
  layers.appendChild(piece);
}
