import { bossClearance, bossCueSeconds } from '../../src/game/regional-bosses';
import { WIND_WARD, WORLD } from '../../src/game/config';
import { clamp, distance } from '../../src/game/math';
import { MOON_FAN, ROOT_RING } from '../../src/game/regional-enemies';
import type { Enemy, Projectile, RunState, Vec } from '../../src/game/types';

export type Act3Steering = 'legacy' | 'tells' | 'predictive' | 'previous2';
const horizon = .45;

// Closest separation along the segment, including shots crossing between decisions.
function closest(x: number, y: number, vx: number, vy: number, duration: number) {
 const t = clamp(-(x * vx + y * vy) / (vx * vx + vy * vy || 1), 0, duration);
 return Math.hypot(x + vx * t, y + vy * t);
}

function tellCost(enemy: Enemy, p: Vec, vx: number, vy: number, freeze: number) {
 const move = enemy.regionalMove!;
 const wait = Math.max(0, move.windup - move.elapsed) + freeze;
 const look = Math.min(wait, horizon);
 const x = p.x + vx * look, y = p.y + vy * look;
 const urgency = wait > horizon ? .32 : 1;
 if (move.kind === 'leap' || move.kind === 'burrow') {
  const landing = Math.min(horizon,wait+move.travel);
  const gap = Math.hypot(p.x+vx*landing-move.target.x,p.y+vy*landing-move.target.y);
  return Math.max(0, enemy.radius+WORLD.playerRadius+12-gap)*10;
 }
 if (move.kind === 'roots') {
  const r = Math.hypot(x - move.target.x, y - move.target.y);
  // Either side is safe. A gradient within the ring lets the pilot choose the nearer exit.
  const gap = Math.max(ROOT_RING.inner - r, r - ROOT_RING.outer);
  return urgency * clamp(12 - gap, 0, 45) * 11;
 }
 if (move.kind === 'volley') {
  const angle = Math.atan2(move.target.y - enemy.y, move.target.x - enemy.x);
  const dx = x - enemy.x, dy = y - enemy.y;
  let clearance = Infinity;
  for (const offset of MOON_FAN) {
   const ax = Math.cos(angle + offset), ay = Math.sin(angle + offset);
   if (ax * dx + ay * dy > 0) clearance = Math.min(clearance, Math.abs(ax * dy - ay * dx));
  }
  return urgency * Math.max(0, WORLD.playerRadius + 12 - clearance) * 6;
 }
 if (move.kind === 'rush') {
  const remaining = Math.min(move.travel, move.windup + move.travel - move.elapsed);
  const dx = move.target.x - enemy.x, dy = move.target.y - enemy.y;
  const gap = closest(x - enemy.x, y - enemy.y, -dx, -dy, 1);
  // During the lunge, distinguish a crossing collision from passing behind the hound.
  const crossing = wait < horizon && remaining > 0
   ? closest(x - enemy.x, y - enemy.y, vx - dx / remaining, vy - dy / remaining, Math.min(remaining, horizon - wait))
   : Infinity;
  return urgency * Math.max(0, enemy.radius + WORLD.playerRadius + 10 - gap) * 5
   + Math.max(0, enemy.radius + WORLD.playerRadius + 6 - crossing) * 16;
 }
 return 0;
}

function shotCost(shot: Projectile, p: Vec, vx: number, vy: number, ward: number, freeze: number) {
 const duration = Math.min(horizon - freeze, shot.life);
 if (duration <= 0) return 0;
 const x = p.x + vx * freeze - shot.x, y = p.y + vy * freeze - shot.y;
 const speed = ward && Math.hypot(x,y) < WIND_WARD.radius[ward-1] ? 1 - WIND_WARD.slow[ward-1] : 1;
 const gap = closest(x, y, vx - shot.vx * speed, vy - shot.vy * speed, duration);
 return Math.max(0, WORLD.playerRadius + shot.radius + 9 - gap) * 15;
}

// Only visible, already announced moves and live projectiles. No lookahead simulation or RNG.
export function act3Threats(s: RunState, mode: Act3Steering, predictForest = false) {
 if ((s.act === 1 && !predictForest) || mode === 'legacy') return;
 const p = s.player, freeze = s.timeStopRemaining;
 const tells = mode === 'previous2' ? [] : s.enemies.filter(e => {
  if (e.hp <= 0 || !e.regionalMove) return false;
  const kind = e.regionalMove.kind;
  if (kind === 'rush') return true;
  const second = kind === 'leap' || kind === 'burrow';
  return s.act === 2 ? second : !second;
 });
 const zones = s.enemies.flatMap(e => {
  const cast = e.bossCast;
  if (!cast || e.hp <= 0) return [];
  return cast.zones.filter(z => !z.hit && z.at-cast.elapsed <= bossCueSeconds && cast.elapsed<z.at+z.duration)
   .map(z => ({z, wait:z.at-cast.elapsed+freeze}));
 });
 const shots = mode === 'predictive' ? s.projectiles.filter(shot => shot.kind === 'enemy' && shot.life > 0 &&
  distance(shot,p) <= (Math.hypot(shot.vx,shot.vy) + p.speed * (1+s.relicStats.speedBonus)) * horizon + 36) : [];
 if (!tells.length && !shots.length && !zones.length) return;
 return (direction: Vec) => {
  const speed = p.speed * (1+s.relicStats.speedBonus);
  const vx = direction.x * speed, vy = direction.y * speed;
  let cost = 0;
  for (const e of tells) cost += tellCost(e, p, vx, vy, freeze);
  for (const {z,wait} of zones) {
   const t = clamp(wait,.16,horizon);
   const gap = bossClearance(z,{ x:p.x+vx*t, y:p.y+vy*t });
   cost += clamp(12-gap,0,55)*(wait>horizon ? 3 : 10);
  }
  for (const shot of shots) cost += shotCost(shot, p, vx, vy, s.skills.windWard ?? 0, freeze);
  return cost;
 };
}
