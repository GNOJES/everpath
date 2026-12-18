import type Phaser from 'phaser';
import { paintRegion } from './regional-terrain';
import type { BiomeTheme } from './types';
import { crossroadLane } from './world-map';

// Build one native-size tile per visited biome. Only its position changes during arrival.
export function junctionTexture(scene: Phaser.Scene, theme: BiomeTheme) {
 const key = 'junction-' + theme;
 if (scene.textures.exists(key)) return key;
 const canvas = document.createElement('canvas');
 canvas.width = 432;
 canvas.height = 768;
 const c = canvas.getContext('2d')!;
 c.imageSmoothingEnabled = false;
 let seed = 924;
 const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
 if (theme === 'swamp' || theme === 'canyon') {
  paintRegion(c, theme === 'swamp', random, true);
 } else {
  const source = scene.textures.get('terrain').getSourceImage() as HTMLCanvasElement;
  // Use the same grass, trail, trees and stones as the scrolling Mini World field.
  const mini = scene.textures.exists('mini-motion-warrior');
  c.fillStyle = '#b4d455';
  c.fillRect(0,0,432,768);
  if (mini) {
   for (let y=0; y<768; y+=32) for (let x=0; x<432; x+=32) {
    c.drawImage(source,32,128,32,32,x,y,32,32);
   }
  }
  for (let y=0; y<768; y+=4) {
   const {offset,half} = crossroadLane(y);
   const r = 4 * Math.round(half/4 + random()*.65);
   for (const side of [-1,1]) {
    const x = 216 + side*4*Math.round(offset/4);
    // Keep the source strip inside the narrowest stretch of the original trail.
    const sample = Math.min(80,r);
    c.drawImage(source,216-sample,y,sample*2,4,x-r,y,r*2,4);
    if (!offset) break;
   }
  }
  if (mini) {
   const props = [[26,40,28,36],[11,202,36,36],[83,14,16,16],[38,75,28,34],[335,104,46,28]];
   function grove(x:number,y:number,i:number) {
    const [sx,sy,w,h] = props[i];
    c.drawImage(source,sx,sy,w,h,x-w/2,y-h/2,w,h);
   }
   for (const [x,y,i] of [[207,22,0],[227,47,1],[198,65,3],[227,94,0],[211,124,4],[215,152,1],[219,189,2]]) grove(x,y,i);
   for (const side of [-1,1]) {
    for (let y=30; y<768; y+=34+Math.floor(random()*23)) {
     const {offset,half} = crossroadLane(y);
     const space = 216-offset-half;
     grove(216+side*Math.round(216-space*.45),y,Math.floor(random()*4));
     if (space>74) grove(216+side*(196+Math.floor(random()*18)),y+25,Math.floor(random()*5));
    }
   }
  }
 }
 scene.textures.addCanvas(key,canvas);
 return key;
}

// Pixel-art trail signs and animated chevrons, drawn below the hero's feet.
export function drawSign(g:Phaser.GameObjects.Graphics, x:number, y:number, down:boolean,
 accent:number, progress:number, time:number) {
 const dir=down ? -1 : 1;
 const ink=0x28202c, light=0xffedac;
 const box=(color:number, dx:number, dy:number, w:number, h:number, alpha=1) =>
  g.fillStyle(color,alpha).fillRect(x+dx,y+dy,w,h);
 const reach=down ? 92 : 58;
 const line=down ? -36 : 38;
 for (let i=-reach; i<reach; i+=12) {
  box(ink,i,line,9,6,.55);
  box(light,i,line,9,3);
 }
 for (const side of [-1,1]) {
  const bx=side*reach;
  box(ink,bx-6,line-28,12,34);
  box(0x8a4931,bx-3,line-25,6,28);
  box(0xd28249,bx-3,line-24,3,24);
  box(ink,bx-8,line-32,16,12);
  box(accent,bx-5,line-30,10,7);
  box(light,bx-5,line-30,7,3);
 }
 // Two-tone wood, corner fasteners and a filling edge for the dwell timer.
 box(ink,-78,-20,156,42);
 box(ink,-74,-24,148,50);
 box(0x905436,-75,-17,150,35);
 box(0xc98547,-71,-21,142,39);
 box(0xf4bd68,-70,-21,140,3);
 box(0x493134,-71,-15,142,32);
 box(0x332832,-68,-12,136,28);
 for (const side of [-1,1]) {
  box(ink,side*62-5,-3,10,10);
  box(accent,side*62-3,-2,6,6);
 }
 box(accent,-67,18,134,4);
 if (progress>0) box(0xfff7d0,-67,16,Math.round(progress*134),7);
 for (let i=0;i<2;i++) {
  const y0=dir*(66+17*i+Math.round(3*Math.sin(time*4)));
  for (const outline of [true,false]) for (let j=-4;j<=4;j++) {
   const top=y0+dir*3*Math.abs(j);
   if (outline) box(ink,j*4-4,top-6,8,13);
   else {
    box(0xec932c,j*4-2,top-4,4,9);
    box(0xfff6bb,j*4-2,top-4,4,6);
   }
  }
 }
}
