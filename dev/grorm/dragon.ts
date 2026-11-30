// Mini World Sprites, RedDragon.png. The sheet has 32px directional cells.
import type Phaser from 'phaser';
import { cell, sole } from './atlas';

export const dragonKey = 'grorm-red-dragon';

export function buildDragonAtlas(scene: Phaser.Scene, sheet: HTMLImageElement) {
 const atlas = scene.textures.createCanvas(dragonKey, cell * 7, cell * 3)!;
 const ctx = atlas.context;
 ctx.imageSmoothingEnabled = false;
 // Source row: left, front, back. Mirror left once for the renderer's right-facing pose.
 const rows = [2, 0, 1];
 const walkFeet = [[24,23,22,23], [28,27,26,27], [26,26,25,25]];
 const attackFeet = [[24,24], [24,22], [28,29]];
 for (let direction = 0; direction < rows.length; direction++) {
  for (let pose = 0; pose < 7; pose++) {
   const attack = pose >= 4;
   const column = attack ? (pose === 5 ? 1 : 0) : pose;
   const row = rows[direction] + (attack ? 4 : 0);
   const foot = (attack ? attackFeet : walkFeet)[direction][column];
   const side = direction === 0;
   const x = pose * cell, y = direction * cell;
   // Brace low on the tell, then extend into the existing dash direction.
   const height = pose === 4 ? 32 : pose === 5 ? 42 : 37;
   const width = side ? (pose === 5 ? 37 : 33) : 40;
   ctx.save();
   ctx.translate(x + cell/2, y + sole);
   if (side) ctx.scale(-1, 1);
   ctx.drawImage(sheet, column*32, row*32, 32, foot,
    -Math.round(width/2), -Math.round(foot*height/32), width, Math.round(foot*height/32));
   ctx.restore();
   atlas.add(direction*7 + pose, 0, x, y, cell, cell);
  }
 }
 atlas.refresh();
}
