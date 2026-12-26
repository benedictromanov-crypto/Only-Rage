// Torre abissal: escala, portais, salas e marcos. Lógica pura, zero DOM.
import { createInitialState, addLog, formatDepth } from '../state.js';
import { pickEnemyForFloor, pickBossForFloor } from '../data/enemies.js';
import { getGraftBonuses } from '../data/items.js';
import { addStress } from './stress.js';
import { startCombat } from './combat.js';

export const MAX_FLOOR = 100;
export const STRATUM_SIZE = 10;
export const FIRST_STRATUM_DEPTHS = [0, 1500, 4000, 8500, 13000, 22000, 38000, 65000, 110000, 190000, 300000];
const MAX_DEPTH = 1000000000;
const ROOM_TYPES = ['COMBAT', 'ABYSS_EVENT', 'LOOT', 'ALTAR'];
const LIGHT_DRAIN = 8;
const LOW_LIGHT = 25;
const DARK_STRESS = 12;
const BLEED_PER_STAIR = 5;

export const MILESTONES = [
  [13000, 'Você já passou do ponto mais fundo que o homem já cavou.'],
  [38000, 'A crosta da Terra ficou para cima.'],
  [300000, 'Aqui não existe mais mundo — apenas queda.'],
  [6371000, 'Você atravessou o centro do planeta.'],
  [12742000, 'Não há mais lado oposto. Só pedra para baixo.'],
  [384400000, 'A distância até a Lua já ficou acima da sua cabeça.'],
];

export function getDepthForFloor(floor) {
  if (floor <= STRATUM_SIZE) return FIRST_STRATUM_DEPTHS[Math.max(0, floor)];
  if (floor >= MAX_FLOOR) return MAX_DEPTH;
  const base = FIRST_STRATUM_DEPTHS[STRATUM_SIZE];
  return Math.round((base * Math.pow(MAX_DEPTH / base, (floor - 10) / 90)) / 1000) * 1000;
}

/** Telas de pausa pós-luta: o combate não deve mais ser atualizado. */
export const isResting = (state) => state.mode === 'COMBAT'
  && ['LOOT_SUMMARY', 'STRATUM_CLEAR'].includes(state.combat.submode);

export function generateChoices(state) {
  const next = state.floor + 1;
  const portal = (type, i) => ({ id: i + 1, type, label: formatDepth(-getDepthForFloor(next)) });
  let types = [];
  if (next <= MAX_FLOOR && next % STRATUM_SIZE === 0) {
    types = ['BOSS'];
  } else if (next <= MAX_FLOOR) {
    const pool = ROOM_TYPES.filter((t) => t !== 'ALTAR' || state.tower.history.at(-1) !== 'ALTAR');
    const count = 2 + Math.floor(Math.random() * 2);
    while (types.length < count && pool.length) {
      types.push(...pool.splice(Math.floor(Math.random() * pool.length), 1));
    }
  }
  state.tower.choices = types.map(portal);
  return state.tower.choices;
}

export function startRun(state) {
  Object.assign(state, createInitialState(state.difficultyMode), { mode: 'EXPLORE' });
  generateChoices(state);
}

function recordMilestones(state) {
  const depth = Math.abs(state.depth);
  for (const [mark, line] of MILESTONES) {
    if (depth < mark || state.tower.seenMilestones.includes(mark)) continue;
    state.tower.seenMilestones.push(mark);
    addLog(state, line);
  }
}

/** Custo da escada: luz, enxertos e sangramento. false = morreu no caminho. */
function payStairs(state, fx) {
  const { player, tower } = state;
  player.light = Math.max(0, player.light - LIGHT_DRAIN);
  tower.bonusLootActive = player.light < LOW_LIGHT;
  if (tower.bonusLootActive && !addStress(state, DARK_STRESS, fx)) return false;
  const passive = getGraftBonuses(player).passiveStressPerRoom;
  if (passive && !addStress(state, passive, fx)) return false;
  if (player.bleeding > 0) player.hp = Math.max(1, player.hp - player.bleeding * BLEED_PER_STAIR);
  return true;
}

function openRoom(state, type, fx) {
  const stratum = Math.floor((state.floor - 1) / STRATUM_SIZE);
  if (type === 'COMBAT' || type === 'BOSS') {
    const pick = type === 'BOSS' ? pickBossForFloor : pickEnemyForFloor;
    startCombat(state, pick(state.floor), stratum, fx);
    // o fallback de chefe reusa o inimigo base: precisa da marca para fechar o estrato
    if (type === 'BOSS') state.enemy.isBoss = true;
    return;
  }
  const loot = [];
  if (type === 'LOOT') {
    const count = state.tower.bonusLootActive ? 2 : 1;
    state.player.inventory.bandagem = (state.player.inventory.bandagem || 0) + count;
    loot.push(`Bandagem x${count}`);
  }
  state.mode = 'EVENT';
  state.event = { type, loot };
}

export function enterRoom(state, choiceId, fx) {
  if (state.mode !== 'EXPLORE' || state.modal !== null) return false;
  const choice = state.tower.choices.find((c) => c.id === choiceId);
  if (!choice) return false;
  state.floor = Math.min(MAX_FLOOR, state.floor + 1);
  state.depth = -getDepthForFloor(state.floor);
  state.tower.choices = [];
  state.tower.history.push(choice.type);
  recordMilestones(state);
  if (payStairs(state, fx)) openRoom(state, choice.type, fx);
  return true;
}

/** Sai da sala (cartões de evento, despojo e estrato) e volta à escada. */
export function continueDescent(state) {
  if (state.mode !== 'EVENT' && !isResting(state)) return false;
  Object.assign(state, { mode: 'EXPLORE', enemy: null, event: null, qte: null, combat: {} });
  generateChoices(state);
  return true;
}

export function endRun(state) {
  if (!isResting(state)) return false;
  Object.assign(state, { mode: 'MENU', enemy: null, event: null, qte: null, combat: {} });
  return true;
}
