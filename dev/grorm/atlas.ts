// Wartotaur by Redshrike and Evert. Source, license and adaptations in README.md.
import type Phaser from 'phaser';
export const key = 'grorm-study';
export const cell = 56;
export const sole = 40;

export function buildGrormAtlas(scene: Phaser.Scene, source: HTMLImageElement) {
 const atlas = scene.textures.createCanvas(key, 7 * cell, 3 * cell)!;
 const ctx = atlas.context;
 const input = document.createElement('canvas');
 input.width = source.width;
 input.height = source.height;
 const ink = input.getContext('2d')!;
 ink.drawImage(source, 0, 0);
 const pixels = ink.getImageData(0, 0, input.width, input.height);
 // Lift the shadows and give the axe a cool edge against the warm earth path.
 const colors: Record<number, number> = {
  0x000000:0x302333, 0x1c0c04:0x482d32, 0x3a200e:0x76402e, 0x452510:0x845136,
  0x663a1a:0xb56538, 0x975f43:0xe59b58, 0xd68f5c:0xffcc85, 0xd0a367:0xffdf9b,
  0x1a1a1a:0x293740, 0x2d3a3a:0x496575, 0x777777:0x86b3be, 0xc2c2c2:0xd6eee9,
 };
 const bytes = pixels.data;
 for (let i = 0; i < bytes.length; i += 4) {
  const color = colors[(bytes[i] << 16) | (bytes[i+1] << 8) | bytes[i+2]];
  if (color === undefined) continue;
  bytes[i] = color >> 16; bytes[i+1] = color >> 8 & 255; bytes[i+2] = color & 255;
 }
 ink.putImageData(pixels, 0, 0);
 // Sample the high-resolution source before snapping back to a hard pixel palette.
 ctx.imageSmoothingEnabled = true;
 ctx.imageSmoothingQuality = 'high';
 for (let row = 0; row < 3; row++) {
  for (let col = 0; col < 7; col++) {
   const side = row === 0, windup = col === 4, strike = col >= 4;
   const sourceRow = row + (strike ? 3 : 0);
   const sourceCol = strike ? [0, 2, 3][col - 4] : col;
   const width = side && strike ? 160 : 128;
   const sx = side ? .31 : .42;
   const sy = windup ? .25 : strike ? (col === 5 ? .30 : .33) : .35;
   const footX = side ? (strike ? 48 : 55) : 64;
   const footY = side || strike ? 125 : col % 2 ? 128 : 124;
   const x = col * cell, y = row * cell;
   ctx.save();
   ctx.beginPath(); ctx.rect(x,y,cell,cell); ctx.clip();
   ctx.translate(x + cell/2, y + sole);
   ctx.transform(sx, 0, side && col >= 5 ? -.055 : 0, sy, 0, 0);
   ctx.drawImage(input, sourceCol*width, sourceRow*128, width, 128, -footX, -footY, width, 128);
   ctx.restore();
   atlas.add(row*7 + col, 0, x,y,cell,cell);
  }
 }
 const sampled = ctx.getImageData(0, 0, atlas.width, atlas.height);
 const out = sampled.data;
 const palette = [0x302333, 0x503038, 0x784135, 0xa15c3b, 0xcb8149, 0xf0b675,
  0xf8dca4, 0x334554, 0x68909d, 0xb9dadd].map(c => [c >> 16, c >> 8 & 255, c & 255]);
 for (let i = 0; i < out.length; i += 4) {
  if (out[i+3] < 128) { out[i+3] = 0; continue; }
  let nearest = palette[0], distance = Infinity;
  for (const color of palette) {
   const d = (out[i]-color[0])**2 + (out[i+1]-color[1])**2 + (out[i+2]-color[2])**2;
   if (d < distance) { distance = d; nearest = color; }
  }
  out.set([...nearest, 255], i);
 }
 ctx.putImageData(sampled, 0, 0);
 atlas.refresh();
}
