import { WORLD } from './config';
import { clamp, distance, unit } from './math';
import type { BossStyle, Enemy, Vec } from './types';

// The 32px originals are from the CC0 Full archive listed in public/asset-credits.txt.
export const bossTiles = {
 spider: 'orb_spider', gator: 'alligator', malak: 'spiny_frog',
 scorpion: 'scorpion_new', golem: 'stone_golem', krag: 'golden_dragon',
 guardian: 'crystal_guardian', specter: 'silent_spectre', nyx: 'death_knight',
 blossom: 'thorn_hunter', treant: 'treant', heart: 'flayed_ghost_old',
 hound: 'hell_hound_new', molten: 'flesh_golem', ignis: 'vault_warden',
} as const;
export type RegionalBoss = keyof typeof bossTiles;
export function regionalBoss(style?: BossStyle): style is RegionalBoss {
 return !!style && Object.hasOwn(bossTiles, style);
}

export const bossCueSeconds = 1.14;
export interface BossZone extends Vec {
 kind: 'regionalBoss';
 end?: Vec;
 inner: number;
 radius: number;
 at: number;
 duration: number;
 hit?: boolean;
}
export interface BossCast {
 style: RegionalBoss;
 origin: Vec;
 elapsed: number;
 zones: BossZone[];
 motion?: { kind: 'leap'|'rush'; start: number; duration: number; end: Vec };
}

function bounded(x: number, y: number) {
 return { x: clamp(x, WORLD.margin, WORLD.width-WORLD.margin), y: clamp(y, WORLD.minY, WORLD.height-WORLD.margin) };
}

// Freeze all aim points at the first cue. The same geometry drives both rendering and damage.
export function planBossCast(style: RegionalBoss, e: Enemy, player: Vec): BossCast {
 const origin = { x:e.x, y:e.y }, p = { x:player.x, y:player.y };
 const aim = distance(origin,p) > 1 ? unit(origin,p) : { x:0, y:1 };
 const cast: BossCast = { style, origin, elapsed:0, zones:[] };
 const turn = e.wardenAttack ?? 0;
 const late = e.hp <= e.maxHp / 2;
 const power = late ? 1 : 0;
 const across = (n: number) => bounded(p.x - aim.y*n, p.y + aim.x*n);
 const ahead = (n: number) => bounded(p.x + aim.x*n, p.y + aim.y*n);
 function mark(point: Vec, radius: number, at: number, inner=0, duration=0, end?: Vec) {
  cast.zones.push({ kind:'regionalBoss', x:point.x, y:point.y, radius, inner, at, duration, end });
 }
 function beam(from: Vec, to: Vec, width: number, at: number, duration=0) {
  mark(from,width,at,0,duration,to);
 }
 function rush(extra: number, windup: number, travel: number) {
  const to = ahead(extra);
  const end = { x:clamp(to.x,30,WORLD.width-30), y:clamp(to.y,85,WORLD.height-34) };
  cast.motion = { kind:'rush', start:windup, duration:travel, end };
  beam(origin,end,e.radius,windup,travel);
 }
 function fracture(count: number) {
  for (let i=0; i<count; i++) mark(across((i-(count-1)/2)*65),39,1.04+i*.18);
 }
 switch (style) {
  case 'spider':
   mark(p,47,1.08,0,1.25);
   if (turn%2) mark(across(p.x<216 ? -76 : 76),35,1.58);
   break;
  case 'gator':
   rush(46,1.08,.45);
   break;
  case 'malak':
   if (turn%2) {
    beam(origin,ahead(52),20,.94);
    mark(p,54,1.43,0,1.2);
   } else {
    const end = {x:clamp(p.x,34,398),y:clamp(p.y,94,734)};
    cast.motion = {kind:'leap',start:.7,duration:.55,end};
    mark(end,65,1.25,0,1.35);
    if (late) mark(end,135,1.98,95);
   }
   break;
  case 'scorpion':
   beam(origin,ahead(32),18,.92);
   mark(p,43,1.52);
   break;
  case 'golem':
   fracture(3);
   break;
  case 'krag':
   if (turn%3 === 0) {
    rush(108,1.04,.58);
    if (late) mark(p,118,1.93,68);
   }
   else if (turn%3 === 1) fracture(5+2*power);
   else for (let i=0;i<3+power;i++) mark(bounded(p.x+(i%2 ? 58 : -58)*(i ? 1 : 0), p.y+(i-1)*70),47,1+i*.35);
   break;
  case 'guardian':
   beam({x:p.x,y:10},{x:p.x,y:755},21,1.12);
   if (turn%2) beam({x:12,y:p.y},{x:420,y:p.y},17,1.74);
   break;
  case 'specter':
   mark(p,121,1.23,62);
   mark(p,57,2.03);
   break;
  case 'nyx': {
   // Reflect across the nearest wall. The first ray and return share a mirror.
   const edge = p.x<216 ? 18 : 414;
   const mirror = { x:edge, y: (p.y+origin.y)/2 };
   beam(origin,mirror,16,.95);
   beam(mirror,p,19,1.39);
   if (turn%2 || late) beam(p,{x:432-edge,y:clamp(2*p.y-mirror.y,20,748)},18,1.86);
   if (turn%2) mark(p,142,2.35,91);
   break;
  }
  case 'blossom':
   for (const side of [-1,1]) mark(across(side*67),46,1.02);
   mark(p,42,1.77);
   break;
  case 'treant':
   mark(origin,155,1.24,70);
   if (turn%2) mark(p,48,1.89);
   break;
  case 'heart':
   if (turn%2) {
    for (let i=0;i<3+power;i++) {
     const a=i*Math.PI/2+Math.PI/4;
     beam(p,bounded(p.x+200*Math.cos(a),p.y+200*Math.sin(a)),16,1.26+i*.19);
    }
   } else {
    mark(p,63,1.06);
    mark(p,151,2.05,81);
    if (late) mark(p,68,2.98);
   }
   break;
  case 'hound':
   rush(70,.95,.41);
   mark(origin,42,1.43,0,1.2);
   break;
  case 'molten':
   mark(p,52,1.15,0,1.45);
   mark(ahead(97),39,1.76,0,1);
   break;
  case 'ignis':
   if (turn%3 === 0) {
    rush(95,.97,.48);
    beam(origin,cast.motion!.end,21,1.65,1.15);
   } else if (turn%3 === 1) {
    beam(origin,ahead(92),35,1.12);
    mark(p,130,1.91,74);
   } else {
    for (let i=0;i<3+power;i++) mark(bounded(p.x,p.y+80*(i-1)),50,1.08+i*.26,0,.68);
   }
   break;
 }
 return cast;
}

// Signed clearance from the damaged area. A positive value is safe.
export function bossClearance(z: BossZone, p: Vec) {
 if (!z.end) {
  const d = distance(p,z);
  return z.inner ? Math.max(z.inner-d,d-z.radius) : d-z.radius;
 }
 const dx=z.end.x-z.x, dy=z.end.y-z.y;
 const t=clamp(((p.x-z.x)*dx+(p.y-z.y)*dy)/(dx*dx+dy*dy || 1),0,1);
 return Math.hypot(p.x-z.x-dx*t,p.y-z.y-dy*t)-z.radius;
}

export function advanceBossCast(e: Enemy, p: Vec, dt: number, impact: (z: BossZone)=>void, hurt: (z: BossZone)=>void) {
 const cast=e.bossCast!;
 const before=cast.elapsed;
 cast.elapsed+=dt;
 const m=cast.motion;
 if (m && cast.elapsed>=m.start) {
  const t=clamp((cast.elapsed-m.start)/m.duration,0,1);
  e.x=cast.origin.x+(m.end.x-cast.origin.x)*t;
  e.y=cast.origin.y+(m.end.y-cast.origin.y)*t;
 }
 let done=true;
 for (const z of cast.zones) {
  const first=before<z.at && cast.elapsed>=z.at;
  if (first) impact(z);
  if (cast.elapsed<z.at+z.duration+.22) done=false;
  if (z.hit || cast.elapsed<z.at || (!first && before>=z.at+z.duration)) continue;
  const moving=m?.kind==='rush' && z===cast.zones[0];
  if ((moving ? distance(e,p)-z.radius : bossClearance(z,p))<=0) {
   z.hit=true;
   hurt(z);
  }
 }
 return done;
}
