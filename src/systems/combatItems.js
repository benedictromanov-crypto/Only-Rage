// Itens em combate e despojos da vitória. Lógica pura, zero DOM.
import { ITEMS, getItem } from '../data/items.js';
import { addStress } from './stress.js';

const ATB_MAX = 100;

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
    addStress(state, ITEMS.ferro_cauterizar.estresse, fx);
  } else if (itemId === ITEMS.elixir_luz.id) {
    player.light = Math.min(ITEMS.elixir_luz.lightMax, player.light + ITEMS.elixir_luz.light);
    addStress(state, ITEMS.elixir_luz.estresse, fx);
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
