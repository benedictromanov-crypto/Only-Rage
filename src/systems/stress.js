// Estresse: Resolve Check e Infarto. Lógica pura, zero DOM.
import { clamp, addLog } from '../state.js';

export const STRESS_MAX = 200;
const RESOLVE_AT = 100;
const CALM_AT = 50;
const PARANOIA_CHANCE = 0.7;
const BANNER_TIME = 2.2;

function banner(state, text) {
  state.combat.resolveBanner = { text, timer: BANNER_TIME };
  addLog(state, text);
}

/** false = o coração parou (morte). */
export function addStress(state, amount, fx) {
  const { player } = state;
  if (state.mode === 'DEATH') return false;
  player.estresse = clamp(0, STRESS_MAX, player.estresse + amount);
  if (player.estresse <= CALM_AT && player.mentalState === 'paranoico') player.mentalState = 'normal';

  if (player.estresse >= STRESS_MAX) {
    if (!player.heartAttackSurvived && player.hp > 1) {
      Object.assign(player, { hp: 1, estresse: 150, heartAttackSurvived: true });
      state.redPaletteTimer = 0.9;
      state.slowMoTimer = 0.35;
      banner(state, 'COLAPSO CARDÍACO');
      return true;
    }
    const cause = player.hp <= 0 ? 'ferimentos' : 'infarto';
    Object.assign(state, { mode: 'DEATH', deathCause: cause, deathLocation: state.depth, qte: null });
    state.combat.submode = 'DEATH';
    fx?.onPlayerDeath?.(cause);
    return false;
  }

  if (player.estresse >= RESOLVE_AT && player.mentalState === 'normal') {
    if (Math.random() < PARANOIA_CHANCE) {
      player.mentalState = 'paranoico';
      banner(state, 'PARANOIA');
    } else {
      player.mentalState = 'furia_lucida';
      player.furiaCombatsLeft = 2;
      banner(state, 'FÚRIA LÚCIDA');
    }
  }
  return true;
}
