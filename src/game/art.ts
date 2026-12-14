import type Phaser from 'phaser';
import { createStorybookArt } from './storybook-art';

export type PreviewPack = 'puny' | 'mini' | 'ninja';

export function isPreviewPack(value: string | null): value is PreviewPack {
 return value === 'puny' || value === 'mini' || value === 'ninja';
}

const packAssetUrls = import.meta.glob<string>('./assets/preview-packs/*/*.png', {
 eager: true, import: 'default', query: '?no-inline',
});
const packTextures = { terrain: 'terrain', warrior: 'field-warrior', archer: 'field-archer', mage: 'field-mage', slime: 'slime' };

export function preloadPack(scene: Phaser.Scene, pack: PreviewPack) {
 for (const asset of Object.keys(packTextures)) {
  scene.load.image('pack-' + asset, packAssetUrls[`./assets/preview-packs/${pack}/${asset}.png`]);
 }
 if (pack !== 'mini') return;
 for (const hero of ['warrior', 'archer', 'mage']) {
  scene.load.spritesheet('mini-motion-' + hero, packAssetUrls[`./assets/preview-packs/mini/${hero}-motion.png`],
   { frameWidth: 40, frameHeight: 40 });
 }
}

const artUrls: Record<string, string> = {};
type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
function canvas(w: number, h: number, draw: Draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d')!; ctx.imageSmoothingEnabled = false; draw(ctx, w, h); return c; }
const rect = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };
function random(seed: number) { let n = seed; return () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; }; }
function pixelSprite(map: string[], colors: Record<string, string>) { return canvas(Math.max(...map.map(r => r.length)), map.length, ctx => { map.forEach((row, y) => [...row].forEach((key, x) => { if (colors[key]) rect(ctx, colors[key], x, y, 1, 1); })); }); }
// A limited ink-and-pigment palette keeps silhouettes readable on the bright field.
const palette = { o: '#202943', d: '#344c72', a: '#4e8ac4', b: '#a4daef', l: '#f9f5db', s: '#efb586', h: '#81513c', r: '#bc3540', R: '#fc6650', g: '#286d69', G: '#82c8a3', p: '#5549ab', P: '#aca0ff', c: '#44d6f4', y: '#ffd367', w: '#fff7ee' };
export function createArt(scene: Phaser.Scene, storybook = false, pack?: PreviewPack) {
 const add = (key: string, source: HTMLCanvasElement) => {
  if (scene.textures.exists(key)) return;
  scene.textures.addCanvas(key, source);
  artUrls[key] = source.toDataURL();
 };
 if (pack) {
  for (const [asset, key] of Object.entries(packTextures)) {
   const from = 'pack-' + asset;
   if (!scene.textures.exists(from)) continue;
   const source = scene.textures.get(from).getSourceImage() as HTMLImageElement;
   add(key, canvas(source.width, source.height, ctx => ctx.drawImage(source, 0, 0)));
  }
 }
 if (storybook) createStorybookArt(add, pixelSprite, canvas, rect, random);
 const heroColors = { o: '#342640', d: '#814c43', s: '#eb9867', S: '#ffcc91' };
 add('field-warrior', pixelSprite([
  '          oo', '       oooHo', '     ooHHHHho', '    oHHHhHHhho',
  '   oohHHHHHho          o', '   oRrrRRRRro         oLo', '  orRohSkSSko        oLlo', ' orrooSSSSsdo       oLlo',
  '  oo  odSSso       oLlo', '       oooo       oLlo', '     ooooooo     oLlo', '   oorrrrrroo   oLlo',
  '  oYBLLBLLBYo oyoLo', '  oBBBbBBbBBoobooYo', '  oobBLLBbboooSSyo', '   obBBBBbo  ooyo',
  '    oyYYyo    oyo', '    obo obo', '    obo obo', '    obo obo',
  '    obbo obbo', '    oooo oooo',
 ], { ...heroColors, o: '#2c2838', k: '#25212e', r: '#a44845', R: '#e77554', h: '#73453e', H: '#ba7749', y: '#ad713a', Y: '#f4c76e', b: '#4b607a', B: '#819ab4', L: '#f1f6f5', l: '#a9cad9' }));
 add('field-archer', pixelSprite([
  '      ooooo', '    oogGGGoo', '   ogGGGGGGgo', '   ogGGGGGGGgo',
  '  ogGGgooooGgo', '  ogGorRRRdogo', '  ogorRRRRRrog  oo', '  ogorSSSSSdo   soo',
  '  ogodSoSSodo   s oYo', '   oodSSSSdo    s  oyo', '    oodSSdo     s   oYo', '   oggooogoo    s   oYo',
  '  ogGGGgGGGgoooossSoYo', '  ogGGggGGGgooSSSSSoyo', '  oggGgyggggo   s   oYo', '   oggYyyggo    s  oyo',
  '    ogggggo     s oYo', '    obo obo     soo', '    obo obo     oo', '    obo obo',
  '    obbo obbo', '    oooo oooo',
 ], { ...heroColors, g: '#53794c', G: '#9dbd65', r: '#a44e36', R: '#e77e4c', b: '#56475c', y: '#a96738', Y: '#eab969', s: '#fff0be' }));
 add('field-mage', pixelSprite([
  '         oo', '        oPPo', '       oPPpo', '      oPPpo',
  '     oPPPpo      oo', '    oPPpYpoo    ocCo', '  oooPPPYpPPo  ocCCco', ' oppPPPPPPPppo ocCCco',
  '  oooooooooooo  ocCo', '   obSSSSSbo     oo', '   obSoSSobo     oyo', '   obSSSSSbo     oyo',
  '    odSSSdo      oyo', '   opPooopPo o   oyo', '   opPPYPPpo ooooyo', '  opPPPYPpPpooSSSyo',
  '  opPPppPPPpo    oyo', '  opppPPpppo     oyo', '   oooooooo      oyo', '    obo obo      oyo',
  '    obbo obbo    ooo', '    oooo oooo',
 ], { ...heroColors, p: '#6e51a1', P: '#aa7dcb', b: '#4d416e', c: '#458e84', C: '#bdf5dc', y: '#a36b49', Y: '#f4bc72' }));
 add('slime', pixelSprite(['      ggggg     ', '    ggGGGGGgg   ', '   gGGGGGllGGg  ', '  gGGGGGGGlGGGg ', ' gGGGGGGGGGGGGGg', ' gGGdoGGGGdoGGGg', ' gGGooGGGGooGGGg', ' gGGGGGGGGGGGGGg', '  ggGGGddGGGggg ', '   ggggggggggg  '], { ...palette, g: '#226d83', G: '#55d0c4' }));
 add('goblin', pixelSprite(['       rrr      ', '      rrRrr     ', '  go ogggggo og ', '  gGogGGGGGogGg ', '   gGGlGGGlGGg  ', '    gGoGGoGg    ', '     gGssGg     ', '     ohhhho     ', '   oghGhGhgo  a ', '   osghhggso aa ', '   osohhhoso ah ', '    ogggggo  h  ', '     ohhho      ', '    ogo ogo     ', '   ohho ohho    ', '   oooo oooo    '], palette));
 add('skeleton', pixelSprite(['      ooooo     ', '     obbbbbo    ', '     obllbbo    ', '     boddobo    ', '     obbdbbo    ', '      obbbo     ', '      oddo   h  ', '    obbbbbo  hh ', '    osdbdso  h h', '    obbbbo   h h', '     obdbo   h h', '     obbbo   hh ', '     obdbo   h  ', '    obo obo     ', '    obo obo     ', '   obbo obbo    ', '   oooo oooo    '], palette));
 add('bat', pixelSprite([' o              o ', ' opo    oo    opo ', ' oppo  oppo  oppo ', ' opppoopPpooppppo ', ' opppppPPpppppppo ', '  opppPlPlPppppo  ', '   oppPPPPPPppo   ', '    ooopppooo     ', '       opo        '], palette));
 add('boss', pixelSprite(['           oooooo           ', '       oo oaddddao oo       ', '       oyoaaaddaaoyo        ', '       oyaaaddaaayo         ', '       oaaaggggaaao         ', '       ogGGGGGGGGgo         ', '      ogGlGGGGlGGGgo        ', '       gGdoGGdoGGGg         ', '      ogGGsssssGGGgo        ', '       ogGwlwlwGGgo         ', '        oggggggggo          ', '    oooodhhhhhhddooo        ', '   oaaaadddhhdddaaaao       ', '  ogaaaaaaddddaaaaaaago     ', '  ogGGaaddddddddaaGGGgo  a  ', '  ogGGGoddhhdhddoGGGGgo aaa ', '  ogGGGoddhhddhdoGGGGgo aaa ', '   ogGgoddddddddogGGgo aaaaa', '    ooooddddddddoooo   aaaaa', '       ohhhhhhhho       h  ', '       oddddddddo       h  ', '       ogGgoodGGgo      h  ', '       ogGgo ogGgo      h  ', '       ogGgo ogGgo      h  ', '      ohhhho ohhhho     h  ', '      oooooo oooooo        '], palette));
 add('brute', pixelSprite(['  a   a   a  ', ' aadddddaa   ', ' addlllllda  ', ' adlldldlda  ', '  ddllllld   ', ' dddddddddd  ', 'aaddddddddaa ', 'aalllldlllaa ', '  dddddddd   ', '  ddd  ddd   ', '  ooo  ooo   '], { ...palette, a: '#82998a', d: '#485764', l: '#beceaa' }));
 add('shaman', pixelSprite(['     ppp     ', '    pPPpp    ', '   pPPPppp   ', '  pPllPllpp  ', '   pPPPPpp   ', '    ppppp    ', '  pPPPPPPpp  ', ' pPPPPPPPPpp ', ' pPPPPPPPPpp ', '  ppppppppp  ', '   oo  oo    '], { p: '#493c60', P: '#9474a4', l: '#bded9b', o: '#26352d' }));
 add('warden', pixelSprite([' a   a     a   a ', ' aa  aa   aa  aa ', '  aadddddddddaa  ', '   ddPPPPPPPdd   ', '  ddPPllPllPPdd  ', '   dPPPPPPPPPd   ', '    dPPPpPPPd    ', '   aaadddddaaa   ', ' aadddddddddddaa ', 'adddPPdddPPddddda', 'addPPPPdPPPPdddda', ' addddddddddddda ', '   ddddddddddd   ', '   dd  ddd  dd   ', '  aaa  aaa  aaa  '], { a: '#9a9c74', d: '#344a45', P: '#8b6e9b', p: '#bda0ba', l: '#f7d48f' }));
 add('briar', pixelSprite([
  '   h                h', '   hh     oooo     hh', '   hoh   oaAAao   hoh', '    hoh oAAaaAAo hoh',
  '     oooaddddaooo', '    oggoaddddagoggo', '   ogGGoddccddoGGgo', '   ogGGodcLlcdoGGgo',
  '    oggaadccdaaggo', '    oaasodddosaaao', '   oddaAaooooaaaddo', '  odddhAAahaaadddddo',
  '  odoodAAaAAadooddo', '  oohhoddadddohhhoo', '   hh  oooooo  hh', '       oddddo',
  '      oao  oao', '      odd  ddo', '     ohho  ohho', '     oooo  oooo',
 ], { o: '#30284a', h: '#80534c', a: '#9775bd', A: '#d0aff0', d: '#564976', g: '#396260', G: '#78ad92', c: '#e99545', L: '#fff3ab', l: '#fcbd65', s: '#ae765d' }));
 add('arrow', canvas(19, 5, c => { rect(c, '#e5d7a3', 0, 2, 16, 1); rect(c, '#a6cdb7', 14, 1, 3, 3); rect(c, '#edf0cf', 17, 2, 2, 1); rect(c, '#cbd2b1', 0, 0, 4, 1); rect(c, '#cbd2b1', 0, 4, 4, 1); }));
 add('enemy-arrow', pixelSprite([
  '             o',
  'oo           oro',
  'oroooooooooooorwo',
  ' ossssssssssorrwwo',
  'oroooooooooooorro',
  'oo           oro',
  '             o',
 ], { o: '#492c37', r: '#e05247', w: '#fff2d9', s: '#dca879' }));
 add('grorm-orb', canvas(11, 11, c => {
  rect(c, '#401b14', 2, 0, 7, 11);
  rect(c, '#401b14', 0, 2, 11, 7);
  rect(c, '#401b14', 1, 1, 9, 9);
  rect(c, '#d85722', 2, 2, 7, 7);
  rect(c, '#ffae4c', 3, 3, 5, 5);
  rect(c, '#fff1bf', 4, 4, 3, 3);
 }));
 add('warden-thorn', canvas(15, 9, c => {
  rect(c, '#2a153a', 0, 2, 12, 5);
  rect(c, '#2a153a', 8, 0, 5, 9);
  rect(c, '#2a153a', 11, 2, 4, 5);
  rect(c, '#8c4fd9', 1, 3, 11, 3);
  rect(c, '#8c4fd9', 9, 1, 3, 7);
  rect(c, '#c592ff', 3, 3, 9, 3);
  rect(c, '#f7e8ff', 10, 4, 4, 1);
  rect(c, '#f7e8ff', 6, 4, 4, 1);
 }));
 add('magic', canvas(13, 13, c => { rect(c, '#554875', 2, 2, 9, 9); rect(c, '#a89de0', 1, 4, 11, 5); rect(c, '#b5b1ee', 4, 1, 5, 11); rect(c, '#e0d9ff', 3, 3, 7, 7); rect(c, '#f4f0d4', 5, 4, 3, 4); }));
 add('blade', canvas(20, 13, c => { rect(c, '#a8e8da', 0, 5, 20, 3); rect(c, '#d5fff0', 3, 3, 13, 7); rect(c, '#efffe0', 7, 1, 4, 11); }));
 add('enemy', canvas(10, 10, c => { rect(c, '#a5564f', 0, 3, 10, 4); rect(c, '#e49c79', 2, 1, 6, 8); rect(c, '#ffd8a2', 4, 3, 3, 4); }));
 add('tree', canvas(58, 73, c => {
  rect(c, '#416478', 9, 64, 40, 6);
  rect(c, '#75524d', 25, 29, 8, 38);
  rect(c, '#e3a479', 26, 41, 3, 21);
  const canopy = (x: number, y: number, w: number, h: number, tone: string) => {
   rect(c, '#266c72', x + 3, y + 6, w - 6, h);
   rect(c, tone, x, y + 5, w, h - 9);
   rect(c, tone, x + 5, y, w - 10, h);
  };
  canopy(5, 21, 50, 26, '#409c94');
  canopy(0, 13, 38, 28, '#51ada1');
  canopy(17, 4, 39, 32, '#74c6a4');
  rect(c, '#a3dcaf', 24, 8, 20, 5);
  rect(c, '#ffe296', 11, 23, 3, 3);
  rect(c, '#ffd28d', 42, 23, 4, 4);
 }));
 add('pine', canvas(42, 63, c => {
  rect(c, '#895e57', 19, 35, 6, 25);
  for (let section = 0; section < 3; section++) {
   const y = 3 + section * 12;
   for (let row = 0; row < 11; row++) {
    const width = 6 + section * 4 + row * 2;
    rect(c, row > 8 ? '#27758a' : section === 0 ? '#6bc3bd' : '#40999f', 21 - width / 2, y + row * 2, width, 2);
   }
  }
 }));
 add('bush', canvas(26, 17, c => {
  rect(c, '#438e87', 2, 6, 22, 10);
  rect(c, '#78bd8a', 4, 3, 19, 10);
  rect(c, '#a4d2a3', 7, 0, 12, 8);
  for (const [x, y] of [[6, 6], [12, 3], [20, 8]]) rect(c, '#ffde77', x, y, 2, 2);
 }));
 add('rock', canvas(24, 18, c => { rect(c, '#293c34', 0, 13, 24, 4); rect(c, '#5c6759', 2, 5, 20, 10); rect(c, '#748074', 5, 1, 14, 12); rect(c, '#9a9f87', 6, 1, 9, 3); rect(c, '#3e5c40', 2, 12, 12, 3); }));
 add('stump', canvas(21, 19, c => { rect(c, '#443e2b', 3, 3, 15, 14); rect(c, '#826841', 4, 0, 13, 8); rect(c, '#b09861', 6, 2, 9, 4); rect(c, '#5f4f32', 8, 2, 3, 2); rect(c, '#7c7044', 5, 9, 2, 6); rect(c, '#35563a', 0, 16, 21, 3); }));
 add('mushroom', canvas(15, 13, c => { rect(c, '#d6c29b', 6, 6, 3, 7); rect(c, '#963e39', 1, 3, 13, 5); rect(c, '#be6852', 3, 0, 9, 7); rect(c, '#edc68d', 5, 1, 2, 2); rect(c, '#edc68d', 10, 4, 2, 2); }));
 add('lantern', canvas(14, 37, c => { rect(c, '#403f2d', 6, 1, 3, 36); rect(c, '#9a8652', 0, 1, 12, 2); rect(c, '#4c4430', 1, 4, 10, 14); rect(c, '#f1b564', 3, 6, 6, 9); rect(c, '#ffe3a0', 5, 8, 2, 5); rect(c, '#a98a4e', 0, 4, 12, 2); rect(c, '#a98a4e', 1, 17, 10, 2); }));
 add('terrain', canvas(432, 1024, c => {
  const rng = random(112);
  rect(c, '#b8d9a5', 0, 0, 432, 1024);
  // Broad, clean bands keep foreground attacks readable at phone size.
  for (let y = 0; y < 1024; y += 4) {
   const sway = Math.sin(y / 1024 * Math.PI * 2);
   const center = 216 + sway * 35;
   const width = 162 + Math.sin(y / 1024 * Math.PI * 4) * 26;
   rect(c, '#85c5a6', 0, y, 48 + sway * 14, 4);
   rect(c, '#91c7a1', 377 + sway * 13, y, 72, 4);
   rect(c, '#d7dc9d', center - width / 2 - 10, y, width + 20, 4);
   rect(c, '#efce9d', center - width / 2, y, width, 4);
   rect(c, '#f4d8aa', center - width / 2 + 7, y, width - 14, 4);
  }
  for (let i = 0; i < 430; i++) {
   const x = rng() * 432, y = rng() * 1024;
   const center = 216 + Math.sin(y / 1024 * Math.PI * 2) * 35;
   if (Math.abs(x - center) < 62) {
    rect(c, '#e6bd8c', x, y, 2 + rng() * 6, 2);
   } else {
    rect(c, '#82b591', x, y, 2, 6);
    rect(c, '#96c99c', x - 3, y + 2, 3, 3);
    if (i % 5 === 0) rect(c, i % 2 ? '#fff1ae' : '#ee8f7e', x - 1, y - 2, 4, 3);
   }
  }
 }));
 const biomePalettes = [
  ['terrain-swamp', 217, '#4f7668', '#3c5e54', '#44685b', '#67745b', '#7b8464', '#8e9471', '#697254', '#8df2c2', '#6cd6d9'],
  ['terrain-canyon', 309, '#b57252', '#8f533c', '#9c5d44', '#c7895e', '#d89a6a', '#e4af7d', '#b8764f', '#ff9c5a', '#ffd280'],
  ['terrain-ruins', 411, '#40486d', '#313756', '#383f62', '#5b6289', '#6d749c', '#858bb4', '#50567a', '#c2d6ff', '#8d9eff'],
  ['terrain-citadel', 523, '#4a3a5e', '#362849', '#3f3054', '#604b78', '#70598a', '#886ea3', '#534169', '#e09eff', '#8df5e2'],
  ['terrain-caldera', 641, '#4c3336', '#372326', '#41292d', '#683f3a', '#7a4842', '#96594e', '#593430', '#ff734a', '#ffcf6b'],
 ] as const;
 for (const [key, seed, base, sideL, sideR, rim, path, core, stone, sparkA, sparkB] of biomePalettes) {
  add(key, canvas(432, 1024, c => {
   const rng = random(seed);
   rect(c, base, 0, 0, 432, 1024);
   for (let y = 0; y < 1024; y += 4) {
    const sway = Math.sin(y / 1024 * Math.PI * 2);
    const center = 216 + sway * 32;
    const width = 160 + Math.sin(y / 1024 * Math.PI * 4) * 24;
    rect(c, sideL, 0, y, 50 + sway * 13, 4);
    rect(c, sideR, 375 + sway * 12, y, 74, 4);
    rect(c, rim, center - width / 2 - 9, y, width + 18, 4);
    rect(c, path, center - width / 2, y, width, 4);
    rect(c, core, center - width / 2 + 8, y, width - 16, 4);
   }
   for (let i = 0; i < 380; i++) {
    const x = rng() * 432, y = rng() * 1024;
    const center = 216 + Math.sin(y / 1024 * Math.PI * 2) * 32;
    if (Math.abs(x - center) < 62) rect(c, stone, x, y, 3 + rng() * 5, 2);
    else {
     rect(c, sideL, x, y, 2, 5);
     if (i % 6 === 0) rect(c, i % 2 ? sparkA : sparkB, x - 1, y - 1, 3, 3);
    }
   }
  }));
 }
}
export function portrait(id: string, className = '') { return `<img class="pixel-portrait ${className}" src="${artUrls[`field-${id}`] ?? ''}" alt="" draggable="false">`; }
