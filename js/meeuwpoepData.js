export const POOP_COOLDOWN = 0.85;
export const POOP_TTL = 3;
export const POOP_GRAVITY = 12;
export const POOP_RADIUS = 1.45;
export const POOP_RANGE = 55;
export const MAX_POOPS = 32;

const MIN_COORD = -500;
const MAX_COORD = 17500;
const MIN_Y = -50;
const MAX_Y = 2000;
const exactNumber = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : null;
const identifier = (value, max) => typeof value === 'string' && value.length > 0 && value.length <= max && !/[\u0000-\u001f\u007f-\u009f]/.test(value) ? value : null;

export function poopKey(owner, poopId) {
  return `${owner}:${poopId}`;
}

export function createPoop(player, owner, poopId, createdAt = Date.now()) {
  if (!player?.pos || !identifier(owner, 16) || !identifier(poopId, 80)) return null;
  const x = exactNumber(player.pos.x, MIN_COORD, MAX_COORD);
  const y = exactNumber(player.pos.y, MIN_Y, MAX_Y);
  const z = exactNumber(player.pos.z, MIN_COORD, MAX_COORD);
  if (x === null || y === null || z === null) return null;
  const heading = Number.isFinite(player.heading) ? player.heading : 0;
  const pitch = Math.max(-1.1, Math.min(1.1, Number.isFinite(player.pitch) ? player.pitch : 0));
  const cosPitch = Math.cos(pitch);
  const fx = Math.sin(heading) * cosPitch;
  const fy = Math.sin(pitch);
  const fz = Math.cos(heading) * cosPitch;
  const speed = 16 + Math.min(4, Math.max(0, Number.isFinite(player.speed) ? player.speed : 0) * 0.15);
  return {
    poopId, owner, createdAt,
    x: x + fx * 1.1, y: y + fy * 1.1 - 0.2, z: z + fz * 1.1,
    vx: fx * speed, vy: fy * speed - 2.2, vz: fz * speed,
  };
}

export function poopPosition(poop, t) {
  return {
    x: poop.x + poop.vx * t,
    y: poop.y + poop.vy * t - 0.5 * POOP_GRAVITY * t * t,
    z: poop.z + poop.vz * t,
  };
}

export function validPoint(value) {
  if (!value || typeof value !== 'object') return null;
  const x = exactNumber(value.x, MIN_COORD, MAX_COORD);
  const y = exactNumber(value.y, MIN_Y, MAX_Y);
  const z = exactNumber(value.z, MIN_COORD, MAX_COORD);
  return x === null || y === null || z === null ? null : { x, y, z };
}

export function validPoop(value) {
  if (!value || typeof value !== 'object') return null;
  const poopId = identifier(value.poopId, 80);
  const owner = identifier(value.owner, 16);
  const point = validPoint(value);
  const createdAt = exactNumber(value.createdAt, 0, 4e12);
  const vx = exactNumber(value.vx, -35, 35);
  const vy = exactNumber(value.vy, -35, 35);
  const vz = exactNumber(value.vz, -35, 35);
  if (!poopId || !owner || !point || createdAt === null || vx === null || vy === null || vz === null) return null;
  const speed = Math.hypot(vx, vy, vz);
  if (speed < 1 || speed > 35) return null;
  return { poopId, owner, createdAt, x: point.x, y: point.y, z: point.z, vx, vy, vz };
}

export function validPoopImpact(value) {
  const poop = validPoop(value?.poop);
  const t = exactNumber(value?.t, 0, POOP_TTL + 0.5);
  const hit = validPoint(value?.hit);
  if (!poop || t === null || !hit) return null;
  const expected = poopPosition(poop, t);
  if (Math.hypot(hit.x - expected.x, hit.y - expected.y, hit.z - expected.z) > 6) return null;
  if (Math.hypot(hit.x - poop.x, hit.z - poop.z) > POOP_RANGE + 8) return null;
  return { poop, t, hit };
}

export function validatePoopHit(value, attacker, target) {
  const impact = validPoopImpact(value);
  const attackerPoint = validPoint(attacker);
  const targetPoint = validPoint(target);
  if (!impact || !attackerPoint || !targetPoint || attacker?.dead || attacker?.m !== 'bird') return null;
  const { poop, hit } = impact;
  if (Math.hypot(hit.x - targetPoint.x, hit.z - targetPoint.z) > 5 || Math.abs(hit.y - (targetPoint.y + 1)) > 5) return null;
  if (Math.hypot(attackerPoint.x - targetPoint.x, attackerPoint.z - targetPoint.z) > POOP_RANGE + 12 || Math.abs(attackerPoint.y - targetPoint.y) > 35) return null;
  if (Math.hypot(poop.x - attackerPoint.x, poop.z - attackerPoint.z) > POOP_RANGE + 12) return null;
  return impact;
}
