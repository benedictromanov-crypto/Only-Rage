// Motor de golpes e sangue em #fx-canvas. Coordenadas em px CSS do canvas; tempo em gameDt (s).
import { emitBlood, drawBlood, clearBlood } from './canvasBlood.js';

const BONE_LIGHT = '#efe6d5';
const BONE = '#c8b99e';
const BLOOD = '#b81d24';
const INK = '#0b0a09';
const TAU = Math.PI * 2;
const MAX_STRIKES = 24;
const DURATION = {
  vertical: 0.3, horizontal: 0.32, thrust: 0.34, crescent: 0.34, headbutt: 0.3, parry_spark: 0.28,
};

let canvas = null;
let ctx = null;
let width = 0;
let height = 0;
let unit = 1;
let strikes = [];

const rand = (min, max) => min + Math.random() * (max - min);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function resize() {
  const dpr = window.devicePixelRatio || 1;
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  unit = Math.min(width, height) / 720;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function initAttackCanvas() {
  canvas = document.getElementById('fx-canvas');
  ctx = canvas?.getContext('2d') ?? null;
  if (!ctx) return;
  window.removeEventListener('resize', resize);
  window.addEventListener('resize', resize);
  resize();
}

export function playCanvasStrike(type, targetX, targetY, options = {}) {
  if (!Object.hasOwn(DURATION, type)) {
    console.warn(`golpe desconhecido: ${type}`);
    return;
  }
  const { isEnemy = false, isEffective = true, isSever = false, isCrit = false } = options;
  const power = (isEffective ? 1 : 0.65) * (isCrit ? 1.3 : 1) * (isSever ? 1.2 : 1);
  const count = type === 'parry_spark' ? 34 : Math.round(14 * power * (isSever ? 1.6 : 1));
  // geometria aleatória fixada aqui: não treme durante o hitstop
  const shards = Array.from({ length: count }, () => ({
    angle: rand(0, TAU), speed: rand(180, 760), len: rand(8, 34), size: rand(1, 3.5),
  }));
  const cracks = type !== 'headbutt' ? [] : Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 9) * TAU + rand(-0.25, 0.25);
    return [1, 2, 3, 4].map((step) => {
      const a = angle + rand(-0.22, 0.22);
      const r = step * rand(34, 52);
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
  });
  strikes.push({
    type, isEnemy, isEffective, isSever, isCrit, power, shards, cracks,
    x: Number.isFinite(targetX) ? targetX : width / 2,
    y: Number.isFinite(targetY) ? targetY : height / 2,
    age: 0,
    life: DURATION[type] * (isSever || isCrit ? 1.3 : 1),
  });
  if (strikes.length > MAX_STRIKES) strikes.shift();
}

export function spawnCanvasBlood(x, y, count, speedMult = 1) {
  emitBlood(x, y, count, speedMult, unit);
}

export function clearAttackCanvas() {
  strikes = [];
  clearBlood();
  ctx?.clearRect(0, 0, width, height);
}

// lâmina afilada sobre curva quadrática, revelada de p0 até p2
function blade(p0, p1, p2, thickness, reveal, color) {
  const left = [];
  const right = [];
  for (let i = 0; i <= 24; i++) {
    const k = i / 24;
    const t = k * reveal;
    const u = 1 - t;
    const x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0];
    const y = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
    const dx = u * (p1[0] - p0[0]) + t * (p2[0] - p1[0]);
    const dy = u * (p1[1] - p0[1]) + t * (p2[1] - p1[1]);
    const half = (thickness / 2) * Math.sin(Math.PI * k) ** 0.6 / (Math.hypot(dx, dy) || 1);
    left.push([x - dy * half, y + dx * half]);
    right.unshift([x + dy * half, y - dx * half]);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  [...left, ...right].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

// três camadas: borda nanquim, corpo e fio
function steelCut(s, from, ctrl, to, thickness, reveal) {
  const at = ([dx, dy]) => [s.x + dx * unit * s.power, s.y + dy * unit * s.power];
  const points = [at(from), at(ctrl), at(to)];
  const body = s.isEnemy || s.isSever ? BLOOD : s.isEffective ? BONE_LIGHT : BONE;
  const core = s.isEnemy ? INK : BONE_LIGHT;
  const w = thickness * unit * s.power;
  blade(...points, w * 1.9, reveal, INK);
  blade(...points, w, reveal, body);
  blade(...points, w * 0.28, reveal, core);
}

function ring(x, y, radius, lineWidth, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.stroke();
}

function thrust(s, reveal, p) {
  let dx = s.x - width / 2;
  let dy = s.y - (s.isEnemy ? 0 : height);
  const dist = Math.hypot(dx, dy) || 1;
  dx /= dist;
  dy /= dist;
  const cone = (base, color) => {
    const bx = s.x - dx * 380 * unit;
    const by = s.y - dy * 380 * unit;
    const tip = (-380 + 460 * reveal) * unit;
    const half = base * unit * s.power;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(bx - dy * half, by + dx * half);
    ctx.lineTo(s.x + dx * tip, s.y + dy * tip);
    ctx.lineTo(bx + dy * half, by - dx * half);
    ctx.fill();
  };
  cone(62, INK);
  cone(38, s.isEnemy || s.isSever ? BLOOD : BONE);
  cone(10, s.isEnemy ? INK : BONE_LIGHT);
  for (let i = 0; i < 3; i++) {
    const radius = (16 + i * 34 + p * 170) * unit * s.power;
    ring(s.x, s.y, radius, (7 - i * 2) * unit, i === 1 && s.isEnemy ? BLOOD : BONE_LIGHT);
  }
}

function headbutt(s, p) {
  const rgb = s.isEnemy ? '90, 17, 20' : '11, 10, 9';
  const vignette = ctx.createRadialGradient(s.x, s.y, 60 * unit, s.x, s.y, Math.max(width, height) * 0.75);
  vignette.addColorStop(0, `rgba(${rgb}, 0)`);
  vignette.addColorStop(1, `rgba(${rgb}, 0.92)`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
  ctx.lineJoin = 'bevel';
  for (const [thickness, color] of [[9, INK], [3, s.isEnemy ? BLOOD : BONE_LIGHT]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness * unit * s.power;
    for (const crack of s.cracks) {
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      for (const [cx, cy] of crack) ctx.lineTo(s.x + cx * unit * s.power, s.y + cy * unit * s.power);
      ctx.stroke();
    }
  }
  ring(s.x, s.y, (30 + p * 120) * unit * s.power, 14 * (1 - p) * unit, BONE);
}

const SHAPES = {
  vertical: (s, r) => steelCut(s, [24, -340], [2, 10], [-28, 320], 46, r),
  horizontal: (s, r) => steelCut(s, [-460, -18], [0, 26], [460, -34], 58, r),
  crescent: (s, r) => steelCut(s, [-190, 210], [135, 15], [-80, -240], 62, r),
  thrust,
  headbutt: (s, r, p) => headbutt(s, p),
  parry_spark: (s, r, p) => {
    steelCut(s, [-95, -95], [0, 0], [95, 95], 20, r);
    steelCut(s, [95, -95], [0, 0], [-95, 95], 20, r);
    ring(s.x, s.y, (24 + p * 150) * unit * s.power, 9 * (1 - p) * unit, BONE_LIGHT);
  },
};

// garras atravessando a tela do jogador
function enemyTear(s, reveal) {
  const span = Math.max(width, height) * 0.55;
  for (const offset of [-70, 0, 70]) {
    const x = s.x + offset * unit;
    const points = [[x + span, s.y - span * 0.7], [x + 30 * unit, s.y], [x - span, s.y + span * 0.7]];
    blade(...points, 34 * unit * s.power, reveal, INK);
    blade(...points, 13 * unit * s.power, reveal, BLOOD);
  }
}

function shardsOf(s) {
  const bright = s.type === 'parry_spark';
  ctx.lineCap = 'round';
  for (const shard of s.shards) {
    const dist = shard.speed * s.age * unit;
    const cos = Math.cos(shard.angle);
    const sin = Math.sin(shard.angle);
    const x = s.x + cos * dist;
    const y = s.y + sin * dist + 450 * s.age * s.age * unit;
    ctx.strokeStyle = shard.size > 2.6 ? (bright ? BONE_LIGHT : INK) : s.isEnemy ? BLOOD : BONE;
    ctx.lineWidth = shard.size * unit;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + cos * shard.len * unit, y + sin * shard.len * unit);
    ctx.stroke();
  }
}

function drawStrike(s) {
  const p = clamp01(s.age / s.life);
  // começa já visível: hitstop no frame 0 congela o golpe na tela
  const reveal = 1 - (1 - clamp01(0.45 + p * 2.6)) ** 3;
  ctx.save();
  ctx.globalAlpha = clamp01((1 - p) * 2) * (s.isEffective ? 1 : 0.75);
  if (s.isEnemy) enemyTear(s, reveal);
  SHAPES[s.type](s, reveal, p);
  shardsOf(s);
  if (s.isCrit) ring(s.x, s.y, (20 + p * 260) * unit, 5 * (1 - p) * unit, BONE_LIGHT);
  ctx.restore();
}

export function updateAndDrawAttackCanvas(gameDt) {
  if (!ctx) return;
  const dt = Number.isFinite(gameDt) ? Math.max(0, gameDt) : 0;
  ctx.clearRect(0, 0, width, height);
  for (const s of strikes) s.age += dt;
  strikes = strikes.filter((s) => s.age < s.life);
  strikes.forEach(drawStrike);
  drawBlood(ctx, dt, unit, height);
}
