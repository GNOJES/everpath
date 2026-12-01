// Licensed source sheets and the frame adaptations are credited in README.md.
import type Phaser from 'phaser';
import { cell, sole } from './atlas';
import grizzly from './grizzly-source.png';
import minotaur from './minotaur-source.png';

export const chargerSources = { grizzly, minotaur };
export type Charger = keyof typeof chargerSources;

export function buildChargerAtlas(scene: Phaser.Scene, id: Charger) {
 const bear = id === 'grizzly';
 const size = bear ? 64 : 128;
 const scale = bear ? .56 : .43;
 const source = scene.textures.get(id + '-source').getSourceImage() as HTMLImageElement;
 const tile = document.createElement('canvas');
 tile.width = tile.height = size;
 const ink = tile.getContext('2d', { willReadFrequently: true })!;
 const atlas = scene.textures.createCanvas(id, cell * 7, cell * 3)!;
 const ctx = atlas.context;
 ctx.imageSmoothingEnabled = false;
 for (const [direction, walkRow] of (bear ? [1, 3, 0] : [4, 6, 2]).entries()) {
  for (let pose = 0; pose < 7; pose++) {
   const row = bear && pose === 4 ? walkRow + 4 : walkRow;
   const column = bear ? [0, 1, 2, 3, 2, 1, 3][pose] : [4, 6, 8, 10, 12, 5, 9][pose];
   ink.clearRect(0, 0, size, size);
   ink.drawImage(source, column * size, row * size, size, size, 0, 0, size, size);
   const frame = ink.getImageData(0, 0, size, size);
   let bottom = 0;
   for (let i = 0; i < frame.data.length; i += 4) {
    // The minotaur has a baked translucent floor shadow. The field draws its own.
    if (frame.data[i+3] < 220) { frame.data[i+3] = 0; continue; }
    bottom = Math.floor(i / 4 / size) + 1;
    if (!bear) for (let channel = 0; channel < 3; channel++) {
     frame.data[i+channel] = Math.round(255 * (frame.data[i+channel] / 255) ** .78);
    }
   }
   ink.putImageData(frame, 0, 0);
   const width = Math.round(size * scale), height = Math.round(bottom * scale);
   const x = pose * cell, y = direction * cell;
   ctx.drawImage(tile, 0, 0, size, bottom, x + Math.round((cell - width) / 2), y + sole - height, width, height);
   atlas.add(direction * 7 + pose, 0, x, y, cell, cell);
  }
 }
 atlas.refresh();
}
