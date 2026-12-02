import Phaser from 'phaser';
import { METEOR_SHOWER, WORLD } from './config';
import type { Effect, GroundField, Hazard, Projectile } from './types';

// A tapered edge travels through the same sector that the simulation hit.
export function renderSwordCut(g: Phaser.GameObjects.Graphics, effect: Effect, opacity: number) {
 const { x, y, angle, radius, kind } = effect;
 const span = effect.halfAngle ?? Math.PI / 4;
 const heavy = kind === 'whirl';
 const elapsed = 1 - opacity;
 const tip = Math.min(1, .26 + elapsed * 3.6);
 const heel = Math.max(0, (elapsed - .22) * 1.25);
 const alpha = Math.min(1, opacity * 1.8);
 const arcs = heavy ? 2 : 1;
 for (let layer = 0; layer < arcs; layer++) {
  const reach = radius * (1 - .22 * layer);
  const width = (heavy ? 17 : 8) * (1 - .35 * layer);
  const segments = 12;
  let ax = 0, ay = 0, ix = 0, iy = 0;
  for (let i = 0; i <= segments; i++) {
   const t = i / segments;
   const a = angle - span + 2 * span * (heel + (tip - heel) * t);
   const dx = Math.cos(a), dy = Math.sin(a);
   const outer = reach * (.94 + .06 * t);
   const inner = outer - width * Math.sin(Math.PI * t) * alpha;
   const bx = x + dx * outer, by = y + dy * outer, jx = x + dx * inner, jy = y + dy * inner;
   if (i > 0) {
    g.fillStyle(heavy ? 0xe79c4b : 0x76a8c0, alpha * .88)
     .fillTriangle(ax, ay, bx, by, ix, iy).fillTriangle(ix, iy, bx, by, jx, jy);
    g.lineStyle(layer ? 1.5 : 2.5, heavy ? 0xffebaf : 0xf2fcff, alpha).lineBetween(ax, ay, bx, by);
   }
   ax = bx; ay = by; ix = jx; iy = jy;
  }
 }
}

export function renderSkillShot(g: Phaser.GameObjects.Graphics, shot: Projectile, angle: number) {
 const { x, y, skillShot } = shot;
 if (!skillShot) return;
 const dx = Math.cos(angle), dy = Math.sin(angle);
 switch (skillShot) {
  case 'blade':
   for (const side of [-1, 1]) {
    const wingX = x - dx * 12 - dy * 11 * side, wingY = y - dy * 12 + dx * 11 * side;
    g.fillStyle(0x207679, .93).fillTriangle(wingX, wingY, x + dx * 9, y + dy * 9, x - dx * 4, y - dy * 4);
    g.lineStyle(2.5, 0xbfffee, .98).lineBetween(wingX, wingY, x + dx * 9, y + dy * 9);
    g.lineStyle(2, 0x5ccebf, .65).lineBetween(wingX - dx * 15, wingY - dy * 15, wingX - dx * 3, wingY - dy * 3);
   }
   break;
  case 'volley':
   g.lineStyle(2.2, 0xffdda1, .94).lineBetween(x - dx * 23, y - dy * 23, x + dx * 8, y + dy * 8);
   for (const side of [-1, 1]) {
    const tx = x - dx * 25 - dy * side * 5, ty = y - dy * 25 + dx * side * 5;
    g.lineStyle(2, 0xea8640, .85).lineBetween(tx - dx * 9, ty - dy * 9, tx + dx * 4, ty + dy * 4);
   }
   break;
  case 'ricochet':
   g.lineStyle(2.5, 0x97deff, .95).lineBetween(x - dx * 20, y - dy * 20, x + dx * 5, y + dy * 5);
   g.fillStyle(0xe6fcff, 1).fillTriangle(x + dx * 11, y + dy * 11, x - dy * 4, y + dx * 4, x + dy * 4, y - dx * 4);
   for (const side of [-1, 1]) {
    g.lineStyle(2, 0x52baf4, .95).lineBetween(x - dx * 14, y - dy * 14, x - dx * 22 + dy * side * 4, y - dy * 22 - dx * side * 4);
   }
   break;
  case 'pierce':
   g.fillStyle(0xae652d, .88).fillTriangle(x - dx * 57, y - dy * 57, x - dy * 5, y + dx * 5, x + dy * 5, y - dx * 5);
   g.fillStyle(0xfff0b3, .98).fillTriangle(x + dx * 13, y + dy * 13, x - dy * 6, y + dx * 6, x + dy * 6, y - dx * 6);
   g.lineStyle(1.8, 0xfff8d1, .92).lineBetween(x - dx * 44, y - dy * 44, x, y);
   break;
  case 'snare':
   g.lineStyle(4, 0x156962, .88).lineBetween(x - dx * 21, y - dy * 21, x, y);
   for (const side of [-1, 1]) {
    g.lineStyle(2, 0xb8e59b, .95).strokePoints([
     new Phaser.Math.Vector2(x - dx * 17, y - dy * 17),
     new Phaser.Math.Vector2(x - dx * 9 + dy * side * 5, y - dy * 9 - dx * side * 5),
     new Phaser.Math.Vector2(x + dx * 6, y + dy * 6),
    ]);
   }
   g.fillStyle(0xffefae, 1).fillCircle(x, y, 3);
   break;
  case 'blast':
   g.fillStyle(0x8c312e, .8).fillCircle(x, y, 9);
   g.fillStyle(0xff962e, .95).fillCircle(x, y, 6);
   g.fillStyle(0xffedae, 1).fillCircle(x, y, 3);
   g.fillStyle(0xd65b37, .72).fillTriangle(x - dx * 30, y - dy * 30, x - dy * 6, y + dx * 6, x + dy * 6, y - dx * 6);
   g.fillStyle(0xffc26d, .89).fillTriangle(x - dx * 19, y - dy * 19, x - dy * 3, y + dx * 3, x + dy * 3, y - dx * 3);
   break;
 }
}

export function renderArrowRain(ground: Phaser.GameObjects.Graphics, air: Phaser.GameObjects.Graphics, h: Hazard, progress: number) {
 const { x, y, radius } = h;
 const fade = h.fired ? Math.min(1, h.life / .45) : 1;
 ground.fillStyle(0x527b41, fade * .12).fillCircle(x, y, radius);
 ground.lineStyle(1.5, 0x4c6133, fade * .73).strokeCircle(x, y, radius);
 const drop = Math.max(0, (progress - .34) / .66);
 for (let i = 0; i < 10; i++) {
  const a = i * 2.399, r = Math.sqrt((i + .5) / 10) * radius * .9;
  const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
  ground.fillStyle(0xffdfa4, fade * .81).fillEllipse(px, py, 5, 2.5);
  if (!drop) continue;
  const lift = h.fired ? 0 : (1 - drop) * (63 + (i % 3) * 23);
  air.lineStyle(3.5, 0x56543c, fade).lineBetween(px - lift * .25 - 4, py - lift - 17, px - lift * .25, py - lift);
  air.lineStyle(1.5, 0xfff3bd, fade).lineBetween(px - lift * .25 - 3, py - lift - 15, px - lift * .25, py - lift);
 }
}

export function renderArcherField(g: Phaser.GameObjects.Graphics, field: GroundField, scroll: number, clock: number) {
 const { x, radius } = field;
 const y = field.groundY + scroll, fade = Math.min(1, field.remaining * 3);
 const burn = field.kind === 'burn';
 g.fillStyle(burn ? 0xf59c50 : 0x629b55, .09 * fade).fillCircle(x, y, radius);
 for (let i = 0; i < 8; i++) {
  const a = i * Math.PI / 4;
  g.lineStyle(1.6, burn ? 0xffba67 : 0x2a7060, .61 * fade).beginPath()
   .arc(x, y, radius - 1, a, a + .52).strokePath();
  const dx = Math.cos(a), dy = Math.sin(a);
  if (burn) {
   const reach = radius * (.29 + (i % 3) * .25);
   const height = 4 + (Math.sin(clock * 7 + i * 1.88) + 1) * 3;
   const px = x + dx * reach, py = y + dy * reach;
   g.fillStyle(0xba572d, fade * .64).fillTriangle(px - 3, py + 1, px + 3, py + 1, px + 1, py - height);
   g.fillStyle(0xffcc72, fade).fillRect(px - 1, py - height * .52, 2, height * .48);
  } else {
   const px = x + dx * (radius - 7), py = y + dy * (radius - 7);
   g.lineStyle(2, 0x8aa55b, fade * .73).lineBetween(px + dy * 4, py - dx * 4, px - dx * 5, py - dy * 5)
    .lineBetween(px - dx * 5, py - dy * 5, px - dy * 4, py + dx * 4);
  }
 }
}

export function renderFrostAura(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, clock: number) {
 g.fillStyle(0xa8ebfb, .07).fillCircle(x, y, radius);
 for (let i = 0; i < 8; i++) {
  const a = i * Math.PI / 4 + clock * .23;
  g.lineStyle(2, 0x3ba5be, .44).beginPath().arc(x, y, radius, a, a + .52).strokePath();
  const px = x + Math.cos(a) * radius, py = y + Math.sin(a) * radius;
  g.fillStyle(0xecffff, .83).fillTriangle(px, py - 5, px + 3, py, px, py + 5)
   .fillTriangle(px, py - 5, px - 3, py, px, py + 5);
 }
}

export function renderShield(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, alpha: number) {
 const points = [
  new Phaser.Math.Vector2(x, y - radius),
  new Phaser.Math.Vector2(x + radius * .82, y - radius * .64),
  new Phaser.Math.Vector2(x + radius * .72, y + radius * .25),
  new Phaser.Math.Vector2(x, y + radius * .9),
  new Phaser.Math.Vector2(x - radius * .72, y + radius * .25),
  new Phaser.Math.Vector2(x - radius * .82, y - radius * .64),
 ];
 g.fillStyle(0x68d4ee, alpha * .13).fillPoints(points, true);
 g.lineStyle(5, 0x174e66, alpha * .88).strokePoints(points, true);
 g.lineStyle(2, 0xbdf4ff, alpha).strokePoints(points, true);
 g.lineStyle(2, 0x85d7ff, alpha * .8).lineBetween(x, y + radius * .83, x, y + radius * .53);
 for (const side of [-1, 1]) {
  g.lineStyle(3, 0x9de8ff, alpha * .85)
   .lineBetween(x + side * radius * .68, y - radius * .56, x + side * radius * .60, y - radius * .13);
 }
 g.fillStyle(0xeeffff, alpha).fillRect(x - 2, y - radius - 2, 4, 4);
}

export function renderMeteorShower(g: Phaser.GameObjects.Graphics, elapsed: number) {
 const { interval, waves, afterglow } = METEOR_SHOWER;
 for (let wave = 0; wave < waves; wave++) {
  const time = elapsed - wave * interval;
  if (time < 0 || time >= interval + afterglow) continue;
  const impact = time >= interval;
  const fade = impact ? 1 - (time - interval) / afterglow : 1;
  for (let index = 0; index < 16; index++) {
   const x = (index % 4 + .5) * WORLD.width / 4 + Math.sin(index * 2.3 + wave * 3.1) * 32;
   const y = (Math.floor(index / 4) + .5) * WORLD.height / 4 + Math.cos(index * 1.7 + wave * 2.2) * 49;
   if (impact) {
    const ring = 8 + 26 * (1 - fade);
    g.fillStyle(0xc75327, fade * .35).fillEllipse(x, y, ring * 2, ring);
    g.lineStyle(2.5, 0xffcf89, fade * .8).strokeEllipse(x, y, ring * 2, ring);
    g.fillStyle(0xffefb9, fade).fillRect(x - 2, y - 3, 4, 6);
   } else {
    const drop = (time / interval) ** (1.2 + .38 * (index % 3));
    const height = (1 - drop) * (140 + 18 * (index % 5));
    const bx = x - height * .48, by = y - height;
    g.lineStyle(1.5, 0xe4a967, drop * .58).strokeEllipse(x, y, 20, 10);
    g.fillStyle(0xba4d48, .81).fillTriangle(bx - 24, by - 54, bx - 6, by + 3, bx + 6, by - 3);
    g.fillStyle(0xffaf60, .95).fillTriangle(bx - 17, by - 37, bx - 3, by + 2, bx + 4, by - 2);
    g.fillStyle(0xfff0c8, .98).fillCircle(bx, by, 4);
   }
  }
 }
}

export function renderSkillEffect(g: Phaser.GameObjects.Graphics, effect: Effect, opacity: number) {
 const { kind, x, y, radius, angle, color, halfAngle, x2 = x, y2 = y } = effect;
 const progress = 1 - opacity;
 const alpha = Math.min(1, opacity * 1.6);
 switch (kind) {
  case 'twinCut': {
   const reach = radius * (.6 + progress);
   g.lineStyle(4, color, alpha).beginPath().arc(x - 4, y, reach, -.95, 1.2).strokePath();
   if (progress > .16) g.lineStyle(3, 0xffedc5, alpha).beginPath().arc(x + 4, y, reach, 2.1, 4.2).strokePath();
   break;
  }
  case 'forkShot': {
   const t = Math.min(1, progress * 4);
   const dx = x2 - x, dy = y2 - y, length = Math.hypot(dx, dy) || 1;
   const tx = x + dx * t, ty = y + dy * t;
   g.lineStyle(2, color, alpha).lineBetween(tx - dx * .24, ty - dy * .24, tx, ty);
   const ux = dx / length, uy = dy / length;
   g.fillStyle(0xe3ffe2, alpha).fillTriangle(tx, ty, tx - 9*ux + 4*uy, ty - 9*uy - 4*ux, tx - 9*ux - 4*uy, ty - 9*uy + 4*ux);
   break;
  }
  case 'duskSeal': {
   const reach = radius * (1.1 - .75 * progress);
   g.lineStyle(2, color, alpha).strokeCircle(x, y, reach);
   g.lineStyle(3, 0xffccff, alpha).beginPath().moveTo(x,y-reach).lineTo(x+reach*.55,y)
    .lineTo(x,y+reach).lineTo(x-reach*.55,y).closePath().strokePath();
   break;
  }
  case 'whirl':
   renderSwordCut(g, effect, opacity);
   break;
  case 'shieldRaise':
   renderShield(g, x, y - 12, radius * (1.05 + progress * .65), opacity * .8);
   break;
  case 'shieldBreak': {
   const cy = y - 12, reach = radius * (.55 + progress);
   g.lineStyle(3, color, opacity).strokeCircle(x, cy, reach * .84);
   for (let i = 0; i < 7; i++) {
    const direction = i * Math.PI * 2 / 7;
    const dx = Math.cos(direction), dy = Math.sin(direction);
    const px = x + dx * reach, py = cy + dy * reach;
    g.fillStyle(i % 2 ? color : 0xefffff, alpha).fillTriangle(
     px + dx * 10, py + dy * 10, px - dx * 5 + dy * 5, py - dy * 5 - dx * 5, px - dx * 5 - dy * 5, py - dy * 5 + dx * 5);
   }
   break;
  }
  case 'bash': {
   const span = halfAngle ?? 1, front = radius * (.46 + progress * .54);
   g.lineStyle(13, 0x883d28, alpha * .78).beginPath().arc(x, y, front, angle - span, angle + span).strokePath();
   g.lineStyle(6, color, alpha).beginPath().arc(x, y, front, angle - span, angle + span).strokePath();
   g.lineStyle(2, 0xfff2ce, alpha).beginPath().arc(x, y, front + 4, angle - span * .75, angle + span * .75).strokePath();
   // Riveted front plate and parallel push marks follow the knockback direction.
   for (const offset of [-.55, 0, .55]) {
    const a = angle + offset * span, dx = Math.cos(a), dy = Math.sin(a);
    const bx = x + dx * front, by = y + dy * front;
    g.fillStyle(0xffecad, alpha).fillCircle(bx, by, 2.4);
    g.lineStyle(3, 0xffca85, opacity * .8).lineBetween(bx - dx * 8, by - dy * 8, bx - dx * 24, by - dy * 24);
   }
   break;
  }
  case 'bashImpact': {
   const dx = x2 - x, dy = y2 - y, length = Math.hypot(dx, dy) || 1;
   const ox = dy / length * 7, oy = -dx / length * 7;
   g.fillStyle(0xb46e3f, opacity * .33).fillTriangle(x + ox, y + oy, x - ox, y - oy, x2, y2);
   for (let i = 1; i <= 5; i++) {
    const t = (i - .5) / 5;
    g.lineStyle(2.5, i % 2 ? color : 0xffe4af, opacity * .7)
     .lineBetween(x + dx * t + ox, y + dy * t + oy, x + dx * (t + .06) + ox, y + dy * (t + .06) + oy);
   }
   g.lineStyle(2, color, opacity).strokeCircle(x2, y2, radius * (.4 + progress));
   break;
  }
  case 'lance':
  case 'deadeye':
  case 'prism': {
   const dx = x2 - x, dy = y2 - y, length = Math.hypot(dx, dy) || 1;
   const width = kind === 'lance' ? radius * alpha : kind === 'prism' ? 8 : 4;
   const ox = dy / length * width, oy = -dx / length * width;
   if (kind === 'lance') {
    g.fillStyle(color, alpha * .86).fillTriangle(x - ox, y - oy, x + ox, y + oy, x2, y2);
    const tip = Math.min(1, .22 + progress * 4), tx = x + dx * tip, ty = y + dy * tip;
    g.fillStyle(0xfff1b4, alpha).fillTriangle(tx, ty, tx - dx * .22 + ox * .48, ty - dy * .22 + oy * .48,
     tx - dx * .22 - ox * .48, ty - dy * .22 - oy * .48);
   } else {
    g.lineStyle(width + 3, kind === 'deadeye' ? 0xa45026 : color, alpha * .66).lineBetween(x, y, x2, y2);
    if (kind === 'prism') g.lineStyle(2, 0x65f1ea, alpha).lineBetween(x + ox, y + oy, x2, y2);
   }
   g.lineStyle(kind === 'deadeye' ? 2 : 3, 0xfff5d5, alpha).lineBetween(x, y, x2, y2);
   const marker = radius * (.65 + progress * .72);
   g.lineStyle(2, color, alpha).strokeCircle(x2, y2, kind === 'lance' ? marker * .45 : marker);
   if (kind === 'prism') {
    g.lineStyle(1.5, 0xfbdeff, alpha).lineBetween(x - ox * .56, y - oy * .56, x2, y2);
    g.fillStyle(0xc2fffa, alpha).fillTriangle(x2 - marker, y2, x2, y2 - marker, x2 + marker, y2);
    g.fillStyle(0x856ee1, alpha * .9).fillTriangle(x2 - marker, y2, x2, y2 + marker, x2 + marker, y2);
   } else if (kind === 'deadeye') {
    g.lineBetween(x2 - marker - 6, y2, x2 - marker + 4, y2).lineBetween(x2 + marker - 4, y2, x2 + marker + 6, y2)
     .lineBetween(x2, y2 - marker - 6, x2, y2 - marker + 4).lineBetween(x2, y2 + marker - 4, x2, y2 + marker + 6);
    g.fillStyle(0xffd68d, alpha).fillTriangle(x2 - ox, y2 - oy, x2 + ox, y2 + oy, x2 + dx / length * 14, y2 + dy / length * 14);
   }
   break;
  }
  case 'ricochetImpact': {
   const reach = radius * (.45 + progress);
   g.lineStyle(2.5, color, alpha).strokeCircle(x, y, reach * .5);
   for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, dx = Math.cos(a), dy = Math.sin(a);
    g.lineStyle(2, 0xe2ffff, alpha).lineBetween(x + dx * reach * .62, y + dy * reach * .62, x + dx * reach, y + dy * reach);
   }
   break;
  }
  case 'ricochet': {
   const dx = x2 - x, dy = y2 - y, length = Math.hypot(dx, dy) || 1;
   const ox = -dy / length, oy = dx / length;
   const points = [new Phaser.Math.Vector2(x, y)];
   for (let i = 1; i < 6; i++) {
    const t = i / 6;
    const offset = (i % 2 ? -1 : 1) * Math.min(10, length * .12) * (.7 + .3 * Math.cos(i + angle + progress * 13));
    points.push(new Phaser.Math.Vector2(x + dx * t + ox * offset, y + dy * t + oy * offset));
   }
   points.push(new Phaser.Math.Vector2(x2, y2));
   const midpoint = points[3];
   g.lineStyle(6, 0x247fc4, opacity * .6).strokePoints(points);
   g.lineStyle(3, color, alpha).strokePoints(points);
   g.lineStyle(1.2, 0xefffff, alpha).strokePoints(points);
   g.lineStyle(1.5, color, opacity).lineBetween(midpoint.x, midpoint.y, midpoint.x + dx * .19 + ox * 12, midpoint.y + dy * .19 + oy * 12);
   g.lineStyle(1.5, 0xb5faff, opacity).strokeCircle(x2, y2, 3 + progress * 12);
   g.fillStyle(0xd7fffd, opacity).fillTriangle(x2 - 5, y2, x2, y2 - 5, x2 + 5, y2)
    .fillTriangle(x2 - 5, y2, x2, y2 + 5, x2 + 5, y2);
   break;
  }
  case 'lightning': {
   const points = [new Phaser.Math.Vector2(x, y)];
   for (let i = 1; i < 7; i++) {
    const t = i / 7;
    points.push(new Phaser.Math.Vector2(x + (x2 - x) * t + Math.sin(i * 3.4) * 14, y + (y2 - y) * t));
   }
   points.push(new Phaser.Math.Vector2(x2, y2));
   g.lineStyle(7, 0x5462c6, opacity * .67).strokePoints(points);
   g.lineStyle(2.7, 0xeaf9ff, alpha).strokePoints(points);
   g.lineStyle(1.8, 0x91d9ff, alpha).strokePoints([points[3],
    new Phaser.Math.Vector2(points[3].x - 17, points[3].y + 15),
    new Phaser.Math.Vector2(x2 - 25, y2 - 12)]);
   g.lineStyle(2, 0xdfebff, opacity).strokeEllipse(x2, y2 + 2, 13 + progress * 38, 8 + progress * 14);
   break;
  }
  case 'fire': {
   g.fillStyle(0xc54937, opacity * .2).fillCircle(x, y, radius);
   g.lineStyle(2, 0xe86c4a, alpha * .8).strokeCircle(x, y, radius * (.73 + .27 * progress));
   for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3, reach = radius * (.38 + progress * .52);
    const px = x + Math.cos(angle) * reach, py = y + Math.sin(angle) * reach;
    g.fillStyle(0xdc6333, alpha).fillTriangle(px - 4, py + 3, px + 4, py + 3, px + 3, py - 12 - 8 * progress);
    g.fillStyle(0xffd288, opacity).fillRect(px - 1, py - 4 - progress * 6, 3, 7);
   }
   g.lineStyle(1.7, 0xffe1a6, opacity).strokePoints([
    new Phaser.Math.Vector2(x, y - 12), new Phaser.Math.Vector2(x + 10, y + 5),
    new Phaser.Math.Vector2(x, y + 11), new Phaser.Math.Vector2(x - 10, y + 5),
   ], true);
   break;
  }
  case 'quake':
  case 'blast': {
   const r = radius * (.23 + progress * .77);
   g.fillStyle(color, alpha * .19).fillCircle(x, y, r);
   g.lineStyle(kind === 'quake' ? 4 : 2, color, alpha).strokeCircle(x, y, r);
   for (let i = 0; i < 9; i++) {
    const a = i * 2.399, cx = Math.cos(a), cy = Math.sin(a);
    const inner = r * (.28 + .12 * (i % 3)), outer = r * (.7 + .08 * (i % 4));
    if (kind === 'quake') {
     const bend = (inner + outer) / 2;
     const bx = x + cx * outer, by = y + cy * outer;
     const lift = Math.sin(Math.PI * progress) * (9 + (i % 3) * 5);
     g.fillStyle(0x644836, opacity * .45).fillEllipse(bx, by, 9, 4);
     g.fillStyle(0xad8054, alpha).fillTriangle(bx - 5, by - lift, bx + 3, by - lift - 6, bx + 5, by - lift + 2);
     g.lineStyle(1.8, 0xffdb98, alpha).lineBetween(bx - 5, by - lift, bx + 3, by - lift - 6);
     g.lineStyle(3, 0x684832, alpha).strokePoints([
      new Phaser.Math.Vector2(x + cx * inner, y + cy * inner),
      new Phaser.Math.Vector2(x + cx * bend + cy * 7, y + cy * bend - cx * 7),
      new Phaser.Math.Vector2(x + cx * outer, y + cy * outer),
     ]);
    } else {
     g.fillStyle(i % 2 ? color : 0xffce70, alpha).fillTriangle(
      x + cx * inner - cy * 6, y + cy * inner + cx * 6, x + cx * inner + cy * 6, y + cy * inner - cx * 6,
      x + cx * outer, y + cy * outer);
    }
   }
   break;
  }
  case 'sunder': {
   const fall = Math.max(0, 1 - progress * 3);
   const vertical = fall * 44, drift = fall * -22;
   // Two cold metal plates separate along the hot fracture at contact.
   const split = Math.min(1, progress * 3) * radius * .46;
   for (const side of [-1, 1]) {
    const bx = x + side * split, by = y + progress * progress * 9;
    g.fillStyle(0x425970, alpha * .9).fillTriangle(bx, by - 10, bx + side * 12, by - 5, bx + side * 6, by + 9);
    g.lineStyle(2, 0xc6e3ee, alpha).lineBetween(bx, by - 10, bx + side * 12, by - 5);
   }
   g.lineStyle(7, color, alpha).lineBetween(x + drift, y - vertical, x + drift * 2 + 18, y - vertical - 38);
   g.lineStyle(3, 0xffedb2, alpha).lineBetween(x + drift, y - vertical, x + drift * 2 + 18, y - vertical - 34);
   for (let i = 0; i < 7; i++) {
    const a = i * 2.399, r = radius * (.3 + progress * .8);
    const bx = x + Math.cos(a) * r, by = y + Math.sin(a) * r;
    g.fillStyle(i % 2 ? color : 0xffd779, alpha).fillRect(bx, by, 4, 4);
   }
   break;
  }
  case 'gravity': {
   const r = radius * (1 - progress * .72);
   g.fillStyle(0x4f367d, opacity * .12).fillCircle(x, y, radius);
   g.lineStyle(1.5, color, opacity * .5).strokeCircle(x, y, radius);
   for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + progress * 2;
    g.lineStyle(5, 0x63489d, alpha * .79).beginPath().arc(x, y, r * (.78 + i % 2 * .18), a, a + Math.PI / 4).strokePath();
    g.lineStyle(1.6, 0xd7baee, alpha).beginPath().arc(x, y, r * (.78 + i % 2 * .18), a + .1, a + Math.PI / 4).strokePath();
    g.fillStyle(0xe1c4ff, opacity).fillRect(x + Math.cos(a) * r * .66 - 2, y + Math.sin(a) * r * .66 - 2, 4, 4);
   }
   g.fillStyle(0x35224d, alpha).fillCircle(x, y, 6 + r * .12);
   g.lineStyle(2, 0xdac5ff, opacity).strokeEllipse(x, y, 17 + r * .28, 10 + r * .17);
   break;
  }
  case 'runeCross': {
   const width = (halfAngle ?? 14) * 2;
   const reach = radius * (.76 + progress * .24);
   g.fillStyle(0x764091, alpha * .47).fillRect(x - reach, y - width / 2, reach * 2, width).fillRect(x - width / 2, y - reach, width, reach * 2);
   g.lineStyle(1.8, 0xe3aaff, alpha * .92).strokeRect(x - reach, y - width / 2, reach * 2, width)
    .strokeRect(x - width / 2, y - reach, width, reach * 2);
   g.lineStyle(3, 0xffe9ff, alpha).lineBetween(x - reach, y, x + reach, y).lineBetween(x, y - reach, x, y + reach);
   g.lineStyle(2, 0xf5b4ff, opacity * .86).strokeCircle(x, y, width * (.46 + progress * .28));
   g.lineStyle(2, color, alpha).strokePoints([new Phaser.Math.Vector2(x, y - width), new Phaser.Math.Vector2(x + width, y), new Phaser.Math.Vector2(x, y + width), new Phaser.Math.Vector2(x - width, y)], true);
   for (let arm = 0; arm < 4; arm++) {
    const angle = arm * Math.PI / 2, dx = Math.cos(angle), dy = Math.sin(angle);
    for (const mark of [.48, .76]) {
     const bx = x + dx * reach * mark, by = y + dy * reach * mark;
     g.lineBetween(bx - dy * 8, by + dx * 8, bx + dy * 8, by - dx * 8);
    }
    g.fillStyle(0xfff4ff, opacity).fillRect(x + dx * reach - 2, y + dy * reach - 2, 4, 4);
   }
   break;
  }
  case 'evolve': {
   const beamW = (18 + 16 * Math.sin(progress * Math.PI)) * opacity;
   const beamH = 140 + progress * 80;
   g.fillStyle(color, opacity * .28).fillRect(x - beamW, y - beamH, beamW * 2, beamH);
   g.fillStyle(0xfff4c2, opacity * .52).fillRect(x - beamW * .42, y - beamH, beamW * .84, beamH);
   g.lineStyle(3, 0xffe494, alpha).strokeEllipse(x, y + 4, radius * (.5 + progress * .7), radius * (.22 + progress * .32));
   for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + progress * 1.4, r = radius * (.28 + progress * .72);
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * .55 - progress * 32;
    g.fillStyle(i % 2 ? 0xfff8d6 : color, opacity).fillRect(px - 2, py - 2, 4, 4);
   }
   break;
  }
  default:
   return false;
 }
 return true;
}
