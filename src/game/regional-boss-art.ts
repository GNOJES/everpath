import type Phaser from 'phaser';
import { bossFrameSize } from './regional-boss-motion';
import { clamp } from './math';
import { bossCueSeconds, bossTiles, type BossCast, type BossZone, type RegionalBoss } from './regional-bosses';
import type { Enemy } from './types';

type Graphics = Phaser.GameObjects.Graphics;
const files = import.meta.glob('./assets/regional-bosses/motion/*.png', { eager:true, import:'default', query:'?url' });
export function loadBossTiles(scene: Phaser.Scene) {
 for (const [style,name] of Object.entries(bossTiles)) {
  const url = files['./assets/regional-bosses/motion/' + name + '.png'];
  if (typeof url !== 'string') throw Error('Missing boss tile ' + name);
  scene.load.spritesheet('region-' + style,url,{ frameWidth:bossFrameSize, frameHeight:bossFrameSize });
 }
}

const colors: Record<RegionalBoss,number> = {
 spider:0xc89bff, gator:0x93ffd9, malak:0xcaff61,
 scorpion:0xffb344, golem:0xffdd8c, krag:0xffcb53,
 guardian:0x91eaff, specter:0xcb9bff, nyx:0x89deff,
 blossom:0xff7993, treant:0x92ffa9, heart:0xff669f,
 hound:0xff7039, molten:0xffae52, ignis:0xff6e32,
};
const ink=0x341936, ivory=0xfff6ce;
function gem(g:Graphics,x:number,y:number,r:number,color:number) {
 g.fillStyle(ink,.95).fillRect(x-r-1,y-r-1,r*2+2,r*2+2);
 g.fillStyle(color).fillRect(x-r,y-r,r*2,r*2);
 g.fillStyle(ivory).fillRect(x-r,y-r,r,r);
}

// Thin highlights sit inside the damage outline. The outside edge stays readable during impact.
function prism(g:Graphics,x:number,y:number,charge:number,alpha:number) {
 const w=5+charge*5, h=w*1.65;
 g.fillStyle(ink,alpha).fillTriangle(x-w-2,y,x,y-h-3,x+w+2,y)
  .fillTriangle(x-w-2,y,x,y+h+3,x+w+2,y);
 for (const side of [-1,1]) {
  g.fillStyle(side<0 ? 0x887aff : 0xaffaff,alpha).fillTriangle(x+side*w,y,x,y-h,x,y+h);
 }
 g.lineStyle(2,0xffffff,alpha).lineBetween(x-w,y,x,y-h).lineBetween(x,y-h,x+w,y);
 g.fillStyle(0xffffff,alpha).fillRect(x-2,y-3,4,6);
}

function thorn(g:Graphics,x:number,y:number,a:number,length:number,charge:number,alpha:number) {
 const dx=Math.cos(a),dy=Math.sin(a);
 let px=x,py=y;
 for(let i=1;i<=8;i++) {
  const side=i%2 ? 1 : -1;
  const step=length*charge*i/8, bend=i===8 ? 0 : side*5*charge;
  const tx=x+dx*step-dy*bend,ty=y+dy*step+dx*bend;
  const width=12-i;
  g.lineStyle(width+3,ink,alpha).lineBetween(px,py,tx,ty)
   .lineStyle(width,0xbe3465,alpha).lineBetween(px,py,tx,ty)
   .lineStyle(2,0xffdfa3,alpha).lineBetween(px,py,tx,ty);
  if (i<8) g.fillStyle(0xffb89d,alpha).fillTriangle(px,py,tx,ty,
   tx-dx*8-dy*side*14*charge,ty-dy*8+dx*side*14*charge);
  px=tx;py=ty;
 }
}

function fissure(g:Graphics,z:BossZone,t:number,charge:number,alpha:number) {
 const {x,y,radius:r}=z;
 for(let i=0;i<5;i++) {
  const a=i*Math.PI*.4+x*.03,dx=Math.cos(a),dy=Math.sin(a);
  const k=r*charge, mx=x+k*(dx*.48-dy*.18),my=y+k*(dy*.48+dx*.18);
  const tx=x+k*dx,ty=y+k*dy;
  g.lineStyle(6,ink,alpha).lineBetween(x,y,mx,my).lineBetween(mx,my,tx,ty)
   .lineStyle(2,t>=0?0xffef89:0xff8235,alpha).lineBetween(x,y,mx,my).lineBetween(mx,my,tx,ty);
  if (t>=0) {
   const h=(9+6*Math.sin(t*16+i))*alpha;
   g.fillStyle(0xff531c,alpha).fillTriangle(mx-6,my+3,mx+6,my+3,mx+dx*4,my-h-6);
   g.fillStyle(0xffec78,alpha).fillRect(mx-2,my-h*.7,4,h*.7);
  }
 }
}

// Long walls land along the whole seam at once. Reserve moving arrows for directional strikes.
function wall(g:Graphics,z:BossZone,t:number,charge:number,alpha:number) {
 const rock=z.effect==='stone', {x,y,radius:r}=z;
 const n=rock?16:13, step=(rock ? z.end!.y-y : z.end!.x-x)/n;
 const edge=(1-charge)*(r-4);
 for(const side of [-1,1]) {
  const shift=side*edge;
  if(t<0) g.lineStyle(2,ivory,.72*alpha)
   .lineBetween(x+(rock?shift:0),y+(rock?0:shift),z.end!.x+(rock?shift:0),z.end!.y+(rock?0:shift));
 }
 for(let i=0;i<n;i++) {
  const d=(i+.5)*step, sign=i%2 ? 1 : -1;
  const px=rock ? x : x+d, py=rock ? y+d : y;
  const dx=rock ? 8*sign : step/2, dy=rock ? step/2 : 7*sign;
  g.lineStyle(6,ink,.8*alpha).lineBetween(px-dx,py-dy,px+dx,py+dy)
   .lineStyle(2,t>=0?ivory:rock?0xffbe48:0xff602a,alpha).lineBetween(px-dx,py-dy,px+dx,py+dy);
  if(rock) {
   const drop=t<0 ? 25*(1-charge) : 12*Math.sin(t*8+i);
   gem(g,px+sign*(t<0?16:30),py-drop,t<0?3:7,0xe09032);
  } else {
   const h=(t<0 ? 7+8*charge : 29+11*Math.cos(i+t*15));
   g.fillStyle(0xff5922,alpha).fillTriangle(px-9,py+5,px+9,py+5,px+sign*5,py-h);
   g.fillStyle(0xffeb74,alpha).fillTriangle(px-4,py+5,px+4,py+5,px,py-h*.6);
   g.fillRect(px+sign*6,py-h-7,3,3);
  }
 }
}

// Keep future pulses quiet until their individual windup. Fill only the part that can hurt.
function drawZone(g:Graphics,cast:BossCast,z:BossZone) {
 const t=cast.elapsed-z.at;
 if (t < -bossCueSeconds || t > z.duration+.21) return;
 const windup=Math.min(bossCueSeconds,z.at-(z.cueStart??0));
 const charge=clamp(1+t/windup,0,1), live=t>=0;
 const color=colors[cast.style], light=live ? ivory : color;
 const alpha=t>z.duration ? Math.max(0,1-(t-z.duration)/.21) : 1;
 const {x,y,radius:r,inner,end}=z;
 if (end) {
  const a=Math.atan2(end.y-y,end.x-x), dx=Math.cos(a),dy=Math.sin(a);
  const rush=z===cast.zones[0] && cast.motion?.kind==='rush';
  const first=rush && live ? clamp(t/z.duration,0,1) : 0;
  const sx=x+(end.x-x)*first, sy=y+(end.y-y)*first;
  const strip=(width:number,c:number,opacity:number)=>{
   g.lineStyle(width*2,c,opacity*alpha).lineBetween(sx,sy,end.x,end.y);
   g.fillStyle(c,opacity*alpha).fillCircle(sx,sy,width).fillCircle(end.x,end.y,width);
  };
  strip(r+2,ink,.42);
  strip(r,color,live ? .48 : .12+.13*charge);
  for (const side of [-r,r]) g.lineStyle(2,light,.95*alpha)
   .lineBetween(sx-dy*side,sy+dx*side,end.x-dy*side,end.y+dx*side);
  if (live && cast.style==='ignis' && z.duration>1) {
   for (let j=0;j<18;j++) {
    const k=j/18, h=10+8*Math.sin(t*12+j*2);
    const fx=x+k*(end.x-x), fy=y+k*(end.y-y);
    g.fillStyle(0xff7d13,.9*alpha).fillTriangle(fx-7,fy,fx+7,fy,fx-2,fy-h-5);
    g.fillStyle(0xffe376,.9*alpha).fillRect(fx-3,fy-h,6,h);
   }
  }
  if(z.effect==='stone' || z.effect==='fault') {
   wall(g,z,t,charge,alpha);
  } else if (z.effect==='root') {
   thorn(g,x,y,a,Math.hypot(end.x-x,end.y-y),charge,alpha);
   gem(g,x,y,5,0xff6192);
  } else if (z.effect==='mirror') {
   const d=live ? 5 : 13*(1-charge);
   for(const side of [-1,1]) {
    const ox=dy*d*side,oy=-dx*d*side;
    g.lineStyle(live?6:2,side>0?0x66faff:0xc89fff,alpha)
     .lineBetween(x+ox,y+oy,end.x+ox,end.y+oy);
   }
   if(live) g.lineStyle(4,0xffffff,alpha).lineBetween(x,y,end.x,end.y);
   prism(g,x,y,charge,alpha);
   prism(g,end.x,end.y,charge,alpha);
  } else if (live) g.lineStyle(5,ivory,.93*alpha).lineBetween(sx,sy,end.x,end.y);
  else for (let i=0;i<4;i++) {
   const k=(i+charge)/4, px=x+k*(end.x-x),py=y+k*(end.y-y);
   for (const side of [-5,5]) g.lineStyle(2,ivory,.92).lineBetween(px,py,px-8*dx-side*dy,py-8*dy+side*dx);
  }
  if (cast.style==='nyx' && !z.effect) prism(g,end.x,end.y,charge,alpha);
  return;
 }
 const thickness=r-inner, mid=(r+inner)/2;
 // A very wide WebGL stroke overlaps itself, leaving spokes inside the safe opening.
 const disk=(tint:number,opacity:number)=>{
  g.fillStyle(tint,opacity);
  if (!inner) g.fillCircle(x,y,r);
  else for (const start of [0,Math.PI]) {
   g.beginPath().arc(x,y,r,start,start+Math.PI,false)
    .arc(x,y,inner,start+Math.PI,start,true).closePath().fillPath();
  }
 };
 disk(ink,(inner ? .53 : .38)*alpha);
 const fill=alpha*(live ? .55 : .1+.17*charge);
 disk(color,fill);
 for (const edge of inner ? [r,inner] : [r]) {
  g.lineStyle(4,ink,.8*alpha).strokeCircle(x,y,edge);
  g.lineStyle(2,light,alpha).strokeCircle(x,y,edge);
 }
 if (!live) g.lineStyle(2,ivory,.9).strokeCircle(x,y,inner+thickness*charge);
 if (z.effect==='venom') {
  for(let i=0;i<9;i++) {
   const f=(charge+t+3+i*.37)%1, size=3+f*(live?8:4);
   const px=x+Math.cos(i*2.4)*r*.65,py=y+Math.sin(i*2.4)*r*.55-12*f;
   g.fillStyle(0x376331,alpha).fillCircle(px,py,size);
   g.lineStyle(2,color,alpha).strokeCircle(px,py,size);
   g.fillStyle(ivory,alpha).fillRect(px-size/2,py-size/2,2,2);
  }
 } else if(z.effect==='stone') {
  fissure(g,z,t,charge,alpha);
  gem(g,x,y-(1-charge)*r*.65,6+7*charge,0xffb34d);
 }
 if (z.effect==='fault' || z.effect==='impact') {
  fissure(g,z,t,charge,alpha);
  if (z.effect==='fault') return;
 }
 if (cast.style==='heart' && inner>0) {
  for (let i=0;i<12;i++) {
   const a=i*Math.PI/6, dx=Math.cos(a),dy=Math.sin(a);
   const tip=r-Math.min(26,thickness)*charge;
   g.fillStyle(0xff779f,.9*alpha).fillTriangle(x+dx*r-dy*8,y+dy*r+dx*8,
    x+dx*r+dy*8,y+dy*r-dx*8,x+dx*tip,y+dy*tip);
  }
 }
 const web=cast.style==='spider';
 for (let i=0;i<8;i++) {
  const a=i*Math.PI/4, dx=Math.cos(a),dy=Math.sin(a);
  const tip=r-(live ? 14 : 7), px=x+dx*r,py=y+dy*r;
  if (web) g.lineStyle(1,color,.75*alpha).lineBetween(x,y,px,py);
  g.fillStyle(light,.94*alpha).fillTriangle(px-4*dy,py+4*dx,px+4*dy,py-4*dx,x+tip*dx,y+tip*dy);
  if (live) {
   const dot=mid+Math.sin(3*i+t*7)*thickness*.27;
   g.fillStyle(ivory,.88*alpha).fillRect(x+dot*dx-2,y+dot*dy-2,4,4);
  }
 }
}

export function drawRootPillar(g:Graphics,e:Enemy) {
 const { x,y,regionalMove:move }=e;
 const charge=move ? clamp(move.elapsed/move.windup,0,1) : 0;
 g.fillStyle(ink,.65).fillEllipse(x,y+3,58,15);
 for(const side of [-1,1]) {
  const tip=x+side*16;
  thorn(g,x+side*8,y+1,side>0 ? .18 : Math.PI-.18,25,1,.95);
  g.lineStyle(10,ink,1).lineBetween(tip,y,tip,y-36);
  g.lineStyle(6,0x387460,1).lineBetween(tip,y,tip,y-36);
  g.fillStyle(0x9ddd82).fillTriangle(tip-3,y-23,tip+3,y-23,tip+side*10,y-33);
  gem(g,tip,y-36,3+charge*2,colors.heart);
 }
 if (move) {
  const a=Math.atan2(move.target.y-y,move.target.x-x);
  const reach=Math.min(76,Math.hypot(move.target.y-y,move.target.x-x));
  thorn(g,x,y,a,reach,charge,.85);
 }
}

export function drawBossArt(g:Graphics,e:Enemy,style:RegionalBoss,clock:number,lift:number) {
 const cast=e.bossCast;
 if (cast) for (const zone of cast.zones) drawZone(g,cast,zone);
 const x=e.x,y=e.y-lift-32, c=colors[style];
 if (e.kind!=='warden') return;
 const pulse=Math.sin(clock*5);
 if (style==='heart') {
  for (const side of [-1,1]) for (let i=0;i<3;i++) {
   const a=x+side*(22+i*7), b=y+32-i*16;
   g.lineStyle(9,0x241534,1).lineBetween(a,b,a+side*14,b-23);
   g.lineStyle(4,0xa44f89,1).lineBetween(a,b,a+side*14,b-23);
   gem(g,a+side*14,b-23,3,c);
  }
  g.fillStyle(c,.33).fillCircle(x,y,41+pulse*6);
 } else if (style==='nyx') {
  g.lineStyle(3,c,.8).strokeCircle(x,y-7,44);
  for (const side of [-1,1]) gem(g,x+side*48,y+side*pulse*13,7,c);
 } else if (style==='ignis') {
  for (const side of [-1,1]) for (let i=0;i<8;i++) {
   const t=(clock*.7+i/8)%1;
   const px=x+side*(32+Math.sin(i*12+t*4)*9+10*t);
   const py=y+32-86*t;
   const size=2+Math.round(5*(1-t));
   g.fillStyle(c,1-t).fillRect(px-size,py-size,size*2,size*2);
   g.fillStyle(0xffcd49,1-t).fillRect(px-size/2,py,size,size);
  }
 } else if (style==='malak') {
  for (let i=0;i<8;i++) {
   const t=(i/8+clock*.48)%1;
   g.fillStyle(c,.74*(1-t)).fillCircle(x+(i%2 ? -1 : 1)*(35+i*2),y+31-70*t,3+i%4);
  }
 } else if (style==='krag') {
  for (const side of [-1,1]) for (let i=0;i<3;i++) gem(g,x+side*(41+i*6),y+26-13*i+pulse*4,5-i,c);
 }
}
