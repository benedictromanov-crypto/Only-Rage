// HUD de combate (#hud-layer): DOM montado uma vez, atualizado por frame.
import { formatDepth, saveAudioMuted, clamp } from '../state.js';
import {
  PLAYER_SKILLS, BLOCK_SKILL_ID, getAvailableAttackSkills, getSkillEffectiveness,
} from '../data/skills.js';
import { initQteView } from './qteView.js';
import { initTowerView } from './towerView.js';
import { isResting } from '../systems/tower.js';

const BARS = [['hp', 'HP'], ['vigor', 'VIGOR'], ['atb', 'ATB'], ['estresse', 'ESTRESSE']];
const ITEMS = [['Z', 'Bandagem', 'bandagem'], ['X', 'Cauterizar', 'ferro_cauterizar'], ['C', 'Elixir', 'elixir_luz']];
const PARTS = [['eye', 'OLHO'], ['leftArm', 'BRAÇO E'], ['rightArm', 'BRAÇO D'], ['legs', 'PERNAS']];
const QTE_MODES = ['ENEMY_QTE_BLOCK', 'BLOOD_GAMBLE'];

const bar = (key, extra = '') => `<i class="bar bar-${key}"><i data-fill="${key}"></i>${extra}</i>`;

const TEMPLATE = `
<header class="hud-top">
  <div class="hud-row"><span data-id="name"></span><span class="depth-readout" data-id="depth"></span>
    <span><button type="button" class="btn-grim" data-id="mute"></button>
    <button type="button" class="btn-grim" data-id="help" aria-label="Ajuda">?</button></span></div>
  <div class="hud-stat"><span>HP GLOBAL</span>${bar('global')}<b data-id="global"></b></div>
  <div class="hud-stat"><span>ENEMY ATB</span>${bar('enemy', '<s style="left:75%"></s>')}<b data-id="telegraph"></b></div>
</header>
<div class="hud-paused" data-id="paused" hidden>PAUSA — ? ou Esc</div>
<ul class="hud-log" data-id="log"></ul>
<div class="resolve-banner" data-id="banner" role="status" hidden></div>
<nav class="skill-rail" data-id="rail"></nav>
<footer class="hud-base">
  <div>${BARS.map(([k, label]) => `<div class="hud-stat"><span>${label}</span>${
    bar(k, k === 'estresse' ? '<s style="left:50%"></s>' : '')}<b data-id="${k}"></b></div>`).join('')}</div>
  <div class="hud-actions">
    <button type="button" class="btn-grim" data-id="block">[Espaço] BLOQUEIO${bar('guard')}</button>
    ${ITEMS.map(([key, label, id]) => `<button type="button" class="btn-grim" data-item="${id}" disabled>[${key}] ${label} <b></b></button>`).join('')}
  </div>
</footer>
<aside class="hud-body">
  <svg viewBox="0 0 60 100" aria-hidden="true">
    <circle data-part="head" cx="30" cy="13" r="10"/><circle data-part="eye" cx="34" cy="12" r="3"/>
    <rect data-part="torso" x="20" y="25" width="20" height="33" rx="4"/>
    <rect data-part="leftArm" x="7" y="26" width="10" height="34" rx="5"/>
    <rect data-part="rightArm" x="43" y="26" width="10" height="34" rx="5"/>
    <path data-part="legs" d="M20 61h20l2 37h-9l-3-27-3 27h-9z"/>
  </svg>
  <ul>${PARTS.map(([k, label]) => `<li>${label} <b data-pct="${k}"></b></li>`).join('')}<li class="hud-blood" data-id="blood"></li></ul>
</aside>`;

/** actions: { press(code), parry(), gamble(), item(id), begin(), enter(id), proceed(), end() }. Retorna a função de render. */
export function initHud(state, actions) {
  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.hidden = true;
  hud.innerHTML = TEMPLATE;
  document.getElementById('hud-layer').appendChild(hud);

  const ui = Object.fromEntries([...hud.querySelectorAll('[data-id]')].map((n) => [n.dataset.id, n]));
  const q = (selector) => hud.querySelector(selector);
  const renderQte = initQteView(state, actions);
  const renderTower = initTowerView(state, actions);
  let railSignature = '';
  let logSignature = '';

  // só escreve no DOM quando muda (não cancela clique em andamento)
  const text = (node, value) => { if (node.textContent !== String(value)) node.textContent = value; };
  const fill = (key, value, max) => {
    q(`[data-fill="${key}"]`).style.width = `${clamp(0, 100, (value / (max || 1)) * 100)}%`;
  };

  // evita foco no botão: Espaço/Enter não repetem o clique
  hud.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  ui.block.addEventListener('click', () => actions.press('Space'));
  for (const button of hud.querySelectorAll('[data-item]')) {
    button.addEventListener('click', () => actions.item(button.dataset.item));
  }
  ui.mute.addEventListener('click', () => {
    state.audioMuted = !state.audioMuted;
    saveAudioMuted(state.audioMuted);
  });
  ui.help.addEventListener('click', () => {
    if (state.modal === null) state.modal = 'HELP';
    else if (state.modal === 'HELP') state.modal = null;
  });

  function buildRail(skills) {
    const signature = skills.map((s) => s.id).join();
    if (signature === railSignature) return;
    railSignature = signature;
    ui.rail.replaceChildren(...skills.map((skill) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn-grim';
      button.dataset.skill = skill.id;
      button.innerHTML = `<i class="dot"></i><span>[${skill.key}] ${skill.curto}</span><small>${skill.vigorCost}</small>`;
      button.addEventListener('click', () => actions.press(`Key${skill.key}`));
      return button;
    }));
  }

  function renderPlayer(ready) {
    const { player } = state;
    const armless = ['leftArm', 'rightArm'].every((k) => player.limbs[k].status === 'severed');
    const all = getAvailableAttackSkills(player);
    buildRail(armless ? all.filter((s) => s.id === 'cabecada_desesperada') : all);

    const { enemy } = state;
    const target = enemy.limbs[enemy.selectedLimb]?.severed ? 'torso' : enemy.selectedLimb;
    for (const button of ui.rail.children) {
      const { vigorCost } = PLAYER_SKILLS[button.dataset.skill];
      const mult = getSkillEffectiveness(button.dataset.skill, target);
      button.firstChild.className = `dot${mult > 1 ? ' is-good' : mult < 1 ? ' is-weak' : ''}`;
      button.disabled = !ready || player.vigor < vigorCost;
    }

    const max = { hp: player.maxHp, vigor: player.maxVigor, atb: 100, estresse: 200 };
    for (const [key] of BARS) {
      const value = player[key] || 0;
      fill(key, value, max[key]);
      text(ui[key], Math.ceil(value));
    }
    fill('guard', player.guardTimer, PLAYER_SKILLS[BLOCK_SKILL_ID].guardDuration);
    ui.block.classList.toggle('is-guarding', player.guardTimer > 0);
    ui.block.disabled = !ready || armless;
    for (const [, , id] of ITEMS) text(q(`[data-item="${id}"] b`), `(x${player.inventory[id] || 0})`);

    for (const [key] of PARTS) {
      const { status, integrity } = player.limbs[key];
      q(`[data-part="${key}"]`).setAttribute('class', `is-${status}`);
      text(q(`[data-pct="${key}"]`), `${integrity}%`);
    }
    text(ui.blood, `SANGUE x${player.bleeding}`);
  }

  function renderTop() {
    const { enemy, combat } = state;
    text(ui.name, enemy.nome);
    text(ui.depth, formatDepth(state.depth));
    fill('global', enemy.hpGlobal, enemy.maxHpGlobal); // HP de membro nunca aparece
    text(ui.global, Math.ceil(enemy.hpGlobal));
    fill('enemy', enemy.atb, 100);
    text(ui.telegraph, enemy.pendingSkill?.telegraphLabel ?? '');
    text(ui.mute, state.audioMuted ? 'Som: off' : 'Som: on');
    // sem pausa no meio do QTE/aposta
    ui.help.disabled = state.modal === null && QTE_MODES.includes(combat.submode);
    ui.paused.hidden = state.modal !== 'HELP';
  }

  const root = document.getElementById('game-root');

  return function renderHud() {
    renderQte();
    renderTower();
    const visible = state.mode === 'COMBAT' && Boolean(state.enemy) && !isResting(state);
    hud.hidden = !visible;
    root.classList.toggle('is-paranoid', visible && state.player.mentalState === 'paranoico');
    if (!visible) return;
    renderTop();
    const { resolveBanner } = state.combat;
    ui.banner.hidden = !resolveBanner;
    text(ui.banner, resolveBanner?.text ?? '');
    renderPlayer(state.modal === null && state.combat.submode === 'ACTIVE' && state.player.atb >= 100);

    const signature = state.log.join('\n');
    if (signature === logSignature) return;
    logSignature = signature;
    ui.log.replaceChildren(...state.log.slice(-3).map((message) => {
      const line = document.createElement('li');
      line.textContent = message;
      return line;
    }));
  };
}
