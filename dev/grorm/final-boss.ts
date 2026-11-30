import type Phaser from 'phaser';
import { cell, sole } from './atlas';
import { refineTile } from './herd';
import necromancer from './Necromancer.png';
import purpleDemon from './PurpleDemon.png';

export const finalSources = { necromancer, purpleDemon };
export type FinalLook = keyof typeof finalSources;

export function buildFinalAtlas(scene: Phaser.Scene, key: FinalLook) {
 const source = scene.textures.get(key+'-source').getSourceImage() as HTMLImageElement;
 const canvas = document.createElement('canvas');
 canvas.width = source.width; canvas.height = source.height;
 const ink = canvas.getContext('2d', { willReadFrequently: true })!;
 ink.drawImage(source, 0, 0);
 const atlas = scene.textures.createCanvas(key, 7*cell, 3*cell)!;
 const ctx = atlas.context;
 ctx.imageSmoothingEnabled = false;
 const mask = refineTile(ink.getImageData(0, 0, 16, 16));
 const rows = [2, 0, 1];
 for (let facing = 0; facing < 3; facing++) {
  for (let pose = 0; pose < 7; pose++) {
   const casting = pose >= 4;
   const row = rows[facing] + (casting ? 4 : 0);
   const col = casting ? [1,3,4][pose-4] : pose;
   const tile = ink.getImageData(col*16, row*16, 16, 16);
   let foot = 16;
   while (foot && !tile.data.subarray((foot-1)*64,foot*64).some((v,i)=>i%4===3 && v>0)) foot--;
   const x = pose*cell, y = facing*cell;
   const height = Math.round(foot * 2.55);
   ctx.drawImage(refineTile(tile),0,0,32,foot*2,x+7,y+sole-height,42,height);
   if (key === 'necromancer' && casting) {
    // Echo the horned mask from the front pose while the spell is being cast.
    const rise = [0,3,1][pose-4];
    ctx.drawImage(mask,2,2,28,16,x,y+12-rise,13,8);
    ctx.drawImage(mask,2,2,28,16,x+cell-13,y+12-rise,13,8);
   }
   atlas.add(facing*7+pose,0,x,y,cell,cell);
  }
 }
 atlas.refresh();
}
