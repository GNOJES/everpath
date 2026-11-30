// Original 16px Mini World sheets. Keep the pack palette when refining diagonal edges.
import type Phaser from 'phaser';
import { cell, sole } from './atlas';
import boar from './Boar.png';
import mammoth from './Mammoth.png';
import ram from './HornedSheep.png';

export const herd = {
 mammoth: { url: mammoth, rows: [0,2,3], zoom: 1.08, hasAttack: true },
 boar: { url: boar, rows: [2,0,1], zoom: 1.23, hasAttack: true },
 ram: { url: ram, rows: [2,0,1], zoom: 1.22, hasAttack: false },
};
export type Beast = keyof typeof herd;

// Scale2x selects existing neighbouring colours at corners. Sample inside each cell
// so the edge of one animal can never borrow ink from an adjacent animation frame.
export function refineTile(input: ImageData) {
 const n = input.width;
 const pixels = new Uint32Array(input.data.buffer);
 const canvas = document.createElement('canvas');
 canvas.width = canvas.height = n * 2;
 const ctx = canvas.getContext('2d')!;
 const result = ctx.createImageData(canvas.width, canvas.height);
 const out = new Uint32Array(result.data.buffer);
 for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
  const i = y*n+x, center = pixels[i];
  const up = y ? pixels[i-n] : 0, down = y+1 < n ? pixels[i+n] : 0;
  const left = x ? pixels[i-1] : 0, right = x+1 < n ? pixels[i+1] : 0;
  const edge = up !== down && left !== right;
  const j = y*2*canvas.width + x*2;
  out[j] = edge && left === up ? left : center;
  out[j+1] = edge && right === up ? right : center;
  out[j+canvas.width] = edge && left === down ? left : center;
  out[j+canvas.width+1] = edge && right === down ? right : center;
 }
 ctx.putImageData(result, 0, 0);
 return canvas;
}

export function buildBeastAtlas(scene: Phaser.Scene, id: Beast) {
 const spec = herd[id];
 const source = scene.textures.get(id+'-source').getSourceImage() as HTMLImageElement;
 const canvas = document.createElement('canvas');
 canvas.width = source.width; canvas.height = source.height;
 const ink = canvas.getContext('2d', {willReadFrequently:true})!;
 ink.drawImage(source,0,0);
 const atlas = scene.textures.createCanvas(id, cell*7, cell*3)!;
 const ctx = atlas.context;
 ctx.imageSmoothingEnabled = false;
 for (let direction = 0; direction < 3; direction++) {
  for (let pose = 0; pose < 7; pose++) {
   const attacking = pose >= 4;
   const row = spec.rows[direction] + (attacking && spec.hasAttack ? 4 : 0);
   const column = attacking ? [0,2,1][pose-4] : pose;
   const tile = ink.getImageData(column*16, row*16, 16, 16);
   const frame = refineTile(tile);
   let bottom = 16;
   while (bottom && !tile.data.subarray((bottom-1)*64, bottom*64).some((v,i) => i%4 === 3 && v > 0)) bottom--;
   const width = Math.round(32 * spec.zoom * (pose === 5 && direction === 0 ? 1.1 : 1));
   const height = Math.round(bottom * 2 * spec.zoom * (pose === 4 ? .82 : pose === 6 ? .93 : 1));
   const x = pose*cell, y = direction*cell;
   ctx.drawImage(frame, 0,0,32,bottom*2, x+Math.round((cell-width)/2),y+sole-height,width,height);
   atlas.add(direction*7 + pose,0,x,y,cell,cell);
  }
 }
 atlas.refresh();
}
