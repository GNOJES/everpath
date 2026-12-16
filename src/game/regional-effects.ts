import type Phaser from 'phaser';
import type { Vec } from './types';
import { MOON_FAN, ROOT_RING, type RegionalMove } from './regional-enemies';

type Graphics = Phaser.GameObjects.Graphics;

export function renderFinalRegionTell(g: Graphics, e: Vec, move: RegionalMove, radius: number) {
 const { x, y } = move.target;
 const t = Math.min(1, move.elapsed / move.windup);
 const angle = Math.atan2(y-e.y, x-e.x);
 if (move.kind === 'volley') {
  for (const a of MOON_FAN) {
   const dx = Math.cos(angle+a), dy = Math.sin(angle+a);
   const ray = Math.min(535, Math.hypot(x-e.x,y-e.y)+98);
   g.lineStyle(4,0x232047,.68).lineBetween(e.x,e.y,e.x+ray*dx,e.y+ray*dy);
   g.lineStyle(2,0x88edff,.75).lineBetween(e.x,e.y,e.x+ray*dx,e.y+ray*dy);
   const px = e.x+ray*dx*t, py = e.y+ray*dy*t;
   g.fillStyle(0xffffff,.95).fillTriangle(px+8*dx,py+8*dy,px-4*dy,py+4*dx,px+4*dy,py-4*dx);
  }
 } else if (move.kind === 'roots') {
  const { inner,outer } = ROOT_RING;
  const mid = (inner+outer)/2;
  g.lineStyle(outer-inner,0x631031,.43).strokeCircle(x,y,mid);
  for (const r of [inner,outer]) {
   g.lineStyle(4,0x361e43,.8).strokeCircle(x,y,r);
   g.lineStyle(2,0xff9da7,.95).strokeCircle(x,y,r);
  }
  for (let i=0;i<20;i++) {
   const a=i*Math.PI/10, dx=Math.cos(a), dy=Math.sin(a);
   const reach=outer-7-(outer-inner-10)*t;
   const px=x+dx*outer, py=y+dy*outer;
   g.fillStyle(0xa5365b,.95).fillTriangle(px-8*dy,py+8*dx,px+8*dy,py-8*dx,x+reach*dx,y+reach*dy);
   g.lineStyle(2,0xffce94,.88).lineBetween(px,py,x+reach*dx,y+reach*dy);
  }
 } else if (move.kind === 'rush') {
  const dx=Math.cos(angle), dy=Math.sin(angle);
  g.lineStyle(radius*2,0x7e1926,.55).lineBetween(e.x,e.y,x,y);
  for (const side of [-radius,radius]) {
   g.lineStyle(2,0xffc659,.95).lineBetween(e.x-dy*side,e.y+dx*side,x-dy*side,y+dx*side);
  }
  for (let i=0;i<4;i++) {
   const ratio=(i+t)/4;
   const px=e.x+(x-e.x)*ratio, py=e.y+(y-e.y)*ratio;
   for (const s of [-1,1]) g.lineStyle(3,0xffebae,.98).lineBetween(px,py,px-9*dx+s*9*dy,py-9*dy-s*9*dx);
  }
 }
}

export function renderFinalRegionMotes(g: Graphics, theme: 'ruins'|'citadel'|'caldera', time: number, scroll: number) {
 const lava=theme==='caldera';
 for (let i=0;i<28;i++) {
  const t=time+i*13;
  const x=(i%2 ? 368 : 64)+Math.sin(t*.8)*48;
  const y=((i*197+scroll*.6-time*(lava?78:16))%800+800)%800-16;
  const alpha=.54+.4*Math.sin(t*2);
  if (theme==='ruins') {
   g.fillStyle(0xd3fcff,alpha).fillRect(x-2,y,6,2).fillRect(x,y-3,2,8);
  } else {
   g.fillStyle(lava?0xff921d:0x34dca2,.19).fillCircle(x,y,5);
   g.fillStyle(lava?0xffec7e:0xadffb9,alpha).fillRect(x,y,2,lava?6:2);
  }
 }
}
