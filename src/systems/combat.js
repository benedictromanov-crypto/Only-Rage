// Motor ATB: lógica pura, zero DOM. Efeitos saem pelos callbacks `fx`.
import { spawnEnemy } from '../data/enemies.js';
import {
  PLAYER_SKILLS, BLOCK_SKILL_ID, getAvailableAttackSkills, getSkillEffectiveness,
} from '../data/skills.js';
import { clamp, addLog } from '../state.js';
import { ITEMS, getItem } from '../data/items.js';
import { rollParryQTE } from './qte.js';
import {
  graftBonus, addStressRaw, openParryQTE, openBloodGamble, startEnemyAttack, updateEnemyAttack,
  updateBleeding,
} from './enemyAttack.js';

export { triggerBloodGamble, pressParry, applyEnemyHit } from './enemyAttack.js';

const ATB_MAX = 100;
const TELEGRAPH_AT = 75;
const START_ATB = 30;
const VIGOR_REGEN = 6.5;
const MISS_ATB_BONUS = 8;

const FALLBACK_SKILL = {
  id: 'investida_coto',
  limbKey: 'torso',
  dano: 9,
  estresse: 6,
  mutilationRisk: 0.05,
  telegraphLabel: 'Investida de Coto',
  canvasAnim: 'headbutt',
};

const isSevered = (player, key) => player.limbs[key].status === 'severed';

export function recomputeEnemyAtbSpeed(enemy) {
  enemy.atbSpeed = enemy.baseAtbSpeed * enemy.phaseMult * enemy.legsSeveredMult;
  return enemy.atbSpeed;
}

export function startCombat(state, enemyId, stratum = 0, fx) {
  state.mode = 'COMBAT';
  state.enemy = spawnEnemy(enemyId, stratum);
  Object.assign(state.player, {
    atb: START_ATB, guarding: false, guardTimer: 0, bleedTickAccum: 0,
  });
  state.slowMoTimer = 0;
  state.redPaletteTimer = 0;
  state.hitstopTimer = 0;
  state.qte = null;
  state.combat = {
    submode: 'ACTIVE',
    severedLoot: [],
    lootSummary: null,
    bloodGambleTimer: 0,
    pendingEnemySkill: null,
    resolveBanner: null,
    stratumClearInfo: null,
  };
  fx?.onCombatStart?.(state.enemy);
}

function pickEnemySkill(enemy) {
  const usable = enemy.skills.filter((s) => !enemy.limbs[s.limbKey]?.severed);
  return usable.length ? usable[Math.floor(Math.random() * usable.length)] : FALLBACK_SKILL;
}

/** Aparo por sorte; falhou em golpe grave: aposta de sangue; senão, o golpe vem. */
export function resolveEnemyAttackInit(state, skill, fx) {
  state.combat.pendingEnemySkill = skill;
  const parry = rollParryQTE(state, skill, graftBonus(state.player, 'blockBonus'));
  if (parry.triggered) openParryQTE(state);
  else if (!openBloodGamble(state, skill)) startEnemyAttack(state, fx);
}

function updatePlayer(state, gameDt) {
  const { player } = state;
  if (player.guardTimer > 0) {
    player.guardTimer = Math.max(0, player.guardTimer - gameDt);
    if (player.guardTimer === 0) player.guarding = false;
  }
  const speed = (15 + player.agilidade * 1.1)
    * (isSevered(player, 'legs') ? 0.65 : 1)
    * (player.vigor >= 65 ? 1.08 : 1);
  player.atb = clamp(0, ATB_MAX, player.atb + speed * gameDt);
  player.vigor = clamp(0, player.maxVigor, player.vigor + VIGOR_REGEN * gameDt);
}

function updateEnemy(state, gameDt, fx) {
  const { player, enemy } = state;
  const slow = state.difficultyMode === 'folego' && player.atb >= ATB_MAX ? 0.5 : 1;
  enemy.atb = clamp(0, ATB_MAX, enemy.atb + enemy.atbSpeed * slow * gameDt);

  if (enemy.atb >= TELEGRAPH_AT && !enemy.pendingSkill) {
    enemy.pendingSkill = pickEnemySkill(enemy);
    enemy.pendingLimb = enemy.pendingSkill.limbKey;
    fx?.onTelegraph?.(enemy.pendingSkill);
  }
  if (enemy.atb < ATB_MAX) return;

  // membro pode ter sido decepado depois da telegrafia: sorteia de novo
  let skill = enemy.pendingSkill;
  if (enemy.limbs[skill.limbKey]?.severed) skill = pickEnemySkill(enemy);
  enemy.atb = 0;
  enemy.pendingSkill = null;
  enemy.pendingLimb = null;
  resolveEnemyAttackInit(state, skill, fx);
}

export function updateCombat(state, gameDt, rawDt, fx) {
  if (state.mode !== 'COMBAT' || !state.enemy) return;
  const { combat } = state;
  if (combat.resolveBanner) {
    combat.resolveBanner.timer -= rawDt;
    if (combat.resolveBanner.timer <= 0) combat.resolveBanner = null;
  }
  if (combat.submode !== 'VICTORY') updateBleeding(state, gameDt, fx);
  if (state.mode !== 'COMBAT') return; // morreu sangrando
  if (combat.submode !== 'ACTIVE') {
    updateEnemyAttack(state, rawDt, fx);
    return;
  }
  updatePlayer(state, gameDt);
  updateEnemy(state, gameDt, fx);
}

/** Uso de item em combate (Z/X/C). true = usado; consome o item e zera o ATB. */
export function useItemInCombat(state, itemId, fx) {
  const { player, combat } = state;
  if (state.mode !== 'COMBAT' || combat.submode !== 'ACTIVE') return false;
  if (!(player.atb >= ATB_MAX) || !((player.inventory[itemId] || 0) > 0)) return false;
  const item = getItem(itemId);
  if (!item || item.type !== 'consumable') return false;

  player.inventory[itemId] -= 1;
  player.atb = 0;

  if (itemId === ITEMS.bandagem.id) {
    player.bleeding = Math.max(0, player.bleeding - ITEMS.bandagem.bleedingReduce);
    player.hp = Math.min(player.maxHp, player.hp + ITEMS.bandagem.hpHeal);
    const limb = lowestWounded(player);
    if (limb) {
      limb.integrity = Math.min(100, limb.integrity + ITEMS.bandagem.integrityRestore);
      if (limb.integrity > ITEMS.bandagem.integrityRestoreThreshold) limb.status = 'intact';
    }
  } else if (itemId === ITEMS.ferro_cauterizar.id) {
    player.bleeding = 0;
    const limb = lowestWounded(player);
    if (limb) Object.assign(limb, ITEMS.ferro_cauterizar.restoreOneWounded);
    player.hp = Math.max(1, player.hp - ITEMS.ferro_cauterizar.hpCost);
    addStressRaw(player, ITEMS.ferro_cauterizar.estresse);
  } else if (itemId === ITEMS.elixir_luz.id) {
    player.light = Math.min(ITEMS.elixir_luz.lightMax, player.light + ITEMS.elixir_luz.light);
    addStressRaw(player, ITEMS.elixir_luz.estresse);
  }
  fx?.onItemUsed?.(itemId);
  return true;
}

// membro 'wounded' com menor integridade (empate: ordem de declaração)
function lowestWounded(player) {
  return Object.values(player.limbs)
    .filter((l) => l.status === 'wounded')
    .reduce((low, l) => (!low || l.integrity < low.integrity ? l : low), null);
}

/** Fim de luta vencida: loot, suprimento e fase seguinte. */
export function finalizeCombatVictory(state) {
  const { player, enemy, combat } = state;
  for (const id of combat.severedLoot) player.inventory[id] = (player.inventory[id] || 0) + 1;
  combat.severedLoot = [];

  // suprimento extra: bônus quando a luz está baixa
  const bonus = player.light < 30 ? 2 : 1;
  player.inventory.bandagem = (player.inventory.bandagem || 0) + bonus;

  if (player.furiaCombatsLeft > 0) {
    player.furiaCombatsLeft -= 1;
    if (player.furiaCombatsLeft === 0) player.mentalState = 'normal';
  }

  if (enemy?.isBoss) {
    if (state.floor >= 100) state.mode = 'VICTORY';
    else combat.submode = 'STRATUM_CLEAR';
  } else {
    combat.submode = 'LOOT_SUMMARY';
  }
}

/** true = habilidade aceita. */
export function triggerPlayerSkill(state, skillId, fx) {
  const { player, enemy, combat } = state;
  if (state.mode !== 'COMBAT' || !enemy) return false;
  if (combat.submode !== 'ACTIVE' || !(player.atb >= ATB_MAX)) return false;

  if (skillId === BLOCK_SKILL_ID) {
    if (isSevered(player, 'leftArm') && isSevered(player, 'rightArm')) return false;
    const { vigorCost, guardDuration } = PLAYER_SKILLS[BLOCK_SKILL_ID];
    player.atb = 0;
    player.vigor = Math.max(0, player.vigor - vigorCost);
    player.guarding = true;
    player.guardTimer = guardDuration;
    fx?.onGuardRaised?.();
    return true;
  }

  // sem os dois braços, só a Cabeçada
  if (isSevered(player, 'leftArm') && isSevered(player, 'rightArm')
    && skillId !== 'cabecada_desesperada') return false;
  const skill = getAvailableAttackSkills(player).find((s) => s.id === skillId);
  if (!skill || player.vigor < skill.vigorCost) return false;
  player.atb = 0;
  player.guarding = false;
  player.guardTimer = 0;
  player.vigor -= skill.vigorCost;
  combat.submode = 'ATTACK_ANIM';
  fx?.onStartPlayerAttack?.(enemy.selectedLimb, skill);
  return true;
}

function shieldFactor(enemy, targetKey, skill) {
  const shield = Object.values(enemy.limbs).find((m) => m.protectsLimb === targetKey && !m.severed);
  if (!shield) return 1;
  return 1 - Math.max(0, (shield.protectionRatio || 0.55) - (skill.pierceShield || 0));
}

function severLimb(state, targetKey, limb, fx) {
  const { player, enemy, combat } = state;
  limb.severed = true;
  limb.hp = 0;
  state.hitstopTimer = 0.055;
  state.slowMoTimer = 0.52;
  state.redPaletteTimer = 0.68;
  fx?.onEnemyLimbSevered?.(targetKey, limb);
  if (limb.graftDropId) combat.severedLoot.push(limb.graftDropId);

  // 'disable_attack': pickEnemySkill já ignora membro decepado
  if (limb.onSeverEffect === 'slow_atb') {
    enemy.legsSeveredMult = 0.55;
    recomputeEnemyAtbSpeed(enemy);
  } else if (limb.onSeverEffect === 'instant_kill') {
    enemy.hpGlobal = 0;
  } else if (limb.onSeverEffect === 'boss_head_break') {
    enemy.hpGlobal = Math.max(0, enemy.hpGlobal - 80);
  }

  if (enemy.pendingLimb !== targetKey) return;
  enemy.pendingSkill = null;
  enemy.pendingLimb = null;
  enemy.atb = 0;
  player.atb = clamp(0, ATB_MAX, player.atb + 30);
  addStressRaw(player, -8);
  addLog(state, 'INTERRUPÇÃO! (+30 ATB)');
}

/** Resolve o golpe no frame de impacto. Vitória: quem chama aciona `fx.onCombatVictory`. */
export function executePlayerSkillImpact(state, targetKey, skill, fx) {
  const { player, enemy } = state;
  if (enemy.limbs[targetKey]?.severed) targetKey = 'torso';
  const limb = enemy.limbs[targetKey];
  if (skill.stressCost) addStressRaw(player, skill.stressCost);

  const precision = clamp(20, 96, 82 + player.agilidade * 1.6 + skill.precisionMod
    - limb.evasion - (isSevered(player, 'eye') ? 18 : 0));
  if (Math.random() * 100 >= precision) {
    enemy.atb = Math.min(99, enemy.atb + MISS_ATB_BONUS);
    addLog(state, 'ERROU!');
    return { hit: false, isEffective: false, isSever: false, defeated: false };
  }

  const effectiveness = getSkillEffectiveness(skill.id, targetKey);
  const armPenalty = isSevered(player, 'rightArm') && skill.id !== 'cabecada_desesperada' ? 0.55 : 1;
  const damage = (skill.baseDmg + player.forca * 1.8 + graftBonus(player, 'dmgBonus'))
    * armPenalty * effectiveness * shieldFactor(enemy, targetKey, skill);
  const maxHp = enemy.maxHp[targetKey];

  limb.hp = Math.max(0, limb.hp - damage); // HP oculto
  enemy.hpGlobal = Math.max(0, enemy.hpGlobal - damage * (targetKey === 'torso' ? 1 : 0.58));
  if (limb.hp <= maxHp * 0.5) limb.visualDamaged = true;

  const threshold = clamp(0.10, 0.45, 0.14 + skill.severBonus + graftBonus(player, 'severBonus'));
  const isSever = Boolean(limb.severable && !limb.severed && limb.hp <= maxHp * threshold);
  if (isSever) severLimb(state, targetKey, limb, fx);

  if (enemy.isBoss && !enemy.bossPhase2Triggered
    && enemy.hpGlobal > 0 && enemy.hpGlobal <= enemy.maxHpGlobal * 0.5) {
    enemy.bossPhase2Triggered = true;
    enemy.phaseMult = 1.25;
    recomputeEnemyAtbSpeed(enemy);
  }

  return { hit: true, isEffective: effectiveness > 1, isSever, defeated: enemy.hpGlobal <= 0 };
}
