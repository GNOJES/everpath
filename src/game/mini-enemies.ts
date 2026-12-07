import Phaser from 'phaser';
import { BOSS_PATTERN, FLOWER_VINES, WORLD as W } from './config';
import { clamp } from './math';
import type { Enemy, EnemyKind, Hazard, Vec } from './types';

export const miniEnemyTexture = 'mini-enemy-motion';
const atlasRows: Record<EnemyKind, number> = {
 slime: 0, goblin: 1, bat: 2, skeleton: 3, brute: 4, shaman: 5, boss: 6, briar: 7, warden: 8,
};
const scales: Partial<Record<EnemyKind, number>> = { boss: 4.25, briar: 4, warden: 4.75, brute: 2.8 };
const telegraphs = {
 grorm: { ink: 0x843518, light: 0xffead0, fill: 0xf48e39 },
 briar: { ink: 0x106459, light: 0xcdffea, fill: 0x36b897 },
 warden: { ink: 0x562679, light: 0xeddcff, fill: 0xb77ef5 },
 shaman: { ink: 0x422659, light: 0xe6ffa6, fill: 0x76d658 },
};

export function miniEnemyPose(enemy: Enemy, player: Vec, clock: number, attackAt?: number) {
 const { kind, phase } = enemy;
 const target = enemy.entryTarget ?? player;
 const aim = phase === 'dash' || (phase === 'warn' && kind !== 'briar')
  ? enemy.aim : { x: target.x - enemy.x, y: target.y - enemy.y };
 const direction = Math.abs(aim.x) > Math.abs(aim.y) ? 0 : aim.y >= 0 ? 1 : 2;
 const attackTime = attackAt === undefined ? Infinity : clock - attackAt;
 let column = Math.floor(clock * (kind === 'bat' ? 11 : 7) + enemy.seed) % 4;
 if (phase === 'dash') column = enemy.timer > BOSS_PATTERN.dashDuration * .55 ? 5 : 6;
 else if (attackTime < .33) column = 4 + Math.min(2, Math.floor(attackTime / .11));
 else if (phase === 'warn') column = 4;
 else if (phase === 'recover' || (kind === 'shaman' && !enemy.entryTarget && Math.hypot(aim.x, aim.y) < 200)) column = 0;
 const lift = kind === 'bat' ? Math.sin(clock * 12 + enemy.seed) * 3
  : kind === 'slime' && column < 4 ? -[0, 1, 4, 2][column] : 0;
 return {
  frame: atlasRows[kind] * 21 + direction * 7 + column,
  scale: (scales[kind] ?? 2.35) * (enemy.elite ? 1.14 : 1),
  flip: direction === 0 && aim.x < 0,
  lift,
 };
}

type Graphics = Phaser.GameObjects.Graphics;
export function renderMiniBossTell(g: Graphics, e: Enemy, clearCharge = false) {
 if (e.entryTarget) return;
 if (e.kind === 'boss' && e.phase === 'warn') renderChargeLane(g, e, clearCharge);
 if (e.kind !== 'warden') return;
 if (e.phase === 'warn') renderFan(g, e);
 else if (e.phase === 'chase' && (e.wardenAttack ?? 0) % 3 === 2 && e.timer < .55) renderRing(g, e);
}

function renderChargeLane(g: Graphics, {x, y, aim, radius, timer}: Enemy, clearCharge: boolean) {
 const { ink, light, fill } = telegraphs.grorm;
 const { dashSpeed, dashDuration } = BOSS_PATTERN;
 const reach = dashSpeed * dashDuration + radius;
 const progress = clamp(1 - timer / BOSS_PATTERN.windup, 0, 1);
 const at = (along: number, across: number) => new Phaser.Math.Vector2(
  x + aim.x * along - aim.y * across, y + aim.y * along + aim.x * across,
 );
 const width = radius + (clearCharge ? W.playerRadius : 0);
 const extent = reach + (clearCharge ? W.playerRadius : 0);
 const lane = [at(-width, -width), at(extent, -width), at(extent, width), at(-width, width)];
 g.fillStyle(fill, (clearCharge ? .27 : .18) + .18 * progress).fillPoints(lane, true);
 for (let i = 1; i <= 4; i++) {
  const center = reach * i / 5;
  const arrow = [at(center - 10, -width * .5), at(center + 8, 0), at(center - 10, width * .5)];
  g.lineStyle(clearCharge ? 7 : 5, ink, .94).strokePoints(arrow, false);
  g.lineStyle(clearCharge ? 3 : 2, light, progress * 4 >= i - 1 ? 1 : .52).strokePoints(arrow, false);
 }
}

function renderFan(g: Graphics, { x, y, aim, timer, hp, maxHp }: Enemy) {
 const { ink, light, fill } = telegraphs.warden;
 const windup = hp <= maxHp / 2 ? .78 : .90;
 const progress = clamp(1 - timer / windup, 0, 1);
 const angle = Math.atan2(aim.y, aim.x);
 const fan = [new Phaser.Math.Vector2(x, y)];
 const sweep = [new Phaser.Math.Vector2(x, y)];
 const reach = 245;
 for (let i = -2; i <= 2; i++) {
  const spoke = angle + i * .21;
  fan.push(new Phaser.Math.Vector2(x + Math.cos(spoke) * reach, y + Math.sin(spoke) * reach));
  sweep.push(new Phaser.Math.Vector2(x + Math.cos(spoke) * reach * progress, y + Math.sin(spoke) * reach * progress));
 }
 g.fillStyle(fill, .18 + progress * .18).fillPoints(fan, true);
 if (progress > .04) g.fillStyle(ink, .22 + progress * .2).fillPoints(sweep, true);
 g.lineStyle(3, ink, .82).strokePoints(fan, true);
 for (const point of fan.slice(1)) {
  g.lineStyle(1.5, light, .95).lineBetween(x, y, point.x, point.y);
 }
}

function renderRing(g: Graphics, e: Enemy) {
 const { ink, light } = telegraphs.warden;
 const count = e.hp <= e.maxHp / 2 ? 14 : 10;
 const reach = e.radius + 13 + 14 * clamp(1 - e.timer / .55, 0, 1);
 for (let i = 0; i < count; i++) {
  const angle = e.seed + i * 2 * Math.PI / count;
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const x = e.x + dx * reach, y = e.y + dy * reach;
  g.lineStyle(5, ink, .86).lineBetween(x - dx * 13, y - dy * 13, x, y);
  g.lineStyle(2, light, 1).lineBetween(x - dx * 13, y - dy * 13, x, y);
 }
}

export function renderMiniBossHazard(g: Graphics, h: Hazard, progress: number) {
 if (h.kind === 'vines') {
  const { halfWidth, halfHeight } = FLOWER_VINES;
  const point = (along: number, across: number) => new Phaser.Math.Vector2(
   h.x + (h.horizontal ? along : across), h.y + (h.horizontal ? across : along),
  );
  const grow = h.fired ? 1 : .46 + progress * .54;
  const life = h.fired ? clamp(h.life / FLOWER_VINES.duration, 0, 1) : 1;
  g.fillStyle(0x98db8a, (h.fired ? .22 : .08 + progress * .09) * life)
   .fillEllipse(h.x, h.y, 2 * (h.horizontal ? halfHeight : halfWidth), 2 * (h.horizontal ? halfWidth : halfHeight));
  for (const side of [-1, 1]) {
   const path = [];
   for (let along = -halfHeight; along <= halfHeight; along += 6) {
    const wave = Math.sin(along / 17 + side * .85);
    path.push(point(along, (side * 7 + wave * 6) * grow));
   }
   g.lineStyle(2.4, 0x446851, .74 * life).strokePoints(path, false);
   g.lineStyle(1.2, 0xbcebad, .92 * life).strokePoints(path, false);
   for (const along of [-50, -18, 14, 46]) {
    const leaf = point(along + side * 5, side * (halfWidth - 6) * grow);
    const size = (h.fired ? 5 : 2.5 + 2 * progress) * life;
    g.fillStyle(0x83ca7a, .92 * life).fillEllipse(leaf.x, leaf.y, h.horizontal ? size * 1.8 : size, h.horizontal ? size : size * 1.8);
    if (h.fired) g.fillStyle(0xf5a8cb, life).fillCircle(leaf.x, leaf.y, size * .65);
   }
  }
  return true;
 }
 const kind = h.impactSound === 'briarImpact' ? 'briar' : h.impactSound === 'wardenSlam' ? 'warden'
  : h.impactSound === 'grormSlam' ? 'grorm' : h.impactSound === 'shamanImpact' ? 'shaman' : undefined;
 if (!kind) return false;
 const { ink, light, fill } = telegraphs[kind];
 const { x, y, radius } = h;
 const fade = kind === 'grorm' && h.fired ? clamp(h.life / .45, 0, 1) : 1;
 g.fillStyle(fill, (h.fired ? .4 : .13 + progress * .12) * fade).fillCircle(x, y, radius);
 g.lineStyle(2, ink, .7 * fade).strokeCircle(x, y, radius);
 g.lineStyle(1.3, light, .85 * fade).strokeCircle(x, y, radius - 2);
 if (!h.fired && progress > 0) {
  g.lineStyle(kind === 'briar' ? 1.8 : 3, ink, kind === 'briar' ? .77 : .95).beginPath()
   .arc(x, y, radius + 3, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2).strokePath();
 }
 const detail = kind === 'briar' ? .56 : .48;
 const size = radius * detail * (h.fired ? 1.2 : .85 + progress * .15);
 if (kind === 'briar') {
  for (let i = 0; i < 6; i++) {
   const a = i * Math.PI / 3 + Math.PI / 6;
   const petalX = x + Math.cos(a) * size * .67, petalY = y + Math.sin(a) * size * .67;
   const petal = 2 + progress * 2 + (h.fired ? 2 : 0);
   g.fillStyle(i % 2 ? 0x92e3aa : 0xf2b6d2, h.fired ? .87 : .65)
    .fillEllipse(petalX, petalY, petal * 1.5, petal);
  }
  g.fillStyle(light, .9).fillCircle(x, y, 2 + 2 * progress);
 } else if (kind === 'warden') {
  const root = [[x, y - size], [x, y + size * .1], [x - size * .4, y + size * .38], [x - size * .75, y + size * .38]]
   .map(([px, py]) => new Phaser.Math.Vector2(px, py));
  const branch = [[x, y - size * .16], [x + size * .42, y + size * .03], [x + size * .72, y + size * .48]]
   .map(([px, py]) => new Phaser.Math.Vector2(px, py));
  g.lineStyle(5, ink, .88).strokePoints(root, false).strokePoints(branch, false);
  g.lineStyle(2, light, .95).strokePoints(root, false).strokePoints(branch, false);
 } else if (kind === 'shaman') {
  for (let i = 0; i < 3; i++) {
   const a = i * Math.PI * 2 / 3 - Math.PI / 6, bx = x + Math.cos(a) * size * .58, by = y + Math.sin(a) * size * .58;
   const r = (4 + 3 * progress) * (h.fired ? 1.25 : 1);
   g.lineStyle(2, ink, .9).strokeCircle(bx, by, r);
   g.fillStyle(light, .85).fillCircle(bx, by, r * .45);
  }
  g.lineStyle(2, ink, .88).lineBetween(x - size * .4, y, x + size * .4, y).lineBetween(x, y - size * .4, x, y + size * .4);
  g.fillStyle(light, 1).fillCircle(x, y, 2.5);
 } else {
  // Keep the warning readable around the boss's feet. The three cracks open outward on impact.
  const reach = h.fired ? radius * (.50 + .34 * (1 - fade)) : radius * (.42 + .1 * progress);
  for (let i = 0; i < 3; i++) {
   const a = Math.PI / 2 + i * Math.PI * 2 / 3, dx = Math.cos(a), dy = Math.sin(a);
   const crack = [new Phaser.Math.Vector2(x + dx * reach * .38, y + dy * reach * .38),
    new Phaser.Math.Vector2(x + dx * reach * .7 - dy * 4, y + dy * reach * .7 + dx * 4),
    new Phaser.Math.Vector2(x + dx * reach, y + dy * reach)];
   g.lineStyle(4, ink, .88 * fade).strokePoints(crack, false);
   g.lineStyle(1.5, light, .96 * fade).strokePoints(crack, false);
  }
 }
 return true;
}
