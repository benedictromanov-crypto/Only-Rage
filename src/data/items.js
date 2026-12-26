// Itens: consumíveis (Z/X/C/B) e enxertos. Dados puros, zero DOM.

export const ITEMS = {
  bandagem: {
    id: 'bandagem',
    nome: 'Bandagem',
    key: 'Z',
    type: 'consumable',
    bleedingReduce: 2,
    hpHeal: 12,
    integrityRestore: 15,
    integrityRestoreTo: 'intact', // volta a 'intact' se a integridade passar de 60%
    integrityRestoreThreshold: 60,
  },
  ferro_cauterizar: {
    id: 'ferro_cauterizar',
    nome: 'Ferro de Cauterizar',
    key: 'X',
    type: 'consumable',
    bleedingClear: true,
    restoreOneWounded: { status: 'intact', integrity: 100 },
    hpCost: 10, // mínimo 1 HP
    estresse: 14,
  },
  elixir_luz: {
    id: 'elixir_luz',
    nome: 'Elixir de Luz',
    key: 'C',
    type: 'consumable',
    light: 40,
    lightMax: 100,
    estresse: -12,
  },
  moeda_osso: {
    id: 'moeda_osso',
    nome: 'Moeda de Osso',
    key: 'B',
    type: 'consumable',
    usage: 'Aposta de Sangue', // consumida em triggerBloodGamble (enemyAttack.js)
  },
};

export const GRAFTS = {
  enxerto_braco_carcereiro: {
    id: 'enxerto_braco_carcereiro',
    nome: 'Enxerto de Braço do Carcereiro',
    type: 'graft',
    slot: 'rightArm',
    bonusDmg: 9,
    bonusSever: 0.18,
    bonusBlockChance: 0,
    perfectParryOverride: false,
    passiveStressPerRoom: 4,
  },
};

export const getItem = (id) => ITEMS[id] ?? GRAFTS[id] ?? null;

// Soma os bônus de todos os enxertos equipados. Enxertos vazios (null) não contam.
export function getGraftBonuses(player) {
  const bonus = {
    bonusDmg: 0,
    bonusSever: 0,
    bonusBlockChance: 0,
    perfectParryOverride: false,
    passiveStressPerRoom: 0,
  };
  for (const id of Object.values(player.grafts)) {
    const graft = id ? GRAFTS[id] : null;
    if (!graft) continue;
    bonus.bonusDmg += graft.bonusDmg;
    bonus.bonusSever += graft.bonusSever;
    bonus.bonusBlockChance += graft.bonusBlockChance;
    bonus.perfectParryOverride ||= graft.perfectParryOverride;
    bonus.passiveStressPerRoom += graft.passiveStressPerRoom;
  }
  return bonus;
}
