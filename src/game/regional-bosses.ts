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
// Keep ordinary contact survivable at sword range. Only marked attacks use these rules.
export const finaleStrike = { multiplier:5.5, maxHpFraction:.48, separation:.95 };
const kragRoute = [{x:82,y:245},{x:350,y:470},{x:350,y:245},{x:82,y:470}];

// Between casts only. Entry, windup, committed motion and recovery own their positions.
export function finaleMovement(style:RegionalBoss,e:Enemy,p:Vec) {
 const turn=e.wardenAttack??0;
 const toward=(point:Vec,scale:number,stop=3)=>({
  dir:unit(e,point), scale:distance(e,point)>stop ? scale : 0,
 });
 switch(style) {
  case 'heart': return toward(e,0);
  case 'nyx': {
   const side=p.x<WORLD.width/2 ? 1 : -1;
   return toward({x:WORLD.width/2+side*134,y:clamp(p.y-215,168,405)},2.35,16);
  }
  case 'krag': return toward(kragRoute[turn%kragRoute.length],3.1);
  case 'malak': {
   const d=distance(e,p);
   if(d>=145) return toward(p,1.2,230);
   const away=unit(p,e);
   return toward({x:clamp(e.x+away.x*95,48,384),y:clamp(e.y+away.y*95,135,675)},1.35);
  }
  case 'ignis': return toward(p,e.hp<=e.maxHp/2 ? 2.65 : 2.15,76);
  default: return toward(p,1);
 }
}
export interface BossZone extends Vec {
 kind: 'regionalBoss';
 end?: Vec;
 inner: number;
 radius: number;
 at: number;
 duration: number;
 hit?: boolean;
 cueStart?: number;
 effect?: 'mirror' | 'root' | 'fault' | 'impact' | 'venom' | 'stone';
}
export interface BossCast {
 style: RegionalBoss;
 origin: Vec;
 elapsed: number;
 lastStrike?:number;
 zones: BossZone[];
 pressure?: boolean;
 repeatRush?: boolean;
 followUp?: { at:number; late:boolean; ring?:boolean; diagonal?:number; echo?:boolean };
 motion?: { kind: 'leap'|'rush'; start: number; duration: number; end: Vec };
}

function bounded(x: number, y: number) {
 return { x: clamp(x, WORLD.margin, WORLD.width-WORLD.margin), y: clamp(y, WORLD.minY, WORLD.height-WORLD.margin) };
}

// Every marked zone stays fixed. A later volley samples the player only when its own cue starts.
export function planBossCast(style: RegionalBoss, e: Enemy, player: Vec, pressure = false, returnRush = false): BossCast {
 const origin = { x:e.x, y:e.y }, p = { x:player.x, y:player.y };
 const aim = distance(origin,p) > 1 ? unit(origin,p) : { x:0, y:1 };
 const cast: BossCast = { style, origin, elapsed:0, zones:[] };
 if (pressure) cast.pressure = true;
 const turn = returnRush ? 0 : e.wardenAttack ?? 0;
 const late = e.hp <= e.maxHp / 2;
 const power = late ? 1 : 0;
 const across = (n: number) => bounded(p.x - aim.y*n, p.y + aim.x*n);
 const ahead = (n: number) => bounded(p.x + aim.x*n, p.y + aim.y*n);
 function mark(point: Vec, radius: number, at: number, inner=0, duration=0, end?: Vec, effect?:BossZone['effect']) {
  cast.zones.push({ kind:'regionalBoss', x:point.x, y:point.y, radius, inner, at, duration, end, effect });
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
   if (turn%3===2) {
    // Two flanking pools leave a corridor along the tongue axis.
    for(const d of [-112,112]) mark({x:p.x-aim.y*d,y:p.y+aim.x*d},59,1.1,0,1.65,undefined,'venom');
    mark(p,263,1.1,92,.24);
    cast.followUp={at:1.1,late};
   } else if (turn%3===1) {
    beam(origin,ahead(85),28,.96,.42);
    cast.followUp={at:.96,late};
   } else {
    const end = {x:clamp(p.x,34,398),y:clamp(p.y,94,734)};
    cast.motion = {kind:'leap',start:.7,duration:.55,end};
    mark(end,70,1.25,0,1.35,undefined,'venom');
    if (late) mark(end,195,2.12,116);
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
   else {
    // Landslide. One of the three vertical lanes stays open through the whole cast.
    const safe=clamp(Math.floor(p.x/144),0,2);
    for(let i=0;i<3;i++) if(i!==safe) {
     mark({x:72+144*i,y:0},71,1.1,0,1.12,{x:72+144*i,y:WORLD.height},'stone');
    }
    cast.followUp={at:1.12,late};
   }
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
   if(turn%3===2) {
    // Offset the grid towards the hero, alternating its bias on successive volleys.
    const shift = pressure ? clamp(p.x-216,-24,24) + (turn%6===2 ? -12 : 12) : 0;
    for(const base of [72,216,360]) {
     const x = base + shift;
     mark({x,y:8},pressure ? 46 : 36,1.06,0,.36,{x,y:760},'mirror');
    }
    for(const base of pressure ? [0,144,288,432] : [144,288]) {
     const x = base + shift;
     mark({x,y:8},pressure ? 53 : late?51:44,2.17,0,.46,{x,y:760},'mirror');
    }
    if (pressure) {
     cast.followUp = {at:1.06,late,diagonal:shift>0 ? .62 : -.62};
    }
    break;
   }
   // Reflect across the nearest wall. The first ray and return share a mirror.
   const edge = p.x<216 ? 18 : 414;
   const mirror = { x:edge, y: (p.y+origin.y)/2 };
   beam(origin,mirror,16,.95);
   beam(mirror,p,19,1.39);
   cast.followUp={at:1.39,late,ring:turn%2===1};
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
   if (turn%3===2) {
    mark(p,305,1.08,pressure ? 66 : 86,.34);
    mark(p,pressure ? 112 : 88,2.38,0,.28,undefined,'root');
    if(late || pressure) mark(p,305,3.45,pressure ? 74 : 105,.25);
    if(late && pressure) mark(p,106,4.52,0,.4,undefined,'root');
   } else if (turn%3===1) {
    for (let i=0;i<3+power;i++) {
     const a=i*Math.PI/2+Math.PI/4;
     beam(p,bounded(p.x+200*Math.cos(a),p.y+200*Math.sin(a)),16,1.26+i*.19);
    }
    cast.followUp={at:1.83,late,ring:true};
   } else {
    mark(p,pressure ? 90 : 63,1.06,0,pressure ? 3 : 0,undefined,pressure ? 'root' : undefined);
    mark(p,pressure ? 186 : 151,2.05,pressure ? 132 : 81);
    cast.followUp={at:2.05,late};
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
    beam(origin,cast.motion!.end,21,1.65,pressure ? 2.1 : 1.15);
    if (pressure && late && !returnRush && turn%6===0) cast.repeatRush = true;
    cast.followUp={at:1.45,late};
   } else if (turn%3 === 1) {
    beam(origin,ahead(92),35,1.12);
    cast.followUp={at:1.12,late,ring:true};
   } else {
    // The two flanks ignite first. Slip out of the middle as they cool.
    for(const d of [-143,143]) {
     const y=p.y+d;
     if (y>=-55 && y<=WORLD.height+55) mark({x:10,y},70,1.05,0,.4,{x:422,y},'fault');
    }
    cast.followUp={at:1.05,late};
   }
   break;
 }
 return cast;
}

function followUp(cast:BossCast,p:Vec,volley:NonNullable<BossCast['followUp']>) {
 const cueStart=cast.elapsed;
 const {late,ring}=volley;
 const strike=(from:Vec,end:Vec|undefined,radius:number,delay:number,duration:number,effect:BossZone['effect'])=>{
  cast.zones.push({kind:'regionalBoss',x:from.x,y:from.y,end,radius,inner:0,
   at:cueStart+delay,duration,cueStart,effect});
 };
 const pulse=(radius:number,inner:number,delay:number)=>{
  cast.zones.push({kind:'regionalBoss',x:p.x,y:p.y,radius,inner,at:cueStart+delay,duration:.28,cueStart});
 };
 if (cast.style==='malak') {
  strike(p,undefined,late?73:63,1.04,1.16,'venom');
 } else if (cast.style==='krag') {
  strike(p,undefined,late?63:54,1.08,.24,'stone');
 } else if (cast.style==='nyx') {
  if (volley.diagonal) {
   const slope=volley.diagonal;
   const across = (m:number,delay:number) => strike({x:0,y:p.y-m*p.x},
    {x:WORLD.width,y:p.y+m*(WORLD.width-p.x)},30,delay,1.5,'mirror');
   across(slope,1.11);
   if (late) across(-slope,1.52);
   return;
  }
  // Trace each diagonal through the new position between the two mirrors.
  const wall=cast.zones[0].end!.x;
  const slope=p.y<WORLD.height/2 ? .64 : -.64;
  const onRay=(x:number,m:number)=>({x,y:p.y+(x-p.x)*m});
  const opposite=WORLD.width-wall;
  const linger = cast.pressure ? 1.5 : .92;
  strike(onRay(wall,slope),onRay(opposite,slope),cast.pressure ? 29 : 20,.94,linger,'mirror');
  if (cast.pressure) {
   const reflected = onRay(opposite,slope);
   // Return through the opposite half of the field, even near a corner.
   const y=clamp(p.y+(p.y<WORLD.height/2 ? 110 : -110),WORLD.minY,WORLD.height-WORLD.margin);
   strike(reflected,{x:wall,y},26,1.48,1.5,'mirror');
  }
  if (late) strike(onRay(opposite,-slope),onRay(wall,-slope),18,1.14,cast.pressure ? 1.5 : .72,'mirror');
  if (ring) pulse(266,98,1.14);
 } else if (cast.style==='heart') {
  if (ring) {
   // Remain near the eye after the diagonal sweep, then leave before the last pulse.
   pulse(272,cast.pressure ? 74 : 88,.99);
   if (cast.pressure) {
    strike(p,undefined,100,2.12,.36,'root');
    if (late) pulse(272,74,3.26);
   } else if (late) strike(p,undefined,57,1.69,.15,'root');
   return;
  }
  // Thorns split at the new target, leaving the gaps between the arms open.
  for (const side of [-1,1]) {
   const end=bounded(p.x+side*178,p.y+(p.y<WORLD.height/2 ? 145 : -145));
   strike(p,end,cast.pressure ? 29 : 23,.94,cast.pressure ? 3 : .52,'root');
  }
  if (late) strike(p,undefined,62,1.14,.18,'root');
 } else if (cast.style==='ignis' && ring) {
  strike(p,undefined,60,.94,.18,'impact');
  pulse(242,92,1.84);
  if (cast.pressure) cast.followUp={at:cueStart+.94,late,echo:true};
 } else if (cast.style==='ignis' && volley.echo) {
  strike(p,undefined,late?68:56,1.16,.24,'impact');
 } else if (cast.style==='ignis' && cast.motion) {
  const landing=cast.motion.end;
  const dir=unit(cast.origin,landing);
  for (const side of [-1,1]) {
   for (let i=1;i<=3;i++) {
    const center={x:landing.x-side*dir.y*i*62,y:landing.y+side*dir.x*i*62};
    if (center.x<0 || center.x>WORLD.width || center.y<0 || center.y>WORLD.height) break;
    strike(center,undefined,36,.92+(i-1)*.21,.42,'fault');
   }
  }
  if (late) strike(p,undefined,64,1.14,.25,'impact');
 } else if (cast.style==='ignis') {
  strike({x:10,y:p.y},{x:422,y:p.y},late?65:54,1.14,.45,'fault');
 }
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
 if (cast.followUp && cast.elapsed>=cast.followUp.at) {
  const volley=cast.followUp;
  delete cast.followUp;
  followUp(cast,p,volley);
 }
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
