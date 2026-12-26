// Motor ATB: lógica pura, zero DOM. Efeitos saem pelos callbacks `fx`.
import { spawnEnemy } from '../data/enemies.js';
import { PLAYER_SKILLS, BLOCK_SKILL_ID, getAvailableAttackSkills } from '../data/skills.js';
import { clamp } from '../state.js';

const ATB_MAX = 100;
const TELEGRAPH_AT = 75;
const START_ATB = 30;
const VIGOR_REGEN = 6.5;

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

/** Gancho da resolução do ataque inimigo (dano/QTE: fase futura). */
export function resolveEnemyAttackInit(state, skill, fx) {
  state.combat.pendingEnemySkill = skill;
  fx?.onEnemyAttack?.(skill);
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
  if (combat.submode !== 'ACTIVE') return;
  updatePlayer(state, gameDt);
  updateEnemy(state, gameDt, fx);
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
