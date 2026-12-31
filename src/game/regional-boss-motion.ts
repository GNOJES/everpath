import { clamp } from './math';
import type { BossCast, RegionalBoss } from './regional-bosses';
import type { Enemy } from './types';

// dev/regional-bosses/build.mjs pads the 32px tiles by 6px on every side.
export const bossFrameSize=44;
export const bossFootOrigin=38/bossFrameSize;
const strideLength:Record<RegionalBoss,number>={
 spider:26,gator:36,malak:45,scorpion:29,golem:42,krag:65,
 guardian:38,specter:52,nyx:56,blossom:32,treant:43,heart:55,
 hound:36,molten:40,ignis:58,
};
const facesLeft=new Set<RegionalBoss>(['spider','gator','malak','scorpion','krag','specter','hound']);

function attackPose(cast:BossCast) {
 const t=cast.elapsed, motion=cast.motion;
 let at=motion?.start ?? cast.zones[0].at;
 if(motion && t>=at) {
  const progress=(t-at)/motion.duration;
  if(progress<1) {
   const arc=Math.sin(Math.PI*progress);
   const height=motion.kind==='leap'?65:cast.style==='krag'?28:0;
   if(!height && progress>.14) {
    // A running charge follows the attack pose with one fast stride.
    return {frame:4+Math.floor((progress-.14)/.86*12),lift:0};
   }
   return {frame:progress<.7?20:21,lift:arc*height};
  }
  at+=motion.duration;
 }
 // Markers in a single volley share a gesture. Give spaced follow-ups another windup.
 let start=0;
 for(const z of cast.zones) {
  if(z.at-at<.52 || t<at+.31) continue;
  start=at+.31;
  at=z.at;
 }
 if(t<at) {
  const charge=clamp((t-start)/(at-start),0,1);
  return {frame:16+Math.min(3,Math.floor(charge*5)),lift:0};
 }
 const age=t-at;
 const landing=motion && at===motion.start+motion.duration;
 const frame=landing ? (age<.19?23:0) : age<.09?20:age<.18?21:age<.27?22:age<.46?23:0;
 return {frame,lift:0};
}

interface Step {
 x:number; y:number; time:number; cycle:number; walking:boolean; left:boolean;
}

// Only presentation state. Reported enemy positions already include slows, entries and stops.
export class RegionalBossMotion {
 private readonly steps=new WeakMap<Enemy,Step>();
 sample(e:Enemy,style:RegionalBoss,playerX:number,clock:number,reduced:boolean) {
  let step=this.steps.get(e);
  if(!step) {
   step={x:e.x,y:e.y,time:clock,cycle:e.seed/(Math.PI*2),walking:false,left:playerX<e.x};
   this.steps.set(e,step);
  }
  if(clock>step.time) {
   const dx=e.x-step.x, travel=Math.hypot(dx,e.y-step.y);
   const dt=clock-step.time;
   step.walking=!e.bossCast && e.phase!=='recover' && travel>.01;
   if(step.walking) {
    step.cycle=(step.cycle+Math.min(travel/strideLength[style],dt*2.4))%1;
    if(Math.abs(dx)>travel*.2) step.left=dx<0;
   } else if(!e.bossCast && Math.abs(playerX-e.x)>12) step.left=playerX<e.x;
   step.time=clock;
   step.x=e.x;
   step.y=e.y;
  }
  if(e.bossCast && Math.abs(e.aim.x)>.05) step.left=e.aim.x<0;
  const flip=facesLeft.has(style) && !step.left;
  if(reduced || e.hp<=0) return {frame:0,lift:0,flip};
  const phase=clock*3.2+e.seed;
  const hover=style==='heart'||style==='specter' ? 6+Math.sin(phase)*1.6 : 0;
  if(e.bossCast) {
   const pose=attackPose(e.bossCast);
   return {frame:pose.frame,lift:hover+pose.lift,flip};
  }
  const idle=Math.floor(phase*1.15)%4;
  const frame=step.walking?4+Math.floor(step.cycle*12):idle;
  return {frame,lift:hover,flip};
 }
}
