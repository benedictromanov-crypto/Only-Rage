export const PLAYER_SKILLS = {
  corte_vertical: {
    id: 'corte_vertical',
    key: 'Q',
    nome: 'Corte Vertical',
    curto: 'Vertical',
    vigorCost: 16,
    baseDmg: 22,
    precisionMod: 4,
    severBonus: 0.10,
    pierceShield: 0,
    canvasAnim: 'vertical',
    desc: 'Eficiente em braços e torso',
    multipliers: { rightArm: 1.35, leftArm: 1.35, torso: 1.35, head: 0.65, legs: 0.65 },
  },
  corte_horizontal: {
    id: 'corte_horizontal',
    key: 'W',
    nome: 'Corte Horizontal',
    curto: 'Horizontal',
    vigorCost: 16,
    baseDmg: 21,
    precisionMod: 6,
    severBonus: 0.12,
    pierceShield: 0,
    canvasAnim: 'horizontal',
    desc: 'Eficiente em cabeça e pernas',
    multipliers: { head: 1.40, legs: 1.40, torso: 0.60, rightArm: 0.75, leftArm: 0.75 },
  },
  estocar: {
    id: 'estocar',
    key: 'E',
    nome: 'Estocar',
    curto: 'Estocar',
    vigorCost: 18,
    baseDmg: 26,
    precisionMod: 10,
    severBonus: 0.0,
    pierceShield: 0.50,
    canvasAnim: 'thrust',
    desc: 'Perfura torso e escudos',
    multipliers: { torso: 1.55, head: 0.75, rightArm: 0.65, leftArm: 0.65, legs: 0.65 },
  },
  corte_crescente: {
    id: 'corte_crescente',
    key: 'R',
    nome: 'Corte Crescente',
    curto: 'Crescente',
    vigorCost: 24,
    baseDmg: 27,
    precisionMod: 0,
    severBonus: 0.22,
    pierceShield: 0,
    canvasAnim: 'crescent',
    desc: 'Baixo p/ cima — arranca braços',
    multipliers: { rightArm: 1.65, leftArm: 1.65, torso: 0.85, head: 0.70, legs: 0.70 },
  },
  bloqueio: {
    id: 'bloqueio',
    key: 'Space',
    nome: 'Bloqueio',
    curto: 'Bloqueio',
    vigorCost: 10,
    guardDuration: 3.0,
    desc: 'Reduz dano; pode abrir Parry QTE',
  },
  cabecada_desesperada: {
    id: 'cabecada_desesperada',
    key: 'Q',
    nome: 'Cabeçada Desesperada',
    curto: 'Cabeçada',
    vigorCost: 8,
    baseDmg: 10,
    precisionMod: -8,
    stressCost: 8,
    severBonus: 0,
    pierceShield: 0,
    canvasAnim: 'headbutt',
    desc: 'Último recurso sem braços',
    multipliers: { rightArm: 1.0, leftArm: 1.0, torso: 1.0, head: 1.0, legs: 1.0 },
  },
};

export const SKILL_ORDER = ['corte_vertical', 'corte_horizontal', 'estocar', 'corte_crescente'];

export const BLOCK_SKILL_ID = 'bloqueio';

export function getSkillEffectiveness(skillId, limbKey) {
  const skill = PLAYER_SKILLS[skillId];
  if (!skill || !skill.multipliers) return 1;
  return skill.multipliers[limbKey] ?? 1;
}

export function getAvailableAttackSkills(player) {
  const ids = [...SKILL_ORDER];
  const limbs = player?.limbs ?? {};
  if (limbs.leftArm?.status === 'severed' && limbs.rightArm?.status === 'severed') {
    ids.push('cabecada_desesperada');
  }
  return ids.map((id) => PLAYER_SKILLS[id]);
}
