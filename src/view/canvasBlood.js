// Partículas de sangue do #fx-canvas. Consumido apenas por attackCanvas.js.
const BLOOD = '#b81d24';
const BLOOD_DRY = '#5a1114';
const MAX_BLOOD = 600;
const GRAVITY = 1500;

let blood = [];

const rand = (min, max) => min + Math.random() * (max - min);

export function emitBlood(x, y, count, speedMult, unit) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  for (let i = 0; i < Math.min(count, MAX_BLOOD); i++) {
    const angle = rand(0, Math.PI * 2);
    const speed = rand(60, 520) * speedMult * unit;
    blood.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - rand(60, 260) * speedMult * unit,
      size: rand(1.5, 6) * unit,
      age: 0,
      life: rand(0.5, 1.2),
      color: Math.random() < 0.7 ? BLOOD : BLOOD_DRY,
    });
  }
  if (blood.length > MAX_BLOOD) blood.splice(0, blood.length - MAX_BLOOD);
}

export function drawBlood(ctx, dt, unit, height) {
  ctx.lineCap = 'round';
  for (const b of blood) {
    b.age += dt;
    b.vy += GRAVITY * unit * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    ctx.globalAlpha = Math.max(0, Math.min(1, (1 - b.age / b.life) * 1.8));
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.size;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  blood = blood.filter((b) => b.age < b.life && b.y < height + 40);
}

export function clearBlood() {
  blood = [];
}
