import { CROSSROAD_BRIDGE_Y, crossroadLane } from './world-map';

// Draw on a 216 x 512 grid, matching the two-screen-pixel scale of the heroes.
// The path and banks are periodic so the tile joins cleanly while scrolling.
export function paintRegion(c: CanvasRenderingContext2D, wet: boolean, random: () => number, fork = false) {
 c.scale(2, 2);
 const rand = (n: number) => Math.floor(random() * n);
 const box = (color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = '#' + color;
  c.fillRect(Math.floor(x), Math.floor(y), w, h);
 };
 const stamp = (x: number, y: number, rows: string[], palette: string[]) => {
  rows.forEach((row,j) => [...row].forEach((n,i) => {
   if (n !== '.') box(palette[Number(n)], x+i*2, y+j*2, 2, 2);
  }));
 };
 const wave = (y: number) => Math.sin(y * Math.PI / 256);
 const center = (y: number) => fork ? 108 : Math.round(108 + wave(y) * 13 + wave(y*3) * 5);
 const split = (y: number) => fork ? Math.round(crossroadLane(y*2).offset/2) : 0;
 const width = (y: number) => fork ? Math.round(crossroadLane(y*2).half/2) : Math.round(48 + wave(y*2) * 6 + wave(y*5) * 4);
 for (let y=0; y<512; y+=2) {
  const x = center(y), half = width(y);
  box(wet ? '165265' : 'ba5c47', 0,y,216,2);
  const layers = wet
   ? ['217273','388b7a','235f59','31745d','509566','7cb471','97bc75']
   : ['ce7050','dc8159','e49160','eda467','efaf6e','efb471','f5bc77'];
  layers.forEach((color,i) => {
   const r = half + [20,14,11,9,7,3,0][i] + rand(3);
   const dx=split(y);
   box(color,x-dx-r,y,r*2,2);
   if (dx) box(color,x+dx-r,y,r*2,2);
  });
 }
 for (let i=0; i<1750; i++) {
  const x=rand(216), y=rand(512);
  const d = Math.abs(Math.abs(x - center(y)) - split(y)) - width(y);
  if (d < 0) {
   if (i%3 === 0) box(wet ? 'a8c77d' : 'ffcf89',x,y,2+rand(7),1);
   else if (i%3 === 1) box(wet ? '88ae67' : 'eaae6c',x,y,1+rand(4),2);
  } else if (wet && d>16) {
   box(['216479','1a475f','207880','2f8491'][i%4],x,y,3+rand(11),1+rand(2));
   if (i%9 === 0) box('73d2bf',x+2,y-1,3,1);
  } else if (d<13) {
   box(wet ? '508954' : 'd78355',x,y,2+rand(4),2+rand(3));
   box(wet ? '9dcb68' : 'ffcf81',x,y-1,3,1);
  }
 }
 if (wet) {
  // Reclaimed boardwalk, sunken timber and pools of flowering water lilies.
  for (const y of fork ? [CROSSROAD_BRIDGE_Y / 2] : [58,317]) {
   const x=center(y);
   for (let j=-72; j<72; j+=2) {
    const bank = y+9+Math.round(4*Math.sin(j/13))+rand(3);
    box('307563',x+j,bank-4,2,44);
    box('329888',x+j,bank,2,37);
    box('1e6b78',x+j,bank+2,2,31);
    if (j%4===0) box('61afad',x+j,bank+rand(28),6,1);
   }
   for (const side of [-1,1]) box('475353',x+side*27,y-6,4,65);
   for (let j=0;j<8;j++) {
    const left=x-35+rand(4), t=y+j*7;
    box('655553',left,t,68,7);
    box(j%3 ? 'b5855e':'a37458',left,t,68,5);
    box('dab876',left,t,68,1);
    box('8a624d',left+rand(40),t+3,14,1);
    for (const side of [-1,1]) box('58474a',x+side*26,t+2,2,2);
   }
   for (const side of [-1,1]) for (const t of [y,y+50]) {
    box('503b46',x+side*32-4,t-6,8,13);
    box('97634e',x+side*32-3,t-5,5,9);
    box('ffce82',x+side*32-3,t-6,6,3);
   }
  }
  for (let i=0;i<50;i++) {
   const y=rand(492), side=i%2?-1:1;
   const x=center(y)+side*(width(y)+split(y)+24+rand(25))-6;
   stamp(x,y,['.1111.','122211','111...','.0000.'],['143f53','42a078','8bcc67']);
   if (i%3===0) stamp(x+2,y-4,['..2.','1211','.00.'],['c64890','ff96bd','fffca8']);
  }
  for (let i=0;i<40;i++) {
   const y=10+Math.floor(i/2)*24+rand(10), side=i%2?-1:1;
   const x=fork && y<88 && i%3===0 ? 100 : center(y)+side*(width(y)+split(y)+6)-8;
   if (i%7 === 0) {
    stamp(x-3,y,['1..2.3.1','12.12311','.122311.','..4321..','..4321..','..33211.','.233211.','13312111'],['183346','3b3948','695054','927060','c69967']);
   } else if (i%5 === 0) {
    stamp(x,y,['..333...','.32223..','3221223.','111111.3','..12..323','..01..11','.00...01'],['1c4544','257786','53e5d3','baffdf']);
   } else {
    stamp(x,y,['.4......','..3..4..','..3..3.2','2.1..3.2','.21.211.','.11.21..','..011...'],['214f53','29694c','80bc4c','bd633b','fbbc59']);
   }
  }
 } else {
  // Stacked sandstone ledges cast their shadows across the outer trail.
  for (const side of [-1,1]) {
   for (let t=2; t<500;) {
    const height = Math.min(510-t, 26+rand(42));
    const size = fork ? Math.max(4, 96-width(t)-split(t)-rand(6)) : 15 + rand(18), x=side===1?216-size:0;
    for (let dy=0;dy<height;dy+=2) {
     const j=Math.floor(dy * 38 / height);
     const r = Math.min(j,10) - Math.max(0,j-30) + rand(3);
     const start = side===1 ? x-r : x;
     const color = j<4 ? 'ffb966' : j<16 ? 'dc6840' : j<20 ? 'af483a' : j<26 ? '923c3b' : j<30 ? 'b74635' : '733344';
     box('974038',start+(side===1?-3:3),t+dy+3,size+r,2);
     box(color,start,t+dy,size+r,2);
     if (j<16) box('fc9150',side===1?start:start+size+r-2,t+dy,2,2);
     else if (j%6===0) box('6f3440',start+rand(size),t+dy,8,2);
    }
    box('ed854b',x+rand(10),t+7,12,3);
    t+=height-2;
   }
  }
  for (let i=0;i<24;i++) {
   const y=8+Math.floor(i/2)*40+rand(28), side=i%2?-1:1;
   const x=fork && y<88 && i%3===0 ? 100 : center(y)+side*(width(y)+split(y)+2)-8;
   if (i%3 === 0) {
    box('c67143',x,y+19,19,4);
    stamp(x,y,['....4....','...323...','...321...','3..321..3','21.321.32','21.321.21','122321221','.1132111.','...321...','...321...','...110...'],['713e43','29624e','509351','a7c65e','ff3454']);
   } else if (i%7===0) {
    stamp(x,y,['3......3','23.33.32','.233332.','..3003..','..2332..','...22...','...11...'],['613749','9a5541','dfad75','fff2bf']);
   } else {
    stamp(x,y,['....44..','...4334.','.443322.','43321120','22210000'],['974038','a74637','c86143','f49352','ffca78']);
   }
  }
  for (let i=0; i<20; i++) {
   let x=55+rand(106);
   const y=rand(508);
   if (fork && y<160) continue;
   for (let j=0; j<4; j++) {
    box('da955e',x,y+j*2,4,2);
    x+=rand(2)?3:-3;
   }
  }
 }
}

type FinalRegion = 'ruins' | 'citadel' | 'caldera';

// All landmarks wrap vertically with the 512-row tile. Keep the center calm
// so a warning still reads when the map moves underneath it.
export function paintFinalRegion(c: CanvasRenderingContext2D, theme: FinalRegion, random: () => number) {
 c.scale(2,2);
 const rand = (n: number) => Math.floor(random()*n);
 const box = (color: string, x: number, y: number, w: number, h: number) => {
  x = Math.round(x);
  y = (Math.round(y) + 512) % 512;
  c.fillStyle = '#' + color;
  c.fillRect(x,y,w,h);
  if (y+h>512) c.fillRect(x,y-512,w,h);
 };
 const stamp = (x: number, y: number, rows: string[], palette: string[]) => {
  rows.forEach((row,j) => [...row].forEach((n,i) => {
   if (n !== '.') box(palette[Number(n)], x+i*2, y+j*2, 2, 2);
  }));
 };
 const wave = (y: number) => Math.sin(y*Math.PI/256);
 if (theme === 'ruins') {
  // Moonlit causeway over an indigo lake, with reflected stars and broken columns.
  box('222c64',0,0,216,512);
  for (let i=0;i<760;i++) {
   const x=rand(216),y=rand(512);
   box(['303b78','2f548b','293d76','192452'][i%4],x,y,rand(15)+4,1+rand(3));
   if (i%22===0) {
    box('a0efff',x,y,1,3);
    box('7ec5f9',x-1,y+1,3,1);
   }
  }
  box('373461',43,0,130,512);
  for (let y=0;y<512;y+=16) {
   for (let x=52;x<164;x+=28) {
    const base = ['767faa','727ca6','707ca9','7582ae'][rand(4)];
    box('535d8f',x,y,28,16);
    box(base,x,y,27,15);
    box('8794bd',x+1,y,25,1);
    box('6774a0',x+rand(18),y+4+rand(9),3+rand(7),1);
    if (rand(6)===0) {
     const crack = x+3+rand(14);
     for (let n=0;n<4;n++) box('576492',crack+n+(n===2?2:0),y+n*2,2,2);
    }
   }
   for (const x of [42,164]) {
    box('474f82',x,y,10,15);
    box('99b1d6',x+1,y,8,13);
    box('6979af',x+3,y+1,4,11);
    box('9edeee',x+4,y+5,2,3);
   }
  }
  for (const y of [80,336]) {
   for (let j=-20;j<=20;j++) for (let i=-20;i<=20;i++) {
    const r=Math.hypot(i,j);
    if (r>19 && r<20.3 || r>16 && r<16.8) box('94a9cf',108+i,y+j,1,1);
    if (r<12 && Math.hypot(i-5,j+4)>10) box('b6c5de',108+i,y+j,1,1);
   }
  }
  for (const side of [-1,1]) for (let i=0;i<6;i++) {
   const x=108+side*74, y=i*86+rand(18);
   const h=i%3===1 ? 14 : 31;
   box('1d244e',x-14,y,29,12);
   for (const offset of [0,-5,-h-10]) {
    box('444782',x-12,y+offset,24,6);
    box('97a8df',x-12,y+offset,23,4);
    box('d2e2ff',x-11,y+offset,21,1);
   }
   for (const offset of [-8,-2,4]) {
    box('555995',x+offset,y-h-5,6,h);
    box('9eaee1',x+offset,y-h-5,4,h);
    box('c2d4ff',x+offset,y-h-5,1,h);
   }
   if (i%3!==1) stamp(x-6,y-h-26,['..2..','.212.','21102','21102','.102.','..0..'],['4183ce','6be9ff','e0ffff']);
  }
 } else if (theme === 'citadel') {
  // The roots weave in and out of the masonry. Each side follows its own curve.
  box('211934',0,0,216,512);
  for (let y=0;y<512;y+=12) {
   for (let x=-(y%24);x<216;x+=24) {
    const side=Math.abs(x+12-108)>57;
    box(side ? '423150':'645076',x,y,23,11);
    box(side ? '513855':'745d7e',x+1,y,21,1);
    box(side ? '30243e':'59456c',x,y+10,23,2);
    for (let k=0;k<3;k++) box(side ? '332847':'68567a',x+rand(19),y+rand(9),4,1);
   }
  }
  for (const side of [-1,1]) {
   const x=108+side*57;
   for (let y=0;y<512;y+=64) {
    box('231931',x-11,y+7,22,44);
    box('493758',x-9,y+4,18,42);
    box('835281',x-8,y+6,16,3);
    box('2b213f',x-6,y+11,12,32);
    for (const dx of [-4,0,4]) box('664773',x+dx,y+11,1,32);
   }
   for (let branch=0;branch<4;branch++) {
    for (let y=0;y<512;y+=2) {
     const t=y+side*42+branch*83;
     const u=108+side*(80+wave(3*t)*19+wave(7*t)*8+branch*3);
     const r=13-branch*2+Math.round(wave(t*5)*3);
     box('241a30',u-r-2,y,r*2+5,4);
     box('46253f',u-r,y,r*2,3);
     box('743952',u-r+2,y,r+3,3);
     box('a45462',u-r+4,y,2,2);
     if (branch===3 && y%32===0) {
      const v=u-side*r;
      for (let k=0;k<7;k++) box('d8797d',v-side*k,y-k,2,7-k);
     }
    }
   }
   for (let i=0;i<10;i++) {
    const y=i*52+rand(15), u=108+side*(61+rand(24));
    stamp(u-8,y,['...4...','.3.4.3.','.23432.','1213121','.12121.','..101..'],['152d42','12535a','249d78','75e899','cefbc5']);
    if (i%2===0) stamp(u-6,y-6,['..2..','.212.','21012','.212.','..2..'],['fff5a7','ff67a6','a32e75']);
   }
  }
 } else {
  // Exposed magma channels, obsidian stepping stones and lit iron braziers.
  box('382534',0,0,216,512);
  for (let y=0;y<512;y+=2) {
   const bend=wave(y*2)*7+wave(y*5)*3;
   const r=54+Math.round(wave(y*4)*5);
   for (const side of [-1,1]) {
    const x=108+bend+side*(r+23), w=14+Math.round(5*wave(y*7+side*21))+rand(5);
    box('a53333',x-w-6,y,w*2+12,2);
    box('e64821',x-w,y,w*2,2);
    box('ff851b',x-w+4,y,w*2-8,2);
    box('ffe04c',x-5+Math.round(6*wave(y*8))+rand(3),y,7+rand(6),2);
    if (rand(3)===0) box('be3822',x+rand(18)-10,y,rand(10)+3,2);
   }
   box('563645',108+bend-r,y,2*r,2);
   box('78535a',114+bend-r,y,2*r-12,2);
  }
  for (let i=0;i<660;i++) {
   const x=65+rand(84),y=rand(512);
   box(i%2?'684351':'886161',x,y,2+rand(5),1+rand(2));
   if (i%17===0) {
    for (let j=0;j<6;j++) box(j%3?'bc5244':'fa8539',x+j*2,y+j+rand(2),3,1);
   }
  }
  for (const side of [-1,1]) for (let i=0;i<16;i++) {
   const x=108+side*(92+rand(10)), y=i*32+rand(8);
   stamp(x-12,y,['...3333...','..3222233.','.322112223','3211111221','2110001110','1100000110'],['281c30','482d3f','764354','c8553c']);
   if (i%4===0) {
    const b=108+side*54;
    box('302235',b-7,y,14,19);
    box('ba6453',b-5,y+1,3,17);
    box('f98b36',b-9,y+3,18,2);
    box('ac4936',b-9,y+16,18,3);
    stamp(b-9,y-19,['.....1...','....12...','..1.122..','..21222.1','.12223212','.12333221','.12343221','..234432.','..111111.','.00000000'],['362237','d44020','ff8219','ffdf48','fffba9']);
   }
  }
 }
}
