// Exploração em #hud-layer: arcos, cartões de sala e minimapa. Só desenha.
import { formatDepth } from '../state.js';
import { getDepthForFloor, isResting, STRATUM_SIZE, MAX_FLOOR } from '../systems/tower.js';
import { getItem } from '../data/items.js';

const EVENT_TITLES = { ALTAR: 'ALTAR', ABYSS_EVENT: 'ECO DO ABISMO', LOOT: 'DESPOJOS' };

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** actions: { begin(), enter(id), proceed(), end() }. Retorna a função de render. */
export function initTowerView(state, actions) {
  const panel = el('div', 'tower');
  document.getElementById('hud-layer').appendChild(panel);
  let drawn = '';

  function button(label, onClick, className = 'btn-grim') {
    const node = el('button', className, label);
    node.type = 'button';
    node.addEventListener('mousedown', (e) => e.preventDefault());
    node.addEventListener('click', onClick);
    return node;
  }

  function card(title, lines, buttons) {
    const node = el('section', 'tower-card');
    const row = el('div', 'tower-card-actions');
    row.append(...buttons);
    node.append(el('h2', '', title), ...lines.map((line) => el('p', '', line)), row);
    return node;
  }

  function minimap() {
    const first = Math.floor((Math.max(1, state.floor) - 1) / STRATUM_SIZE) * STRATUM_SIZE + 1;
    const list = el('ol', 'minimap');
    for (let f = first; f < first + STRATUM_SIZE && f <= MAX_FLOOR; f += 1) {
      const step = el('li', '', formatDepth(-getDepthForFloor(f)));
      if (f < state.floor) step.className = 'is-passed';
      if (f === state.floor) step.className = 'is-current';
      list.appendChild(step);
    }
    return list;
  }

  function arches() {
    const row = el('div', 'arches');
    row.append(...state.tower.choices.map((choice) => {
      const arch = button('', () => actions.enter(choice.id), 'arch');
      arch.append(el('b', '', String(choice.id)), el('span', '', choice.label));
      return arch;
    }));
    return row;
  }

  function lootLines() {
    const loot = state.combat.severedLoot ?? [];
    const names = loot.map((id) => getItem(id)?.nome ?? id);
    return names.length ? names : ['O inimigo caiu. Os suprimentos foram recolhidos.'];
  }

  function content() {
    const go = () => button('CONTINUAR DESCIDA', actions.proceed);
    if (state.mode === 'MENU') {
      return [card('ONLY RAGE', [], [button('INICIAR DESCIDA', actions.begin)])];
    }
    if (state.mode === 'EXPLORE') {
      const log = el('ul', 'tower-log');
      log.append(...state.log.map((line) => el('li', '', line)));
      return [el('div', 'tower-depth', formatDepth(state.depth)), minimap(), arches(), log];
    }
    if (state.mode === 'EVENT') {
      const { type, loot } = state.event;
      const lines = loot.length ? loot : ['A escada espera em silêncio.'];
      return [card(EVENT_TITLES[type], lines, [go()])];
    }
    if (state.combat.submode === 'STRATUM_CLEAR') {
      return [card('ESTRATO VENCIDO', [formatDepth(state.depth)], [go(), button('ENCERRAR DESCIDA', actions.end)])];
    }
    return [card('DESPOJOS', lootLines(), [go()])];
  }

  return function renderTower() {
    const visible = ['MENU', 'EXPLORE', 'EVENT'].includes(state.mode) || isResting(state);
    panel.hidden = !visible;
    // redesenha só quando muda: não cancela clique em andamento
    const signature = visible
      ? JSON.stringify([state.mode, state.combat.submode, state.floor, state.tower.choices, state.log])
      : '';
    if (signature === drawn) return;
    drawn = signature;
    if (visible) panel.replaceChildren(...content());
  };
}
