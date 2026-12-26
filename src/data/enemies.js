// Inimigos: dados estáticos + spawn com escala por andar (stratum).
// Asset `head_intact.png` tem U+200B no nome; escapado abaixo para bater com o disco.

const BASE = 'assets/enemies';

const ENEMIES = {
  carcereiro_fenda: {
    id: 'carcereiro_fenda',
    nome: 'Carcereiro da Fenda',
    isBoss: false,
    minFloor: 1,
    maxFloor: 3,
    hpGlobal: 160,
    baseAtbSpeed: 15.5,
    masterSrc: `${BASE}/carcereiro_fenda/carcereiro_fenda_master.png`,
    limbs: {
      // rightArm = lado ESQUERDO da imagem; leftArm = lado DIREITO
      legs: {
        nome: 'Pernas',
        zIndex: 1,
        intactSrc: `${BASE}/carcereiro_fenda/legs_intact.png`,
        severedSrc: `${BASE}/carcereiro_fenda/legs_severed.png`,
        hp: 58,
        evasion: 10,
        severable: true,
        hitbox: { left: 26, top: 64, width: 48, height: 34 },
        onSeverEffect: 'slow_atb',
      },
      torso: {
        nome: 'Torso',
        zIndex: 2,
        intactSrc: `${BASE}/carcereiro_fenda/torso_intact.png`,
        severedSrc: `${BASE}/carcereiro_fenda/torso_severed.png`,
        hp: 120,
        evasion: 0,
        severable: false,
        hitbox: { left: 30, top: 26, width: 40, height: 40 },
        onSeverEffect: null,
      },
      head: {
        nome: 'Cabeça',
        zIndex: 3,
        intactSrc: `${BASE}/carcereiro_fenda/\u200Bhead_intact.png`,
        severedSrc: `${BASE}/carcereiro_fenda/head_severed.png`,
        hp: 46,
        evasion: 36,
        severable: true,
        hitbox: { left: 39, top: 5, width: 22, height: 22 },
        onSeverEffect: 'instant_kill',
      },
      leftArm: {
        nome: 'Braço Esquerdo',
        zIndex: 4,
        intactSrc: `${BASE}/carcereiro_fenda/left_arm_intact.png`,
        severedSrc: `${BASE}/carcereiro_fenda/left_arm_severed.png`,
        hp: 52,
        evasion: 14,
        severable: true,
        hitbox: { left: 68, top: 24, width: 28, height: 44 },
        onSeverEffect: 'disable_attack',
      },
      rightArm: {
        nome: 'Braço Direito',
        zIndex: 5,
        intactSrc: `${BASE}/carcereiro_fenda/right_arm_intact.png`,
        severedSrc: `${BASE}/carcereiro_fenda/right_arm_severed.png`,
        hp: 62,
        evasion: 12,
        severable: true,
        hitbox: { left: 4, top: 22, width: 28, height: 48 },
        graftDropId: 'enxerto_braco_carcereiro',
        onSeverEffect: 'disable_attack',
      },
    },
    skills: [
      {
        id: 'cutelo_vertical',
        limbKey: 'rightArm',
        dano: 32,
        estresse: 16,
        mutilationRisk: 0.45,
        targetPlayerLimb: 'rightArm',
        telegraphLabel: 'CUTELO!',
        canvasAnim: 'vertical',
        advantageousVs: 'guarding',
        disadvantageousVs: 'parry',
      },
      {
        id: 'gancho_puxao',
        limbKey: 'leftArm',
        dano: 20,
        estresse: 12,
        mutilationRisk: 0.34,
        targetPlayerLimb: 'leftArm',
        telegraphLabel: 'GANCHO',
        canvasAnim: 'horizontal',
        advantageousVs: 'bleeding',
        disadvantageousVs: 'guarding',
      },
      {
        id: 'investida_botas',
        limbKey: 'legs',
        dano: 18,
        estresse: 8,
        mutilationRisk: 0.24,
        targetPlayerLimb: 'legs',
        telegraphLabel: 'AVANÇO',
        canvasAnim: 'thrust',
        advantageousVs: 'low_vigor',
        disadvantageousVs: 'parry',
      },
      {
        id: 'encarada_grade',
        limbKey: 'head',
        dano: 10,
        estresse: 26,
        mutilationRisk: 0.28,
        targetPlayerLimb: 'eye',
        telegraphLabel: 'OLHAR',
        canvasAnim: 'crescent',
        advantageousVs: 'high_stress',
        disadvantageousVs: 'low_stress',
      },
    ],
  },
};

const LIMB_KEYS = ['legs', 'torso', 'head', 'leftArm', 'rightArm'];

export function spawnEnemy(id, stratum = 0) {
  const base = ENEMIES[id];
  if (!base) throw new Error(`spawnEnemy: id desconhecido "${id}"`);

  const e = structuredClone(base);
  const scale = stratum > 0;

  e.stratum = stratum;
  e.hpGlobal = scale ? Math.round(base.hpGlobal * (1 + stratum * 0.28)) : base.hpGlobal;
  e.maxHpGlobal = e.hpGlobal;
  e.nome = scale ? `${base.nome} · Eco` : base.nome;

  // HP oculto por membro (não exposto na UI)
  e.maxHp = {};
  for (const key of LIMB_KEYS) {
    e.maxHp[key] = e.limbs[key].hp;
  }

  for (const s of e.skills) {
    if (scale) s.dano = Math.round(base.skills.find((b) => b.id === s.id).dano * (1 + stratum * 0.22));
  }

  e.severed = false;
  e.visualDamaged = false;
  e.atb = 0;
  e.atbSpeed = e.baseAtbSpeed;
  e.legsSeveredMult = 1;
  e.phaseMult = 1;
  e.bossPhase2Triggered = false;
  e.pendingSkill = null;
  e.pendingLimb = null;
  e.selectedLimb = 'torso';

  return e;
}

export function pickEnemyForFloor(floor) {
  const pool = Object.values(ENEMIES).filter((en) => !en.isBoss && floor >= en.minFloor && floor <= en.maxFloor);
  if (pool.length) return pool[Math.floor(Math.random() * pool.length)].id;
  // fallback: sem cadastro para o andar, reusa o inimigo base (escala via stratum)
  return 'carcereiro_fenda';
}

export function pickBossForFloor(floor) {
  const bosses = Object.values(ENEMIES).filter((en) => en.isBoss && floor >= en.minFloor && floor <= en.maxFloor);
  if (bosses.length) return bosses[0].id;
  // fallback: sem boss cadastrado para o andar, reusa o base (escala via stratum)
  return 'carcereiro_fenda';
}

export { ENEMIES };
