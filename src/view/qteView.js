// Anel QTE de aparo e Aposta de Sangue (#qte-layer). Só desenha; regras em systems/.
const SVG_NS = 'http://www.w3.org/2000/svg';
const R = 80;
const GAMBLE_TIME = 0.65; // igual a enemyAttack.js

function polar(cx, cy, r, deg) {
  const rad = (deg - 90) * Math.PI / 180; // 0° no topo, horário
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

export function describeArc(cx, cy, r, start, end) {
  const [x1, y1] = polar(cx, cy, r, start);
  const [x2, y2] = polar(cx, cy, r, end);
  const large = end - start > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function svg(tag, attrs, parent) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  parent.appendChild(node);
  return node;
}

/** actions: { parry(), gamble() }. Retorna a função de render. */
export function initQteView(state, actions) {
  const layer = document.getElementById('qte-layer');

  const ring = svg('svg', { viewBox: '-100 -100 200 200', class: 'qte-ring' }, layer);
  svg('circle', { r: R, class: 'qte-track' }, ring);
  const zones = svg('g', {}, ring);
  const pointer = svg('line', { x1: 0, y1: -(R - 16), x2: 0, y2: -(R + 12), class: 'qte-pointer' }, ring);
  svg('text', { y: 5, class: 'qte-label' }, ring).textContent = '[ESPAÇO]';
  ring.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (state.modal !== null || state.qte?.justFinishedGuard > 0) return;
    actions.parry(); // pressParry: pressQTE + resolução do resultado
  });

  const gamble = document.createElement('button');
  gamble.type = 'button';
  gamble.className = 'btn-grim gamble';
  gamble.innerHTML = '<b>[B] APOSTA DE SANGUE</b><small></small><i class="bar"><i></i></i>';
  layer.appendChild(gamble);
  const cost = gamble.querySelector('small');
  const timer = gamble.querySelector('.bar > i');
  gamble.addEventListener('mousedown', (e) => e.preventDefault());
  gamble.addEventListener('click', () => { if (state.modal === null) actions.gamble(); });

  let drawn = '';

  function drawZones(qte) {
    const signature = JSON.stringify([qte.zones, qte.falseZone, qte.index]);
    if (signature === drawn) return;
    drawn = signature;
    zones.replaceChildren();
    const arc = (cls, start, size) => svg('path', { d: describeArc(0, 0, R, start, start + size), class: cls }, zones);
    qte.zones.forEach((z, i) => {
      const done = i < qte.index ? ' is-done' : '';
      arc(`qte-normal${done}`, z.start, z.size);
      arc(`qte-critical${done}`, z.critStart, z.critSize);
    });
    if (qte.falseZone) arc('qte-false', qte.falseZone.start, qte.falseZone.size);
  }

  return function renderQte() {
    const { qte, combat } = state;
    const inFight = state.mode === 'COMBAT';
    // anel fica visível durante a guarda para engolir o clique atrasado
    const showRing = inFight && Boolean(qte) && (qte.justFinishedGuard > 0
      || (qte.active && combat.submode === 'ENEMY_QTE_BLOCK'));
    ring.style.display = showRing ? '' : 'none';
    if (showRing) {
      drawZones(qte);
      pointer.setAttribute('transform', `rotate(${qte.angle.toFixed(1)})`);
    }

    const showGamble = inFight && combat.submode === 'BLOOD_GAMBLE';
    gamble.hidden = !showGamble;
    if (!showGamble) return;
    const coins = state.player.inventory.moeda_osso;
    const text = (combat.collapseWarning ? 'COLAPSO! ' : '')
      + (coins > 0 ? `moeda de osso (x${coins})` : '+15 estresse');
    if (cost.textContent !== text) cost.textContent = text;
    timer.style.width = `${(combat.bloodGambleTimer / GAMBLE_TIME) * 100}%`;
  };
}
