// Resolução do ataque inimigo: aparo, aposta de sangue e impacto. Lógica pura, zero DOM.
import { clamp, addLog } from '../state.js';
import { startQTE, updateQTE, pressQTE } from './qte.js';

const STRESS_MAX = 200;
const COLLAPSE_AT = 185;
const GAMBLE_TIME = 0.65;
const GAMBLE_STRESS = 15;
const GUARD_FACTOR = 0.55;
const PARRY_FACTOR = 0.25;

// enxertos ainda sem dados: soma 0 até a fase deles
export const graftBonus = (player, stat) => Object.values(player.grafts)
  .reduce((sum, g) => sum + (g?.[stat] ?? 0), 0);

export const addStressRaw = (player, amount) => { // Fase 15: trocar por addStress
  player.estresse = clamp(0, STRESS_MAX, player.estresse + amount);
};

const hurt = (player, amount) => {
  player.hp = Math.max(0, player.hp - Math.round(amount));
};

function checkDeath(state, fx) {
  const { player } = state;
  const cause = (player.hp <= 0 && 'ferimentos') || (player.estresse >= STRESS_MAX && 'infarto');
  if (!cause) return false;
  Object.assign(state, { mode: 'DEATH', deathCause: cause, deathLocation: state.depth, qte: null });
  state.combat.submode = 'DEATH';
  fx?.onPlayerDeath?.(cause);
  return true;
}

export function openParryQTE(state) {
  state.combat.submode = 'ENEMY_QTE_BLOCK';
  startQTE(state, 1, state.floor);
}

/** true = janela de aposta aberta (só para golpe grave). */
export function openBloodGamble(state, skill) {
  const { player, combat } = state;
  const grave = skill.dano >= 18 || skill.mutilationRisk >= 0.25;
  const hasCoin = player.inventory.moeda_osso > 0;
  if (!grave || !(hasCoin || player.estresse < STRESS_MAX)) return false;
  combat.submode = 'BLOOD_GAMBLE';
  combat.bloodGambleTimer = GAMBLE_TIME;
  combat.collapseWarning = !hasCoin && player.estresse >= COLLAPSE_AT;
  if (combat.collapseWarning) addLog(state, 'COLAPSO!');
  return true;
}

export function startEnemyAttack(state, fx) {
  const { player, combat } = state;
  const skill = combat.pendingEnemySkill;
  combat.submode = 'ENEMY_ATTACK_ANIM';
  const impact = () => {
    hurt(player, skill.dano * (player.guarding ? GUARD_FACTOR : 1));
    addStressRaw(player, skill.estresse);
    checkDeath(state, fx);
    return {};
  };
  const done = () => {
    if (state.mode === 'COMBAT') combat.submode = 'ACTIVE';
  };
  if (fx?.onEnemyAttack?.(skill, impact, done)) return;
  impact(); // câmera ocupada: resolve sem animar
  done();
}

/** Tecla B. Moeda de osso primeiro; sem moeda, paga em estresse (pode matar). */
export function triggerBloodGamble(state, fx) {
  const { player, combat } = state;
  if (state.mode !== 'COMBAT' || combat.submode !== 'BLOOD_GAMBLE') return false;
  combat.bloodGambleTimer = 0;
  if (player.inventory.moeda_osso > 0) player.inventory.moeda_osso -= 1;
  else addStressRaw(player, GAMBLE_STRESS);
  if (checkDeath(state, fx)) return true; // infarto antes de abrir o QTE
  openParryQTE(state);
  return true;
}

export function resolveParryResult(state, result, fx) {
  const { player, combat } = state;
  if (result === 'miss' || result === 'false_miss') {
    startEnemyAttack(state, fx);
    return;
  }
  const { dano } = combat.pendingEnemySkill;
  combat.submode = 'ACTIVE';
  if (result === 'critical') {
    const oneArm = player.limbs.leftArm.status === 'severed' && !player.grafts.leftArm;
    if (oneArm) hurt(player, dano * PARRY_FACTOR);
    player.atb = clamp(0, 100, player.atb + 35);
    addStressRaw(player, -10);
    state.slowMoTimer = 0.18;
    state.hitstopTimer = 0.055;
    addLog(state, 'APARO PERFEITO!');
  } else {
    hurt(player, dano * PARRY_FACTOR);
    addLog(state, 'APARADO!');
  }
  fx?.onParry?.(result);
  checkDeath(state, fx);
}

/** Espaço durante o QTE. */
export function pressParry(state, fx) {
  if (state.mode !== 'COMBAT' || state.combat.submode !== 'ENEMY_QTE_BLOCK') return false;
  const result = pressQTE(state);
  if (result) resolveParryResult(state, result, fx);
  return true;
}

export function updateEnemyAttack(state, rawDt, fx) {
  const { combat } = state;
  if (combat.submode === 'ENEMY_QTE_BLOCK') {
    const result = updateQTE(state, rawDt);
    if (result) resolveParryResult(state, result, fx);
  } else if (combat.submode === 'BLOOD_GAMBLE') {
    combat.bloodGambleTimer = Math.max(0, combat.bloodGambleTimer - rawDt);
    if (combat.bloodGambleTimer === 0) startEnemyAttack(state, fx);
  }
}
