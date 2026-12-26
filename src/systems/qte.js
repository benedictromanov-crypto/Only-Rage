// QTE de aparo: ponteiro em volta única (0° → 360°, sem wraparound). Lógica pura, zero DOM.
import { clamp } from '../state.js';

const ZONE_MIN = 75;
const ZONE_MAX = 345;
const ZONE_SIZE = 38;
const CRIT_SIZE = 12;
const ZONE_GAP = 18;
const MAX_ZONES = 3;
const BASE_SPEED = 305;
const COOLDOWN = 0.08;
const FINISH_GUARD = 0.15;

export function rollParryQTE(state, enemySkill, graftBlockBonus = 0) {
  const { player } = state;
  const penBracoEsq = player.limbs.leftArm.status === 'severed' ? 22 : 0;
  let base = 18 + player.sorte * 4 + player.agilidade * 3 - player.estresse * 0.30
    - penBracoEsq + graftBlockBonus;
  if (!player.guarding && enemySkill.disadvantageousVs !== 'parry') base *= 0.25;
  if (player.mentalState === 'furia_lucida' && player.furiaCombatsLeft > 0) base += 20;
  const chance = clamp(12, 92, base);
  return { triggered: Math.random() * 100 < chance, chance: Math.round(chance) };
}

// cortes ordenados repartem a folga: sem sobreposição, sempre dentro de [75, 345]
function placeZones(count, size) {
  const slack = ZONE_MAX - ZONE_MIN - count * size - (count - 1) * ZONE_GAP;
  const cuts = Array.from({ length: count }, () => Math.random() * slack).sort((a, b) => a - b);
  return cuts.map((cut, i) => ({ start: ZONE_MIN + i * (size + ZONE_GAP) + cut, size }));
}

export function startQTE(state, zonesCount, floor, options = {}) {
  const level = floor ?? state.floor;
  const easy = state.difficultyMode === 'folego';
  const scale = easy ? 1.25 : 1;
  const speed = BASE_SPEED * (1 + clamp(0, 0.40, (level / 10) * 0.22)) * (easy ? 0.85 : 1);
  const paranoid = state.player.mentalState === 'paranoico';
  const count = clamp(1, MAX_ZONES, zonesCount || 1);
  const placed = placeZones(count + (paranoid ? 1 : 0), ZONE_SIZE * scale);
  const falseZone = paranoid
    ? placed.splice(Math.floor(Math.random() * placed.length), 1)[0]
    : null;
  const critSize = CRIT_SIZE * scale;
  state.qte = {
    ...options,
    active: true,
    angle: 0,
    speed,
    zones: placed.map((z) => ({ ...z, critStart: z.start + (z.size - critSize) / 2, critSize })),
    falseZone,
    index: 0,
    allCritical: true,
    result: null,
    cooldownLock: COOLDOWN,
    justFinishedGuard: 0,
  };
  return state.qte;
}

const inside = (angle, start, size) => angle >= start && angle <= start + size;

function finish(qte, result) {
  qte.active = false;
  qte.result = result;
  qte.justFinishedGuard = FINISH_GUARD;
  return result;
}

/** Retorna o resultado quando o tempo acaba; senão null. */
export function updateQTE(state, rawDt) {
  const { qte } = state;
  if (!qte?.active) return null;
  qte.cooldownLock = Math.max(0, qte.cooldownLock - rawDt);
  qte.angle = Math.min(360, qte.angle + qte.speed * rawDt);
  const zone = qte.zones[qte.index];
  return qte.angle > zone.start + zone.size ? finish(qte, 'miss') : null;
}

/** 'critical' | 'normal' | 'miss' | 'false_miss'; null = ignorado ou faltam zonas. */
export function pressQTE(state) {
  const { qte } = state;
  if (!qte?.active || qte.cooldownLock > 0) return null;
  const { angle, falseZone } = qte;
  if (falseZone && inside(angle, falseZone.start, falseZone.size)) return finish(qte, 'false_miss');
  const zone = qte.zones[qte.index];
  if (!inside(angle, zone.start, zone.size)) return finish(qte, 'miss');
  qte.allCritical = qte.allCritical && inside(angle, zone.critStart, zone.critSize);
  qte.index += 1;
  if (qte.index < qte.zones.length) return null;
  return finish(qte, qte.allCritical ? 'critical' : 'normal');
}
