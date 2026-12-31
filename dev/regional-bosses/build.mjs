// Run from repo root with PLAYWRIGHT_CHANNEL=chrome node dev/regional-bosses/build.mjs.
// Bake once so mobile clients only switch frames. Original 32px CC0 tiles stay untouched.
import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const folder = 'src/game/assets/regional-bosses';
const size = 44;
const frames = 24;
const names = {
 spider:'orb_spider', gator:'alligator', malak:'spiny_frog',
 scorpion:'scorpion_new', golem:'stone_golem', krag:'golden_dragon',
 guardian:'crystal_guardian', specter:'silent_spectre', nyx:'death_knight',
 blossom:'thorn_hunter', treant:'treant', heart:'flayed_ghost_old',
 hound:'hell_hound_new', molten:'flesh_golem', ignis:'vault_warden',
};

// Landmarks in source pixels. Positive y points down. Leave the supporting foot planted.
function pose(style, frame) {
 const pins=[];
 const pin=(x,y,dx=0,dy=0)=>pins.push({x:x+dx,y:y+dy,dx,dy});
 const walking=frame>=4 && frame<16;
 const t=walking ? (frame-4)*Math.PI/6 : 0;
 const idle=frame<4 ? [0,1,0,-1][frame] : 0;
 const wind=frame>=16 && frame<=19 ? (frame-15)/4 : 0;
 const hit=frame>=20 ? [1,.8,.5,0][frame-20] : 0;
 const settle=frame===23 ? 1 : 0;
 const swing=Math.sin(t), stride=Math.cos(t)*Number(walking);
 const down=walking ? Math.cos(2*t)*.85 : idle*.65;
 const lean=wind-1.35*hit;
 const crouch=2*wind-1.5*hit+settle;
 const sway=swing*.95;
 const wave=idle+stride;
 const foot=(x,y,side,step=2.6)=>{
  const lift=Math.max(0,side*swing);
  pin(x,y,side*stride*step,-lift*3.2);
 };
 const arm=(x,y,side,reach=1)=>{
  pin(x,y,side*(1.3*stride+reach*(2*wind+3.5*hit)),side*swing*2-5*wind+3*hit+settle+idle);
 };
 switch(style) {
  case 'ignis': case 'nyx': case 'molten': case 'golem': case 'guardian': case 'treant': case 'krag': {
   const knight=style==='ignis'||style==='nyx';
   const dragon=style==='krag';
   const feet={golem:[11,25],molten:[7,19],guardian:[10,25],treant:[7,24],krag:[6,24],nyx:[12,23],ignis:[12,23]}[style];
   for(const side of [-1,1]){
    const x=feet[side<0?0:1];
    foot(x,30,side,knight?1.55:2.1);
    pin(x,24,side*stride*1.5+sway,-Math.max(side*swing,0)*2+.55*crouch);
    if(knight) {
     // Pin the cape separately from the sabre and the feet.
     pin(side<0?6:28,28,wave*1.4+side*(wind+hit*2),-wind-2*hit-Math.abs(swing));
     pin(side<0?9:23,14,sway+side*wind,down+crouch);
    } else {
     const hand={golem:[4,26,24],molten:[3,27,23],guardian:[3,28,16],treant:[2,28,20],krag:[4,28,20]}[style];
     arm(hand[side<0?0:1],hand[2],side,dragon ? .65 : 1);
     pin(side<0?7:24,10,sway+side*wind,down+.5*crouch+side*swing);
    }
   }
   pin(16,18,sway,down+.55*crouch);
   pin(16,10,sway-lean,down+crouch);
   pin(16,3,sway-lean,down+crouch);
   if(knight) {
    pin(6,17,2*wind-5*hit-stride,-5*wind+3*hit+2*swing+idle);
    pin(21,19,wind+2*hit+stride,-wind*3-swing);
    if(style==='nyx') for(const x of [7,26]) pin(x,5,(x<16?-1:1)*(idle+wind+hit*3),-2*wind+stride);
   }
   if(dragon) {
    pin(8,10,lean*2,down+crouch);
    for(const side of [-1,1]) {
     pin(side<0?3:29,3,side*(swing*2+idle+4*hit-2*wind),wave*3-3*wind+3*hit);
     pin(side<0?1:31,11,side*(2*swing+idle+3*hit),wave*2-2*wind+hit);
    }
   }
   break;
  }
  case 'hound':
   pin(18,14,sway,down+crouch);
   pin(9,17,2*lean,down+crouch);
   pin(4,24,3*lean,down+wind-3*hit);
   pin(26,11,sway,down+wind);
   pin(27,2,2*swing+idle,2*wave-2*wind+hit);
   pin(19,4,2*wave+lean,-2*swing+wind);
   foot(14,30,1,3.7); foot(22,24,1); foot(30,24,-1,2.5);
   foot(10,29,-1,2.8); foot(25,28,-1,2);
   break;
  case 'gator':
   pin(19,15,sway*1.7,down+crouch);
   pin(8,24,2*lean+sway,down-2*wind+hit);
   pin(5,30,3*lean+sway,-2*wind-1.5*hit);
   pin(22,7,-sway,down);
   pin(15,2,-sway*2,wave*1.7);
   pin(6,5,2*wave,3*swing+idle-2*wind);
   foot(19,28,1); foot(5,24,-1); foot(30,15,-1); foot(14,10,1);
   break;
  case 'malak':
   // Load the hind legs, raise the snout, then extend into the leap.
   pin(11,10,2*lean,down+crouch*1.55);
   pin(5,9,3*lean,down+3*wind-3*hit);
   pin(17,15,sway,down+crouch);
   pin(25,20,2*wind,down+wind);
   pin(24,27,stride*1.5,0);
   pin(15,28,2*stride-3*hit,-2*Math.max(0,swing));
   foot(4,26,-1);
   break;
  case 'spider': case 'scorpion': {
   const spider=style==='spider';
   pin(15,spider?15:20,sway,down+crouch);
   pin(10,spider?18:23,lean*1.5,down+crouch);
   for(let i=0;i<3;i++){
    const leg=i===1?-1:1;
    foot(18+5*i,29-i,leg,2);
    pin(18+5*i,22,leg*stride,down*.6+wind);
   }
   if(spider) {
    pin(21,8,1.3*sway,down+wind*2-hit*2);
    pin(2,11,lean*2,swing*2+idle-3*wind);
    pin(2,20,lean*2,-swing*2+3*hit);
    foot(10,27,-1);
   } else {
    pin(28,14,sway,down+wind);
    pin(27,4,sway*2-3*hit,down-2*wind+3*hit);
    pin(20,6,2*wave+2*wind-5*hit,down-2*wind+5*hit);
    pin(3,20,lean*2,swing*2-3*wind);
    pin(6,29,2*lean,-2*Math.max(0,swing)-wind);
   }
   break;
  }
  case 'blossom':
   pin(16,18,sway,down+crouch);
   pin(16,12,sway,down+crouch);
   pin(14,4,3*wave+wind,-3*wind+hit);
   for(const side of [-1,1]){
    pin(side<0?5:23,6,side*(3*hit-2*wind)+wave*2.5,-3*wind+3*hit+swing);
    pin(side<0?3:29,17,side*(hit*3+wind)+swing,side*wave*2);
    foot(side<0?9:25,29,side);
   }
   break;
  case 'heart':
   pin(16,4,0,down+crouch);
   pin(16,13,0,down-wind);
   pin(17,28,2*wave,down-2*hit);
   for(const side of [-1,1]){
    pin(16+side*8,12,side*(2*wind+hit),down-2*wind);
    pin(16+side*10,21,side*(2*wave+2*wind+5*hit),idle*2-5*wind+3*hit);
   }
   break;
  case 'specter':
   pin(7,8,lean,down);
   pin(7,16,2*lean,down+crouch);
   pin(22,6,wave*2+2*hit,2*swing-3*wind);
   pin(13,27,2*wave,down+hit);
   pin(26,24,2*wave,3*swing-2*wind+2*hit);
   pin(28,16,swing*3+idle-3*hit,wave*3-2*wind);
   break;
  default: throw Error(style);
 }
 return pins;
}

// Strip the old map shadows while retaining the one-pixel contour around the body.
function removeShadow(style, data) {
 const mask={spider:15,scorpion:17,malak:22,guardian:24,nyx:25,ignis:25,
  treant:25,golem:18,molten:19,krag:22,hound:24}[style];
 if(!mask) return;
 const src=data.slice();
 for(let y=mask;y<32;y++) for(let x=0;x<32;x++){
  const i=(32*y+x)*4;
  if(!src[i+3]) continue;
  if(style==='hound' && src[i]===1 && src[i+1]===1) {data[i+3]=0;continue;}
  if(src[i]+src[i+1]+src[i+2]!==0) continue;
  let outline=false;
  for(let j=Math.max(0,y-1);j<=Math.min(31,y+1);j++) for(let k=Math.max(0,x-1);k<=Math.min(31,x+1);k++){
   const n=(32*j+k)*4;
   if(src[n+3] && src[n]+src[n+1]+src[n+2]>0) outline=true;
  }
  if(!outline)data[i+3]=0;
 }
}

// Inverse distance interpolation at pixel centers keeps the palette and pixel grid intact.
function bake(style,data) {
 removeShadow(style,data);
 if(style==='hound') {
  // The side view has a single visible foreleg. Draw the two far paws behind it.
  const leg=['  ##','  #x#','  #x#',' #xx#',' #xx#','#xx# ','#x#  ','##   '];
  for(const [x,y] of [[8,23],[23,21]]) leg.forEach((row,j)=>[...row].forEach((v,i)=>{
   const index=((y+j)*32+x+i)*4;
   if(v===' '||data[index+3]) return;
   data.set([v==='x'?67:0,0,0,255],index);
  }));
 }
 const out=Buffer.alloc(size*size*frames*4);
 const airborne=style==='heart'||style==='specter';
 for(let frame=0;frame<frames;frame++){
  const pins=pose(style,frame);
  const tile=Buffer.alloc(size*size*4);
  let sole=0;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
   let dx=0,dy=0,sum=0;
   for(const p of pins){
    const weight=1/(3+(x-6-p.x)**2+(y-6-p.y)**2)**2;
    dx+=p.dx*weight;dy+=p.dy*weight;sum+=weight;
   }
   const sx=Math.round(x-6-dx/sum),sy=Math.round(y-6-dy/sum);
   if(sx<0||sx>=32||sy<0||sy>=32)continue;
   const from=(sy*32+sx)*4;
   if(!data[from+3]) continue;
   sole=y;
   data.copy(tile,(y*size+x)*4,from,from+4);
  }
  // Common baseline, including alternating steps on feet of unequal length.
  const offset=airborne?0:37-sole;
  for(let y=0;y<size;y++){
   if(y+offset<0||y+offset>=size) continue;
   tile.copy(out,((y+offset)*size*frames+frame*size)*4,y*size*4,(y+1)*size*4);
  }
 }
 return out;
}

await mkdir(folder+'/motion',{recursive:true});
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL});
try {
 const page=await browser.newPage();
 for(const [style,name] of Object.entries(names)){
  const file=await readFile(folder+'/'+name+'.png');
  const src=await page.evaluate(async url=>{
   const image=new Image();
   image.src=url;
   await image.decode();
   const ctx=document.createElement('canvas').getContext('2d');
   ctx.drawImage(image,0,0);
   return Array.from(ctx.getImageData(0,0,32,32).data);
  },'data:image/png;base64,'+file.toString('base64'));
  const bytes=bake(style,Buffer.from(src));
  const png=await page.evaluate(({size,frames,raw})=>{
   const c=document.createElement('canvas');
   c.width=size*frames;c.height=size;
   const data=Uint8ClampedArray.from(atob(raw),c=>c.charCodeAt(0));
   c.getContext('2d').putImageData(new ImageData(data,c.width,c.height),0,0);
   return c.toDataURL().split(',')[1];
  },{size,frames,raw:bytes.toString('base64')});
  await writeFile(folder+'/motion/'+name+'.png',Buffer.from(png,'base64'));
 }
} finally {await browser.close()}
