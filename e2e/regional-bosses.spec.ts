import { expect, test } from '@playwright/test';
import { WORLD_NODES, actMiddleBossSchedule } from '../src/game/world-map';
import type { GameSimulation } from '../src/game/simulation';

type Host = Window & { worldApp: { sim:GameSimulation; scene:{actors:{images:Phaser.GameObjects.Image[]};fallenWarden:Phaser.GameObjects.Image} } };

test('regional bosses use their own textures during combat and defeat on a phone viewport', async ({browser},info) => {
 const page = await browser.newPage({ viewport:{width:360,height:740}, isMobile:true, hasTouch:true });
 const cards:string[]=[];
 const patterns:string[]=[];
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 try {
  await page.clock.install();
  await page.route('**/boss-e2e',route=>route.fulfill({
   contentType:'text/html',
   body:'<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.worldApp=new App(document.querySelector("#app"));</script>',
  }));
  for (const node of WORLD_NODES.slice(1)) {
   await page.goto('/boss-e2e');
   await page.locator('[data-action="embark"]').tap();
   await page.locator('[data-action="start"]').tap();
   await page.clock.runFor(200);
   const wave=actMiddleBossSchedule(node.id)[1];
   await page.evaluate(({node,wave})=>{
    const {sim}=(window as unknown as Host).worldApp, s=sim.state;
    Object.assign(s,{actNode:node.id,act:node.act,elapsed:800,actElapsed:wave.at-.02,nextBoss:wave.at,actDuration:360,enemies:[]});
    sim.update(.05);
    s.enemies=s.enemies.filter(e=>e.middleWave);
    for (const e of s.enemies) { e.entryTarget=undefined; e.y=245; e.timer=4; }
    s.actElapsed=359.98;
    sim.update(.05);
    const final=s.enemies.find(e=>e.kind==='warden')!;
    Object.assign(final,{entryTarget:undefined,y:152,timer:0});
   },{node,wave});
   await page.clock.runFor(650);
   const display=await page.evaluate(()=>{
    const {sim,scene}=(window as unknown as Host).worldApp;
    return { active:sim.state.enemies.find(e=>e.kind==='warden')?.bossCast?.style,
     keys:scene.actors.images.filter(i=>i.visible).map(i=>i.texture.key) };
   });
   expect(display.keys).toEqual(expect.arrayContaining([...wave.enemies.map(b=>b.style),node.bossStyle].map(k=>'region-'+k)));
   expect(display.active).toBe(node.bossStyle);
   const frames=(freeze=false)=>page.evaluate(freeze=>{
    const {scene,sim}=(window as unknown as Host).worldApp;
    if(freeze) sim.state.timeStopRemaining=.6;
    return Object.fromEntries(scene.actors.images.filter(i=>i.visible && i.texture.key.startsWith('region-'))
     .map(i=>[i.texture.key,Number(i.frame.name)]));
   },freeze);
   const windup=await frames(true);
   expect(windup['region-'+node.bossStyle]).toBeGreaterThanOrEqual(16);
   expect(windup['region-'+node.bossStyle]).toBeLessThan(20);
   await page.clock.runFor(200);
   expect(await frames()).toEqual(windup);
   await page.evaluate(()=>{ (window as unknown as Host).worldApp.sim.state.timeStopRemaining=0; });
   const shot=await page.screenshot({path:'test-results/bosses-'+node.theme+'.png'});
   cards.push(`<article><h2>${node.name}</h2><div><img src="data:image/png;base64,${shot.toString('base64')}"></div>
    <h3>${node.bossName}</h3><p>${wave.enemies.map(b=>b.title).join(' · ')}</p></article>`);
   if(node.act===3) {
    await page.evaluate(()=>{
     const {sim}=(window as unknown as Host).worldApp,s=sim.state;
     const e=s.enemies.find(e=>e.kind==='warden')!;
     Object.assign(sim,{spawnTimer:999,attackTimer:999});
     Object.assign(s,{enemies:[e],projectiles:[],hazards:[],effects:[]});
     Object.assign(e,{hp:e.maxHp*.4,bossCast:undefined,phase:'chase',timer:0,wardenAttack:0});
     Object.assign(s.player,{x:216,y:428,invincible:10});
     sim.update(.05);
     s.player.x=158;
     for(let i=0;i<50 && e.bossCast?.followUp;i++) sim.update(.05);
    });
    await page.clock.runFor(550);
    const effects=await page.evaluate(()=>(window as unknown as Host).worldApp.sim.state.enemies[0].bossCast?.zones.map(z=>z.effect));
    expect(effects).toContain({nyx:'mirror',heart:'root',ignis:'fault'}[node.bossStyle as 'nyx'|'heart'|'ignis']);
    await page.screenshot({path:info.outputPath(node.bossStyle+'-cue.png')});
    await page.clock.runFor(610);
    await page.screenshot({path:info.outputPath(node.bossStyle+'-impact.png')});
    await page.evaluate(()=>{
     const {sim}=(window as unknown as Host).worldApp,s=sim.state;
     const e=s.enemies.find(e=>e.kind==='warden')!;
     Object.assign(s,{actElapsed:376,enemies:[e],projectiles:[],hazards:[],effects:[]});
     Object.assign(e,{x:216,y:170,bossCast:undefined,phase:'chase',timer:0,wardenAttack:e.bossStyle==='nyx'?2:0});
     Object.assign(s.player,{x:182,y:510,invincible:10});
     sim.update(.05);
    });
    await page.clock.runFor(1740);
    const pressure=await page.evaluate(()=>{
     const {sim,scene}=(window as unknown as Host).worldApp;
     const cast=sim.state.enemies.find(e=>e.kind==='warden')!.bossCast!;
     return {late:cast.pressure,mirrors:cast.zones.filter(z=>z.effect==='mirror').length,
      pillars:scene.actors.images.filter(i=>i.visible && i.texture.key==='citadel-brute').length,
      rush:cast.repeatRush};
    });
    expect(pressure.late).toBe(true);
    if(node.bossStyle==='nyx') expect(pressure.mirrors).toBe(9);
    if(node.bossStyle==='heart') expect(pressure.pillars).toBe(2);
    if(node.bossStyle==='ignis') expect(pressure.rush).toBe(true);
    await page.screenshot({path:info.outputPath(node.bossStyle+'-pressure.png')});
   }
   await page.evaluate(()=>{
    const {sim}=(window as unknown as Host).worldApp,s=sim.state;
    const e=s.enemies.find(e=>e.kind==='warden')!;
    Object.assign(sim,{spawnTimer:999,attackTimer:999});
    Object.assign(s,{enemies:[e],projectiles:[],hazards:[],effects:[]});
    Object.assign(e,{x:216,y:170,hp:e.maxHp*.4,bossCast:undefined,phase:'chase',timer:0,wardenAttack:2});
    Object.assign(s.player,{x:216,y:425,invincible:0});
    sim.update(.05);
   });
   await page.clock.runFor(620);
   const pattern=await page.evaluate(()=>(window as unknown as Host).worldApp.sim.state.enemies[0].bossCast!);
   expect(pattern.style).toBe(node.bossStyle);
   expect(pattern.zones.length).toBeGreaterThanOrEqual(2);
   expect(pattern.elapsed).toBeLessThan(pattern.zones[0].at);
   const cue=await page.screenshot({path:info.outputPath(node.bossStyle+'-pattern.png')});
   patterns.push(`<article><h3>${node.bossName}</h3><img src="data:image/png;base64,${cue.toString('base64')}"></article>`);
   await page.clock.runFor(550);
   await page.screenshot({path:info.outputPath(node.bossStyle+'-pattern-hit.png')});
   await page.evaluate(()=>{
    const {sim}=(window as unknown as Host).worldApp;
    sim.damageEnemy(sim.state.enemies.find(e=>e.kind==='warden')!,1e8);
   });
   await page.clock.runFor(180);
   expect(await page.evaluate(()=>(window as unknown as Host).worldApp.scene.fallenWarden.texture.key)).toBe('region-'+node.bossStyle);
  }
  expect(errors).toEqual([]);
  // Comparison only. Normal gameplay spawns the two waves and the finale separately.
  const board=await browser.newPage({viewport:{width:1600,height:502}});
  try {
   await board.setContent(`<meta charset="utf-8"><style>
    body{margin:0;background:#101d28;color:#fff;font:17px system-ui,sans-serif;padding:26px 26px 0}
    header{display:flex;align-items:center;justify-content:space-between;margin-bottom:22px}
    strong{color:#ffe19b;letter-spacing:3px;font-size:20px}section{display:flex;gap:12px}
    article{width:300px;background:#203341;border-radius:12px;overflow:hidden;text-align:center}
    h2,h3{font-size:20px;margin:12px 0}h3{color:#ffe19b;margin-bottom:3px}
    p{margin:0 0 15px;color:#dfebf1;font-size:16px}div{height:242px;overflow:hidden}
    img{width:100%;margin-top:-59px;image-rendering:pixelated}
   </style><header><strong>EVERPATH　 /　 ACT II + III</strong><span>지역별 보스 외형 비교　 ·　 위 막 보스　 /　 아래 중간보스 2종</span></header><section>${cards.join('')}</section>`);
   await board.screenshot({path:'test-results/regional-boss-lineup.png'});
   await board.setViewportSize({width:1260,height:560});
   await board.setContent(`<meta charset="utf-8"><style>
    body{display:flex;gap:10px;margin:10px;background:#102337;color:#fff;font:16px system-ui,sans-serif;text-align:center}
    h3{margin:7px 0 13px}img{width:240px}
   </style>${patterns.join('')}`);
   await board.screenshot({path:info.outputPath('duels.png')});
  } finally { await board.close(); }
 } finally { await page.close(); }
});

test('a chest from a low charge lands above the bottom while Act 3 hazards stay readable', async ({browser},info) => {
 const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 try {
  await page.clock.install();
  await page.route('**/chest-e2e',route=>route.fulfill({contentType:'text/html',
   body:'<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.worldApp=new App(document.querySelector("#app"));</script>'}));
  await page.goto('/chest-e2e');
  await page.locator('[data-action="embark"]').tap();
  await page.locator('[data-action="start"]').tap();
  await page.clock.runFor(250);
  for(const node of ['citadel_3','caldera_3'] as const) {
   await page.evaluate(node=>{
    const {sim}=(window as unknown as Host).worldApp, s=sim.state;
    Object.assign(s,{act:3,actNode:node,actElapsed:15,elapsed:975,xpNext:1e7,
     enemies:[],projectiles:[],pickups:[],hazards:[],effects:[]});
    Object.assign(sim,{attackTimer:999,spawnTimer:999});
    const boss=sim.spawnEnemy('boss',124,734)!;
    sim.damageEnemy(boss,boss.hp);
    sim.spawnEnemy('shaman',135,206)!.timer=0;
    sim.spawnEnemy('skeleton',s.player.x-62,s.player.y-42)!.timer=0;
   },node);
   await page.clock.runFor(150);
   const chest=()=>page.evaluate(()=>{
    const s=(window as unknown as Host).worldApp.sim.state;
    return {moving:!!s.pickups[0].toss,y:s.pickups[0].groundY+s.scroll,spots:s.hazards.length};
   });
   expect((await chest()).moving).toBe(true);
   await page.clock.runFor(330);
   const landed=await chest();
   expect(landed.moving).toBe(false);
   expect(landed.y).toBeGreaterThanOrEqual(598);
   expect(landed.y).toBeLessThan(625);
   expect(landed.spots).toBe(node==='citadel_3'?2:4);
   await page.screenshot({path:info.outputPath(node+'-chest.png')});
  }
  expect(errors).toEqual([]);
 } finally {await page.close();}
});
