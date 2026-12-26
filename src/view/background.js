// Cenário por tela e por andar.
const BG = 'assets/background/';

export function getBackgroundForState({ mode, floor, event }) {
  if (mode === 'MENU') return `${BG}bg_menu.jpg`;
  if (mode === 'DEATH') return `${BG}bg_death.jpg`;
  if (mode === 'VICTORY') return `${BG}bg_boss.jpg`;
  if (mode === 'EVENT') return `${BG}${event?.type === 'ALTAR' ? 'bg_altar' : 'bg_event'}.jpg`;
  if (floor > 0 && floor % 10 === 0) return `${BG}bg_boss.jpg`;
  const local = ((floor - 1) % 10) + 1;
  if (local <= 3) return `${BG}bg_corridor_0.jpg`;
  return `${BG}${local <= 6 ? 'bg_corridor_mid' : 'bg_corridor_deep'}.jpg`;
}
