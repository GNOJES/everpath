import { WORLD } from './config';
import { clamp, distance } from './math';
import type { Enemy, Vec, WorldNodeId } from './types';

export const MOON_FAN = [-.33, 0, .33];
export const ROOT_RING = { inner: 54, outer: 119 };
export interface RegionalMove {
 kind: 'leap' | 'burrow' | 'volley' | 'roots' | 'rush';
 target: Vec;
 elapsed: number;
 windup: number;
 travel: number;
}

// Lock the warning to the original aim, including the safe center of the roots.
export function planRegionalMove(e: Enemy, node: WorldNodeId, player: Vec): RegionalMove | undefined {
 if (e.timer > 0 || e.y < 42 || e.x < 12 || e.x > WORLD.width - 12) return;
 const range = distance(e, player);
 const target = { x: player.x, y: player.y };
 if (node === 'canyon_2' && e.kind === 'goblin' && range >= 70 && range <= 175) {
  // Short straight dash through the announced position, never tracking a sidestep.
  target.x = clamp(player.x + (player.x - e.x)*24/range, 12, WORLD.width-12);
  target.y = clamp(player.y + (player.y - e.y)*24/range, 22, WORLD.height-15);
  return { kind: 'rush', target, elapsed: 0, windup: .72, travel: .34 };
 }
 if (node === 'ruins_3' && e.kind === 'skeleton' && range >= 120 && range <= 420) {
  return { kind: 'volley', target, elapsed: 0, windup: .94, travel: 0 };
 }
 if (node === 'citadel_3' && e.kind === 'brute' && range >= 65 && range <= ROOT_RING.outer) {
  return { kind: 'roots', target: { x: e.x, y: e.y }, elapsed: 0, windup: 1.24, travel: 0 };
 }
 if (node === 'caldera_3' && e.kind === 'goblin' && range >= 95 && range <= 278) {
  target.x = clamp(player.x + (player.x - e.x) * 58 / range, 12, WORLD.width - 12);
  target.y = clamp(player.y + (player.y - e.y) * 58 / range, 22, WORLD.height - 15);
  return { kind: 'rush', target, elapsed: 0, windup: .96, travel: .48 };
 }
 if (e.kind !== 'bat' || (node !== 'swamp_2' && node !== 'canyon_2')) return;
 const frog = node === 'swamp_2';
 if (range < 75 || range > (frog ? 255 : 325)) return;
 return { kind: frog ? 'leap' : 'burrow', target, elapsed: 0,
  windup: frog ? .52 : .32, travel: frog ? .42 : .96 };
}

export function advanceRegionalMove(e: Enemy, move: RegionalMove, dt: number) {
 move.elapsed += dt;
 const remaining = move.travel + move.windup - move.elapsed;
 if (move.travel && move.elapsed > move.windup) {
  // Advance from the actual position, so small hits don't snap the attacker back.
  const step = remaining <= 0 ? 1 : 1 - remaining / Math.min(move.travel, remaining + dt);
  e.x += (move.target.x - e.x) * step;
  e.y += (move.target.y - e.y) * step;
 }
 return remaining <= 1e-9;
}
