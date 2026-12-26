// Resolução do ataque inimigo: aparo, aposta de sangue e impacto. Lógica pura, zero DOM.
import { clamp, addLog } from '../state.js';
import { startQTE, updateQTE, pressQTE } from './qte.js';
import { getGraftBonuses } from '../data/items.js';
import { addStress, STRESS_MAX } from './stress.js';

const COLLAPSE_AT = 185;
const GAMBLE_TIME = 0.65;
const GAMBLE_STRESS = 15;
const SEVER_STRESS = 24;
const WOUND_STRESS = 10;
const FALSE_ZONE_STRESS = 10;
const GUARD_FACTOR = 0.55;
const PARRY_FACTOR = 0.25;
const ADVANTAGE_FACTOR = 1.3;
const SEVERED_EXCESS_FACTOR = 1.3;
const LOW_VIGOR = 35;
const HIGH_STRESS = 100;
const BLEED_DPS = 1.5;
const BLEED_LOG_EVERY = 2.5;
const LIMB_NAMES = {
  eye: 'OLHO', rightArm: 'BRAÇO DIREITO', leftArm: 'BRAÇO ESQUERDO', legs: 'PERNAS',
};

const ADVANTAGE = {
  guarding: (p) => p.guarding,
  bleeding: (p) => p.bleeding > 0,
  low_vigor: (p) => p.vigor < LOW_VIGOR,
  high_stress: (p) => p.estresse >= HIGH_STRESS,
};

const GRAFT_STAT = { blockBonus: 'bonusBlockChance', dmgBonus: 'bonusDmg', severBonus: 'bonusSever' };
export const graftBonus = (player, stat) => getGraftBonuses(player)[GRAFT_STAT[stat]] ?? 0;

const hurt = (player, amount) => {
  player.hp = Math.max(0, player.hp - Math.round(amount));
};

function checkDeath(state, fx) {
  const { player } = state;
  if (state.mode === 'DEATH') return true; // infarto já resolvido em addStress
  if (player.hp > 0) return false;
  const cause = 'ferimentos';
  Object.assign(state, { mode: 'DEATH', deathCause: cause, deathLocation: state.depth, qte: null });
  state.combat.submode = 'DEATH';
  fx?.onPlayerDeath?.(cause);
  return true;
}

function severPlayerLimb(state, key, fx) {
  const { player } = state;
  player.limbs[key].status = 'severed';
  player.bleeding += 1;
  state.hitstopTimer = 0.07;
  state.slowMoTimer = 0.45;
  state.redPaletteTimer = 0.65;
  addLog(state, `DECEPADO: ${LIMB_NAMES[key]}!`);
  if (player.limbs.leftArm.status === 'severed' && player.limbs.rightArm.status === 'severed') {
    player.guarding = false;
    player.guardTimer = 0;
  }
  fx?.onPlayerLimbSevered?.(key);
}

/** Devolve o estresse gerado; o chamador aplica depois do dano. */
function damageLimb(state, key, mutilationRisk, fx) {
  const { player } = state;
  const limb = player.limbs[key];
  const loss = (28 + Math.random() * 24) * (0.6 + mutilationRisk) * (player.guarding ? 0.5 : 1);
  const grafted = limb.status === 'grafted';
  limb.integrity = Math.max(grafted ? 1 : 0, Math.round(limb.integrity - loss));
  if (grafted) return 0; // enxerto não cai
  if (limb.integrity === 0) {
    severPlayerLimb(state, key, fx);
    return SEVER_STRESS;
  }
  if (limb.integrity <= 60 && limb.status === 'intact') {
    limb.status = 'wounded';
    player.bleeding += 1;
    addLog(state, `FERIDO: ${LIMB_NAMES[key]}!`);
    return WOUND_STRESS;
  }
  return 0;
}

/** blockOutcome: 'none' (não aparado) | 'normal' | 'critical'. */
export function applyEnemyHit(state, enemySkill, blockOutcome, fx) {
  const { player } = state;
  // condições avaliadas antes de o golpe alterar o jogador
  let damage = enemySkill.dano * (ADVANTAGE[enemySkill.advantageousVs]?.(player) ? ADVANTAGE_FACTOR : 1);

  if (blockOutcome !== 'none') {
    const oneArm = player.limbs.leftArm.status === 'severed' && !player.grafts.leftArm;
    if (blockOutcome === 'normal' || oneArm) hurt(player, damage * PARRY_FACTOR);
    return { isSever: false };
  }

  const key = enemySkill.targetPlayerLimb;
  const limb = player.limbs[key];
  if (player.guarding) damage *= GUARD_FACTOR;
  let limbStress = 0;
  if (limb?.status === 'severed') {
    damage *= SEVERED_EXCESS_FACTOR;
    player.bleeding += 1;
  } else if (limb) {
    limbStress = damageLimb(state, key, enemySkill.mutilationRisk, fx);
  }
  hurt(player, damage);
  addStress(state, enemySkill.estresse + limbStress, fx); // após o dano: infarto deixa 1 HP
  return { isSever: limbStress === SEVER_STRESS };
}

export function updateBleeding(state, gameDt, fx) {
  const { player } = state;
  if (!(player.bleeding > 0) || gameDt <= 0) return;
  player.hp = Math.max(0, player.hp - player.bleeding * BLEED_DPS * gameDt);
  player.bleedTickAccum += gameDt;
  if (player.bleedTickAccum >= BLEED_LOG_EVERY) {
    player.bleedTickAccum -= BLEED_LOG_EVERY;
    addLog(state, `SANGRANDO! (-${Math.round(player.bleeding * BLEED_DPS * BLEED_LOG_EVERY)} HP)`);
  }
  checkDeath(state, fx);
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
    const hit = applyEnemyHit(state, skill, 'none', fx);
    checkDeath(state, fx);
    return hit;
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
  else addStress(state, GAMBLE_STRESS, fx);
  if (checkDeath(state, fx)) return true; // infarto antes de abrir o QTE
  openParryQTE(state);
  return true;
}

export function resolveParryResult(state, result, fx) {
  const { player, combat } = state;
  if (result === 'false_miss') { // golpe pleno: sem guarda, +10 estresse no impacto
    const skill = combat.pendingEnemySkill;
    combat.pendingEnemySkill = { ...skill, estresse: skill.estresse + FALSE_ZONE_STRESS };
    Object.assign(player, { guarding: false, guardTimer: 0 });
  }
  if (result === 'miss' || result === 'false_miss') {
    startEnemyAttack(state, fx);
    return;
  }
  combat.submode = 'ACTIVE';
  applyEnemyHit(state, combat.pendingEnemySkill, result, fx);
  if (result === 'critical') {
    player.atb = clamp(0, 100, player.atb + 35);
    addStress(state, -10, fx);
    state.slowMoTimer = 0.18;
    state.hitstopTimer = 0.055;
    addLog(state, 'APARO PERFEITO!');
  } else {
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
