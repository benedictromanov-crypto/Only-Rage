const AUDIO_KEY = 'onlyRage.audioMuted';
const LOG_MAX = 3;

const limb = () => ({ status: 'intact', integrity: 100 });

export function createInitialState(difficultyMode = 'puro') {
  return {
    floor: 0,
    depth: 0,
    mode: 'MENU',
    modal: null,
    difficultyMode,
    hitstopTimer: 0,
    slowMoTimer: 0,
    redPaletteTimer: 0,
    timeScale: 1,
    runTimeSec: 0,
    audioMuted: loadAudioMuted(),
    deathCause: null,
    deathLocation: null,
    player: {
      hp: 90,
      maxHp: 90,
      vigor: 100,
      maxVigor: 100,
      light: 100,
      estresse: 0,
      mentalState: 'normal',
      furiaCombatsLeft: 0,
      heartAttackSurvived: false,
      forca: 6,
      agilidade: 7,
      sorte: 6,
      guarding: false,
      guardTimer: 0,
      bleeding: 0,
      bleedTickAccum: 0,
      limbs: { eye: limb(), rightArm: limb(), leftArm: limb(), legs: limb() },
      inventory: { espada_enferrujada: 1, bandagem: 2, elixir_luz: 1, moeda_osso: 1, ferro_cauterizar: 0 },
      grafts: { eye: null, rightArm: 'enxerto_braco_carcereiro', leftArm: null, legs: null },
    },
    enemy: null,
    combat: {},
    qte: null,
    tower: { choices: [], history: [], bonusLootActive: false, seenMilestones: [] },
    event: null,
    log: [],
  };
}

export const clamp = (min, max, value) => Math.min(max, Math.max(min, value));

export function addLog(state, message) {
  state.log.push(message);
  if (state.log.length > LOG_MAX) state.log.splice(0, state.log.length - LOG_MAX);
}

export function formatDepth(depth) {
  const abs = Math.abs(Math.round(depth));
  return abs === 0 ? '0m' : '-' + abs.toLocaleString('pt-BR') + 'm';
}

// localStorage pode lançar (modo privado, file://)
export function loadAudioMuted() {
  try {
    return localStorage.getItem(AUDIO_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveAudioMuted(muted) {
  try {
    localStorage.setItem(AUDIO_KEY, muted ? '1' : '0');
  } catch {
    /* preferência não persiste */
  }
}
