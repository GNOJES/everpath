import type Phaser from 'phaser';
import { clamp } from './math';
import { bossCueSeconds, bossTiles, type BossCast, type BossZone, type RegionalBoss } from './regional-bosses';
import type { Enemy } from './types';

type Graphics = Phaser.GameObjects.Graphics;
const files = import.meta.glob('./assets/regional-bosses/*.png', { eager:true, import:'default', query:'?url' });
export function loadBossTiles(scene: Phaser.Scene) {
 for (const [style,name] of Object.entries(bossTiles)) {
  const url = files['./assets/regional-bosses/' + name + '.png'];
  if (typeof url !== 'string') throw Error('Missing boss tile ' + name);
  scene.load.spritesheet('region-' + style,url,{ frameWidth:32, frameHeight:32 });
 }
}

const colors: Record<RegionalBoss,number> = {
 spider:0xc89bff, gator:0x93ffd9, malak:0xcaff61,
 scorpion:0xffb344, golem:0xffdd8c, krag:0xffcb53,
 guardian:0x91eaff, specter:0xcb9bff, nyx:0x89deff,
 blossom:0xff7993, treant:0x92ffa9, heart:0xff669f,
 hound:0xff7039, molten:0xffae52, ignis:0xff6e32,
};
const ink=0x341936, ivory=0xfff6ce;
function gem(g:Graphics,x:number,y:number,r:number,color:number) {
 g.fillStyle(ink,.95).fillRect(x-r-1,y-r-1,r*2+2,r*2+2);
 g.fillStyle(color).fillRect(x-r,y-r,r*2,r*2);
 g.fillStyle(ivory).fillRect(x-r,y-r,r,r);
}

// Keep future pulses quiet until their individual windup. Fill only the part that can hurt.
function drawZone(g:Graphics,cast:BossCast,z:BossZone) {
 const t=cast.elapsed-z.at;
 if (t < -bossCueSeconds || t > z.duration+.21) return;
 const charge=clamp(1+t/bossCueSeconds,0,1), live=t>=0;
 const color=colors[cast.style], light=live ? ivory : color;
 const alpha=t>z.duration ? Math.max(0,1-(t-z.duration)/.21) : 1;
 const {x,y,radius:r,inner,end}=z;
 if (end) {
  const a=Math.atan2(end.y-y,end.x-x), dx=Math.cos(a),dy=Math.sin(a);
  const rush=z===cast.zones[0] && cast.motion?.kind==='rush';
  const first=rush && live ? clamp(t/z.duration,0,1) : 0;
  const sx=x+(end.x-x)*first, sy=y+(end.y-y)*first;
  const strip=(width:number,c:number,opacity:number)=>{
   g.lineStyle(width*2,c,opacity*alpha).lineBetween(sx,sy,end.x,end.y);
   g.fillStyle(c,opacity*alpha).fillCircle(sx,sy,width).fillCircle(end.x,end.y,width);
  };
  strip(r+2,ink,.42);
  strip(r,color,live ? .48 : .12+.13*charge);
  for (const side of [-r,r]) g.lineStyle(2,light,.95*alpha)
   .lineBetween(sx-dy*side,sy+dx*side,end.x-dy*side,end.y+dx*side);
  if (live && cast.style==='ignis' && z.duration>1) {
   for (let j=0;j<18;j++) {
    const k=j/18, h=10+8*Math.sin(t*12+j*2);
    const fx=x+k*(end.x-x), fy=y+k*(end.y-y);
    g.fillStyle(0xff7d13,.9*alpha).fillTriangle(fx-7,fy,fx+7,fy,fx-2,fy-h-5);
    g.fillStyle(0xffe376,.9*alpha).fillRect(fx-3,fy-h,6,h);
   }
  }
  if (live) g.lineStyle(5,ivory,.93*alpha).lineBetween(sx,sy,end.x,end.y);
  else for (let i=0;i<4;i++) {
   const k=(i+charge)/4, px=x+k*(end.x-x),py=y+k*(end.y-y);
   for (const side of [-5,5]) g.lineStyle(2,ivory,.92).lineBetween(px,py,px-8*dx-side*dy,py-8*dy+side*dx);
  }
  if (cast.style==='nyx') gem(g,end.x,end.y,7,color);
  return;
 }
 const thickness=r-inner, mid=r-thickness/2;
 if (inner) g.lineStyle(thickness,ink,.53*alpha).strokeCircle(x,y,mid);
 else g.fillStyle(ink,.38*alpha).fillCircle(x,y,r);
 const fill=alpha*(live ? .55 : .1+.17*charge);
 if (inner) g.lineStyle(thickness,color,fill).strokeCircle(x,y,mid);
 else g.fillStyle(color,fill).fillCircle(x,y,r);
 for (const edge of inner ? [r,inner] : [r]) {
  g.lineStyle(4,ink,.8*alpha).strokeCircle(x,y,edge);
  g.lineStyle(2,light,alpha).strokeCircle(x,y,edge);
 }
 if (!live) g.lineStyle(2,ivory,.9).strokeCircle(x,y,inner+thickness*charge);
 const web=cast.style==='spider';
 for (let i=0;i<8;i++) {
  const a=i*Math.PI/4, dx=Math.cos(a),dy=Math.sin(a);
  const tip=r-(live ? 14 : 7), px=x+dx*r,py=y+dy*r;
  if (web) g.lineStyle(1,color,.75*alpha).lineBetween(x,y,px,py);
  g.fillStyle(light,.94*alpha).fillTriangle(px-4*dy,py+4*dx,px+4*dy,py-4*dx,x+tip*dx,y+tip*dy);
  if (live) {
   const dot=mid+Math.sin(3*i+t*7)*thickness*.27;
   g.fillStyle(ivory,.88*alpha).fillRect(x+dot*dx-2,y+dot*dy-2,4,4);
  }
 }
}

export function bossPose(e:Enemy,style:RegionalBoss,clock:number,reduced:boolean) {
 const cast=e.bossCast, motion=cast?.motion;
 const phase=clock*8+e.seed, floats=style==='heart'||style==='specter'||style==='nyx';
 let lift=floats ? 7+Math.sin(phase*.46)*3 : Math.abs(Math.sin(phase))*3;
 let squash=e.phase==='recover' ? .11 : 0;
 if (cast) {
  const at=motion?.start ?? cast.zones[0].at;
  squash=cast.elapsed<at ? .15*cast.elapsed/at : -.08*Math.max(0,1-(cast.elapsed-at)*4);
  if (motion) {
   const arc=Math.sin(Math.PI*clamp((cast.elapsed-motion.start)/motion.duration,0,1));
   lift+=arc*(motion.kind==='leap' ? 65 : style==='krag' ? 28 : 5);
  }
 }
 return { lift:reduced ? 0 : lift, squash:reduced ? 0 : squash };
}

export function drawBossArt(g:Graphics,e:Enemy,style:RegionalBoss,clock:number,lift:number) {
 const cast=e.bossCast;
 if (cast) for (const zone of cast.zones) drawZone(g,cast,zone);
 const x=e.x,y=e.y-lift-32, c=colors[style];
 if (e.kind!=='warden') return;
 const pulse=Math.sin(clock*5);
 if (style==='heart') {
  for (const side of [-1,1]) for (let i=0;i<3;i++) {
   const a=x+side*(22+i*7), b=y+32-i*16;
   g.lineStyle(9,0x241534,1).lineBetween(a,b,a+side*14,b-23);
   g.lineStyle(4,0xa44f89,1).lineBetween(a,b,a+side*14,b-23);
   gem(g,a+side*14,b-23,3,c);
  }
  g.fillStyle(c,.33).fillCircle(x,y,41+pulse*6);
 } else if (style==='nyx') {
  g.lineStyle(3,c,.8).strokeCircle(x,y-7,44);
  for (const side of [-1,1]) gem(g,x+side*48,y+side*pulse*13,7,c);
 } else if (style==='ignis') {
  for (const side of [-1,1]) for (let i=0;i<8;i++) {
   const t=(clock*.7+i/8)%1;
   const px=x+side*(32+Math.sin(i*12+t*4)*9+10*t);
   const py=y+32-86*t;
   const size=2+Math.round(5*(1-t));
   g.fillStyle(c,1-t).fillRect(px-size,py-size,size*2,size*2);
   g.fillStyle(0xffcd49,1-t).fillRect(px-size/2,py,size,size);
  }
 } else if (style==='malak') {
  for (let i=0;i<8;i++) {
   const t=(i/8+clock*.48)%1;
   g.fillStyle(c,.74*(1-t)).fillCircle(x+(i%2 ? -1 : 1)*(35+i*2),y+31-70*t,3+i%4);
  }
 } else if (style==='krag') {
  for (const side of [-1,1]) for (let i=0;i<3;i++) gem(g,x+side*(41+i*6),y+26-13*i+pulse*4,5-i,c);
 }
}
