import Phaser from 'phaser';
import { METEOR_SHOWER, WORLD } from './config';
import type { Effect, GroundField, Hazard, Projectile, Vec } from './types';

// A tapered edge travels through the same sector that the simulation hit.
export function renderSwordCut(g: Phaser.GameObjects.Graphics, effect: Effect, opacity: number) {
 const { x, y, angle, radius, kind } = effect;
 const span = effect.halfAngle ?? Math.PI / 4;
 const heavy = kind === 'whirl';
 const elapsed = 1 - opacity;
 const tip = Math.min(1, .26 + elapsed * 3.6);
 const heel = Math.max(0, (elapsed - .22) * 1.25);
 const alpha = Math.min(1, opacity * 1.8);
 const finish = effect.cut === 3;
 const reverse = effect.cut === 2;
 const arcs = finish ? 2 : 1;
 if (heavy) {
  // Sparks follow the leading edge, then peel away from the blade.
  for (let i=0; i<(finish ? 9 : 5); i++) {
   const t = Math.max(0,tip - i*.11);
   const a = angle + (reverse ? -1 : 1) * span * (2*t-1);
   const reach = radius*(.77+.19*(i%3)/2+.18*elapsed);
   const dx = Math.cos(a), dy = Math.sin(a);
   const px=x+dx*reach, py=y+dy*reach, length=(finish ? 13 : 8)*alpha;
   g.fillStyle(i%2 ? 0xfff6ba : effect.color,alpha)
    .fillTriangle(px-dy*2,py+dx*2,px+dy*2,py-dx*2,px+dx*length,py+dy*length);
  }
 }
 for (let layer = 0; layer < arcs; layer++) {
  const reach = radius * (1 - .19 * layer) * (reverse ? .91 : 1);
  const width = (finish ? 21 : heavy ? 12 : 8) * (1 - .35 * layer);
  const segments = 12;
  let ax = 0, ay = 0, ix = 0, iy = 0;
  for (let i = 0; i <= segments; i++) {
   const t = i / segments;
   const a = angle + (reverse ? -1 : 1) * span * (2 * (heel + (tip - heel) * t) - 1);
   const dx = Math.cos(a), dy = Math.sin(a);
   const outer = reach * (.94 + .06 * t);
   const inner = outer - width * Math.sin(Math.PI * t) * alpha;
   const bx = x + dx * outer, by = y + dy * outer, jx = x + dx * inner, jy = y + dy * inner;
   if (i > 0) {
    g.fillStyle(heavy ? effect.color : 0x76a8c0, alpha * .88)
     .fillTriangle(ax, ay, bx, by, ix, iy).fillTriangle(ix, iy, bx, by, jx, jy);
    if (heavy) g.lineStyle(finish ? 3 : 2, 0xbb4828, alpha*.8).lineBetween(ix,iy,jx,jy);
    g.lineStyle(finish ? 3.5 : layer ? 1.5 : 2.5, heavy ? 0xfffad6 : 0xf2fcff, alpha).lineBetween(ax, ay, bx, by);
   }
   ax = bx; ay = by; ix = jx; iy = jy;
  }
 }
}

const arrowColors = {
 standard: { head: 0xf4faf6, shaft: 0xf3cd92, feathers: 0xf17054, length: 19 },
 volley: { head: 0xfff2cc, shaft: 0xe6b370, feathers: 0xf9a64d, length: 16 },
 ricochet: { head: 0xdaf8ff, shaft: 0xb5d6e4, feathers: 0x53c4ff, length: 21 },
 deadeye: { head: 0xfff0b3, shaft: 0xffdda1, feathers: 0xe79841, length: 26 },
 greatbow: { head: 0xfff6b5, shaft: 0xf9ab29, feathers: 0xff7320, length: 40 },
 ice: { head: 0xe9ffff, shaft: 0x5ee4ff, feathers: 0x4ba9ff, length: 23 },
 blast: { head: 0xffc56a, shaft: 0xf3b080, feathers: 0xff6539, length: 21 },
 evolved: { head: 0xf2ffe0, shaft: 0xd8f8c3, feathers: 0x69ee9b, length: 25 },
 rain: { head: 0xfff3bd, shaft: 0xe7c890, feathers: 0xb3e48d, length: 16 },
};

function flightArrow(g: Phaser.GameObjects.Graphics, x: number, y: number, angle: number, style: keyof typeof arrowColors, alpha = 1) {
 const { head, shaft, feathers, length } = arrowColors[style];
 const dx = Math.cos(angle), dy = Math.sin(angle);
 const tailX = x - dx * length, tailY = y - dy * length;
 const at = (along: number, across = 0) => ({ x: x + dx * along - dy * across, y: y + dy * along + dx * across });
 const triangle = (a: { x: number; y: number }, b: typeof a, c: typeof a) => g.fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
 g.lineStyle(3.4, 0x493128, alpha).lineBetween(tailX, tailY, x, y);
 g.lineStyle(1.5, shaft, alpha).lineBetween(tailX, tailY, x, y);
 for (const side of [-1, 1]) {
  g.fillStyle(0x493128, alpha);
  triangle(at(-length - 2, side * 3.8), at(-length + 7), at(-length - 1));
  g.fillStyle(feathers, alpha);
  triangle(at(-length - 1, side * 2.8), at(-length + 5), at(-length));
 }
 g.fillStyle(0x493128, alpha);
 triangle(at(9), at(-2, -4.6), at(-2, 4.6));
 g.fillStyle(head, alpha);
 triangle(at(6.5), at(-1, -2.9), at(-1, 2.9));
}

export function renderArrowShot(g: Phaser.GameObjects.Graphics, shot: Projectile, angle: number) {
 const style = shot.chill ? 'ice' : shot.evolution === 'arrow' ? 'evolved' : shot.skillShot;
 if (style === 'blast' || style === 'evolved' || style === 'greatbow' || style === 'ice') {
  if (style === 'greatbow' || style === 'ice') {
   const length = style === 'ice' ? 34 : 70;
   g.lineStyle(shot.critical ? 9 : 5, arrowColors[style].shaft, .52).lineBetween(
    shot.x,shot.y,shot.x-Math.cos(angle)*length,shot.y-Math.sin(angle)*length);
  }
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const { feathers, length } = arrowColors[style];
  for (let i = 0; i < 3; i++) {
   const d = length + 6 + i * 5, side = i % 2 ? -2 : 2;
   g.fillStyle(feathers, .67 - i * .17).fillCircle(shot.x - dx * d - dy * side, shot.y - dy * d + dx * side, 1.8 - i * .4);
  }
 }
 flightArrow(g, shot.x, shot.y, angle, style && style !== 'blade' ? style : 'standard');
}

export function renderMageShot(g: Phaser.GameObjects.Graphics, shot: Projectile, angle: number, trail: readonly Vec[]) {
 const { x, y, evolution } = shot;
 const orb = evolution === 'orb', shard = evolution === 'shard';
 const ink = orb ? 0x822957 : shard ? 0x7c416f : 0x392664;
 const color = orb ? 0xff6bc0 : shard ? 0xffa9dc : 0x9a78f3;
 const light = orb || shard ? 0xffe2f3 : 0xe9e0ff;
 const radius = orb ? 9 : shard ? 5 : 7;
 for (let i = 0; i < trail.length; i++) {
  const from = trail[i], to = trail[i + 1] ?? shot;
  const weight = (i + 1) / (trail.length + 1);
  g.lineStyle(1 + radius * weight * .57, color, .2 + weight * .48)
   .lineBetween(from.x, from.y, to.x, to.y);
 }
 const point = (offset: number, reach: number) => new Phaser.Math.Vector2(
  x + Math.cos(angle + offset) * reach, y + Math.sin(angle + offset) * reach);
 const facets = [point(0, radius + 2), point(Math.PI / 2, radius * .76),
  point(Math.PI, radius), point(-Math.PI / 2, radius * .76)];
 g.fillStyle(ink, .98).fillPoints(facets, true);
 g.lineStyle(1.6, color, .97).strokePoints(facets, true);
 g.fillStyle(light, .97).fillTriangle(x, y - radius * .48, x + radius * .55, y, x, y + radius * .44);
 g.fillStyle(color, .92).fillTriangle(x, y - radius * .48, x - radius * .55, y, x, y + radius * .44);
}

export function renderParrySpark(g: Phaser.GameObjects.Graphics, effect: Effect, opacity: number) {
 const { x, y, angle } = effect;
 for (let i = -1; i <= 1; i++) {
  const a = angle + Math.PI + i * .48, dx = Math.cos(a), dy = Math.sin(a);
  const spread = 4 + (1 - opacity) * (16 - Math.abs(i) * 4);
  g.lineStyle(i === 0 ? 2.4 : 1.5, i ? 0xffa751 : 0xffedbf, opacity)
   .lineBetween(x + dx * spread * .38, y + dy * spread * .38, x + dx * spread, y + dy * spread);
 }
}

export function renderSkillShot(g: Phaser.GameObjects.Graphics, shot: Projectile, angle: number) {
 const { x, y } = shot;
 const dx = Math.cos(angle), dy = Math.sin(angle);
 for (const side of [-1, 1]) {
  const wingX = x - dx * 12 - dy * 11 * side, wingY = y - dy * 12 + dx * 11 * side;
  g.fillStyle(0x207679, .93).fillTriangle(wingX, wingY, x + dx * 9, y + dy * 9, x - dx * 4, y - dy * 4);
  g.lineStyle(2.5, 0xbfffee, .98).lineBetween(wingX, wingY, x + dx * 9, y + dy * 9);
  g.lineStyle(2, 0x5ccebf, .65).lineBetween(wingX - dx * 15, wingY - dy * 15, wingX - dx * 3, wingY - dy * 3);
 }
}

export function renderArrowRain(ground: Phaser.GameObjects.Graphics, air: Phaser.GameObjects.Graphics, h: Hazard, progress: number, wave: number) {
 const { x, y, radius } = h;
 const fade = h.fired ? Math.min(1, h.life / .45) : 1;
 ground.fillStyle(0x527b41, fade * .12).fillCircle(x, y, radius);
 ground.lineStyle(1.5, 0x4c6133, fade * .68).strokeCircle(x, y, radius);
 for (let i = 0; i < 9; i++) {
  const a = i * 2.399 + wave * .63, r = Math.sqrt((i + .5) / 9) * radius * .9;
  const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
  ground.fillStyle(0xffdfa4, fade * .55).fillEllipse(px, py, 5, 2.5);
  const fall = Math.max(0, (progress - .1 * (i % 3)) / (1 - .1 * (i % 3)));
  const lift = (1 - fall) * (76 + (i % 3) * 16);
  flightArrow(air, px - lift * .28, py - lift, 1.3, 'rain', fade * Math.min(1, fall * 5));
 }
}

export function renderArcherField(g: Phaser.GameObjects.Graphics, field: GroundField, scroll: number, clock: number) {
 const { x, radius } = field;
 const y = field.groundY + scroll, fade = Math.min(1, field.remaining * 3);
 g.fillStyle(0xe48142, .16 * fade).fillCircle(x, y, radius);
 for (let i = 0; i < 8; i++) {
  const angle = i * Math.PI / 4;
  g.lineStyle(1.6, 0xef994f, .68 * fade).beginPath()
   .arc(x, y, radius - 1, angle, angle + .52).strokePath();
  const reach = radius * (.29 + (i % 3) * .25);
  const height = 4 + (Math.sin(clock * 7 + i * 1.88) + 1) * 3;
  const px = x + Math.cos(angle) * reach, py = y + Math.sin(angle) * reach;
  g.fillStyle(0xba572d, fade * .64).fillTriangle(px - 3, py + 1, px + 3, py + 1, px + 1, py - height);
  g.fillStyle(0xffcc72, fade).fillRect(px - 1, py - height * .52, 2, height * .48);
 }
}

export function renderWindWard(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, clock: number) {
 g.lineStyle(1.5, 0x83e8c2, .42).strokeCircle(x, y, radius);
 for (let i = 0; i < 4; i++) {
  const angle = clock * .4 + i * Math.PI / 2;
  g.lineStyle(2.5, 0xc4ffe5, .58).beginPath().arc(x, y, radius, angle, angle + .32).strokePath();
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
   const hand = angle + Math.PI / 2;
   const pairedCut = (time: number, side: number, tint: number) => {
    if (time < 0 || time > 1) return;
    const strength = Math.sin(Math.PI * time) ** .6;
    const shift = side * (3 + time * 9), cx = x + Math.cos(hand) * shift, cy = y + Math.sin(hand) * shift;
    const strokeAngle = angle + side * .68;
    const dx = Math.cos(strokeAngle), dy = Math.sin(strokeAngle), reach = radius * (1.06 + time * .4);
    g.fillStyle(tint, strength * .9).fillTriangle(cx - dx * reach, cy - dy * reach,
     cx + dx * reach, cy + dy * reach, cx - dy * 6 * side, cy + dx * 6 * side);
    g.lineStyle(2.2, 0xfff0cf, strength).lineBetween(cx - dx * reach * .75, cy - dy * reach * .75,
     cx + dx * reach, cy + dy * reach);
    g.fillStyle(tint, strength).fillRect(cx + dx * 10 - 1, cy + dy * 10 - 1, 3, 3);
   };
   pairedCut(progress * 1.48 + .13, -1, 0xf4a54c);
   pairedCut((progress - .25) * 1.5, 1, 0xda794e);
   break;
  }
  case 'soul': {
   for (let i=4; i>=0; i--) {
    const t = Math.max(0,progress-i*.06);
    g.fillStyle(i ? 0x9124bb : 0xffefff,1-i*.16)
     .fillCircle(x+(x2-x)*t,y+(y2-y)*t-16*Math.sin(Math.PI*t)-10,5-i*.6);
   }
   break;
  }
  case 'sealEnd': {
   const r=radius*(.5+progress*.6);
   g.lineStyle(5*opacity,0x8a39df,alpha).beginPath().arc(x,y-10,r,.22,2.8).strokePath();
   g.lineStyle(2,0xf8caff,alpha).beginPath().arc(x,y-11,r,.4,2.6).strokePath();
   break;
  }
  case 'duskSeal': {
   const closing = Math.min(1, progress * 2.65), reach = radius * (1 - .78 * closing);
   for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2 + (1 - closing) * .45;
    const dx = Math.cos(a), dy = Math.sin(a), cx = x + dx * reach, cy = y + dy * reach;
    g.fillStyle(0x4b265b, alpha).fillTriangle(cx - dy * 5, cy + dx * 5, cx + dy * 5, cy - dx * 5,
     cx - dx * 9, cy - dy * 9);
    g.lineStyle(1.75, color, alpha).lineBetween(cx, cy, cx - dx * 8, cy - dy * 8);
   }
   if (closing > .7) {
    const burst = (closing - .7) / .3;
    g.fillStyle(0xffdaf5, alpha).fillCircle(x, y, 3 + 3 * burst);
    g.lineStyle(2, color, opacity * burst).strokeCircle(x, y, 7 + radius * progress);
   }
   break;
  }
  case 'orbSplit': {
   const flare = Math.min(1, opacity * 1.7), reach = 5 + radius * progress;
   g.fillStyle(0xffd5f3, opacity * .6).fillCircle(x, y, Math.max(1, 7 * opacity));
   for (const offset of [-1.55, Math.PI, 1.55]) {
    const a = angle + offset, dx = Math.cos(a), dy = Math.sin(a);
    const edge = x + dx * reach, height = y + dy * reach;
    g.fillStyle(0xff84c7, flare).fillTriangle(edge + dx * 5, height + dy * 5,
     edge - dx * 4 - dy * 4, height - dy * 4 + dx * 4, edge - dx * 4 + dy * 4, height - dy * 4 - dx * 4);
    g.lineStyle(1.4, 0xffe3f4, flare).lineBetween(edge, height, edge - dx * 5, height - dy * 5);
   }
   break;
  }
  case 'shotImpact': {
   const reach = 4 + radius * progress;
   for (const offset of [-.92, -.46, .46, .92]) {
    const a = angle + offset, dx = Math.cos(a), dy = Math.sin(a);
    g.lineStyle(1.5, color, opacity).lineBetween(x + dx * reach * .48, y + dy * reach * .48, x + dx * reach, y + dy * reach);
   }
   g.fillStyle(0xfff4df, opacity).fillEllipse(x, y, 4 + 3 * opacity, 3);
   break;
  }
  case 'parrySpark':
   renderParrySpark(g, effect, opacity);
   break;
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
  case 'deadeye': {
   const reach = radius * (.5 + progress);
   g.lineStyle(2, color, alpha).strokeCircle(x, y - 6, reach * .55);
   for (const offset of [-.9, -.42, .42, .9]) {
    const a = angle + offset, dx = Math.cos(a), dy = Math.sin(a);
    g.lineStyle(1.8, 0xffecbc, alpha).lineBetween(x + dx * reach * .45, y - 6 + dy * reach * .45,
     x + dx * reach, y - 6 + dy * reach);
   }
   break;
  }
  case 'lance': {
   const dx = x2 - x, dy = y2 - y, length = Math.hypot(dx, dy) || 1;
   const ux = dx / length, uy = dy / length;
   const advance = Math.min(1, .33 + progress * 4);
   const tipX = x + dx * advance, tipY = y + dy * advance;
   const backX = tipX - ux * Math.min(length * advance, 56);
   const backY = tipY - uy * Math.min(length * advance, 56);
   g.lineStyle(3, 0xcb7940, opacity * .5).lineBetween(x + ux * 12, y + uy * 12, backX, backY);
   const width = Math.min(12, radius * .46);
   g.fillStyle(0x783d30, alpha).fillTriangle(backX - uy * width, backY + ux * width,
    backX + uy * width, backY - ux * width, tipX, tipY);
   g.fillStyle(0xffc46a, alpha).fillTriangle(backX - uy * width * .55, backY + ux * width * .55,
    backX + uy * width * .55, backY - ux * width * .55, tipX, tipY);
   g.lineStyle(2, 0xfff2c8, alpha).lineBetween(backX, backY, tipX, tipY);
   if (progress < .42) g.lineStyle(2, color, opacity).lineBetween(x + ux * 19 - uy * 8, y + uy * 19 + ux * 8,
    x + ux * 19 + uy * 8, y + uy * 19 - ux * 8);
   break;
  }
  case 'prism': {
   const dx = x2 - x, dy = y2 - y, length = Math.hypot(dx, dy) || 1;
   const ox = dy / length * 4, oy = -dx / length * 4;
   g.lineStyle(4, 0x7751c9, alpha * .8).lineBetween(x, y, x2, y2);
   g.lineStyle(1.6, 0xc5fff9, alpha).lineBetween(x + ox, y + oy, x2, y2);
   g.lineStyle(1.4, 0xf2a7ff, alpha).lineBetween(x - ox, y - oy, x2, y2);
   const reach = 5 + radius * progress * .65;
   const facets = [new Phaser.Math.Vector2(x2, y2 - reach), new Phaser.Math.Vector2(x2 + reach * .68, y2),
    new Phaser.Math.Vector2(x2, y2 + reach), new Phaser.Math.Vector2(x2 - reach * .68, y2)];
   g.fillStyle(0x393568, opacity * .9).fillPoints(facets, true);
   g.lineStyle(2, 0xc9fff8, alpha).strokePoints(facets, true);
   g.fillStyle(0xf4d7ff, alpha).fillTriangle(x2, y2 - reach * .64, x2 + reach * .45, y2, x2, y2 + reach * .55);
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
   g.lineStyle(13, 0x3668dc, opacity * .44).strokePoints(points);
   g.lineStyle(7, 0x50cbff, opacity * .92).strokePoints(points);
   g.lineStyle(3.8, 0xf6ffff, alpha).strokePoints(points);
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
  case 'quake': {
   // A fast pressure wave reveals branching seams. Shards travel up and fall back.
   const t = Math.min(1,progress*2.7), r = radius*(1-(1-t)**3);
   const pulse = alpha*(1-t*.84);
   g.fillStyle(0xffcc73,pulse*.21).fillCircle(x,y,r);
   g.lineStyle(6,0x713725,pulse*.65).strokeCircle(x,y,r);
   g.lineStyle(3,0xffefa4,pulse).strokeCircle(x,y,Math.max(0,r-1));
   for (let i=0;i<11;i++) {
    const a=i*Math.PI*2/11+.09*Math.sin(i*5), dx=Math.cos(a), dy=Math.sin(a);
    const sign=i%2 ? 1 : -1, reach=r*(.68+(i%4)*.095);
    const mx=x+dx*reach*.58-dy*sign*8, my=y+dy*reach*.58+dx*sign*8;
    const ex=x+dx*reach, ey=y+dy*reach;
    for (const lit of [false,true]) {
     g.lineStyle(lit ? 1.6 : 4.5, lit ? 0xffd66e : 0x522b23, alpha*(lit ? opacity : .76))
      .lineBetween(x+dx*r*.15,y+dy*r*.15,mx,my).lineBetween(mx,my,ex,ey)
      .lineBetween(mx,my,mx+dx*reach*.17+dy*sign*14,my+dy*reach*.17-dx*sign*14);
    }
    const lift = Math.sin(Math.PI*Math.min(1,progress*1.22))*(14+6*(i%3));
    const bx=ex+dx*progress*8, by=ey-lift, w=4+(i%3);
    g.fillStyle(0x412621,opacity*.55).fillEllipse(bx,ey,w*2,4);
    g.fillStyle(0x723e2c,alpha).fillTriangle(bx-w,by,bx+1,by-w*1.7,bx+w,by+2);
    g.fillStyle(0xf7b458,alpha).fillTriangle(bx-w,by,bx+1,by-w*1.7,bx+1,by-2);
   }
   break;
  }
  case 'blast': {
   const r = radius * (.23 + progress * .77);
   g.fillStyle(color, alpha * .19).fillCircle(x, y, r);
   g.lineStyle(2, color, alpha).strokeCircle(x, y, r);
   for (let i = 0; i < 9; i++) {
    const a = i * 2.399, cx = Math.cos(a), cy = Math.sin(a);
    const inner = r * (.28 + .12 * (i % 3)), outer = r * (.7 + .08 * (i % 4));
     g.fillStyle(i % 2 ? color : 0xffce70, alpha).fillTriangle(
      x + cx * inner - cy * 6, y + cy * inner + cx * 6, x + cx * inner + cy * 6, y + cy * inner - cx * 6,
      x + cx * outer, y + cy * outer);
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

export function drawGreatbow(g: Phaser.GameObjects.Graphics, p:Vec, target:Vec, drawn:number, critical:boolean) {
 const angle=Math.atan2(target.y-p.y,target.x-p.x), dx=Math.cos(angle), dy=Math.sin(angle);
 const at=(reach:number,side:number) => ({x:p.x+dx*reach-dy*side, y:p.y-11+dy*reach+dx*side});
 const color=critical ? 0xffc633 : 0xd19056;
 const notch=at(12-drawn*24,0);
 for (const sign of [-1,1]) {
  const arm=[at(26,0),at(24,sign*13),at(17,sign*25),at(5,sign*36)];
  for(let i=0;i<3;i++) {
   const a=arm[i],b=arm[i+1];
   g.lineStyle(7-i,0x502338,1).lineBetween(a.x,a.y,b.x,b.y);
   g.lineStyle(4-i,color,1).lineBetween(a.x,a.y,b.x,b.y);
  }
  g.lineStyle(1.6,0xfffce5,1).lineBetween(arm[3].x,arm[3].y,notch.x,notch.y);
 }
 const tip=at(51-drawn*20,0);
 flightArrow(g,tip.x,tip.y,angle,'greatbow');
 g.lineStyle(2,color,.95).strokeCircle(target.x,target.y-10,22-9*drawn);
 if (critical) g.fillStyle(0xffffbe,.9).fillCircle(tip.x,tip.y,3+3*drawn);
}
