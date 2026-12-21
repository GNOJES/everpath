import { expect, test } from '@playwright/test';
import type { GameSimulation } from '../src/game/simulation';

type Pool = { images: Phaser.GameObjects.Image[] };
type Host = Window & { actApp: { sim:GameSimulation; scene:{actors:Pool;shots:Pool} } };

for (const node of ['swamp_2','canyon_2'] as const) {
 test(node+' uses regional creatures and attacks on a phone viewport', async ({browser}, info) => {
  const page = await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  try {
   await page.clock.install();
   await page.route('**/act2-e2e',route=>route.fulfill({
    contentType:'text/html',
    body:'<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.actApp=new App(document.querySelector("#app"));</script>',
   }));
   await page.goto('/act2-e2e');
   await page.locator('[data-action="embark"]').tap();
   await page.locator('[data-action="start"]').tap();
   await page.clock.runFor(200);
   await page.evaluate(node=>{
    const {sim}=(window as unknown as Host).actApp, s=sim.state;
    Object.assign(s,{actNode:node,act:2,elapsed:605,actElapsed:5,actDuration:360,
     enemies:[],projectiles:[],effects:[],hazards:[]});
    Object.assign(sim,{spawnTimer:999,attackTimer:999});
    const {x,y}=s.player;
    sim.spawnEnemy('goblin',x-75,y-125)!.timer=0;
    sim.spawnEnemy('skeleton',x+93,y-215)!.timer=node==='swamp_2'?0:2;
    sim.spawnEnemy('bat',x-100,125)!.timer=3;
    sim.spawnEnemy('brute',x+48,100);
    if (node==='swamp_2') sim.spawnEnemy('shaman',x-56,204)!.timer=0;
   },node);
   await page.clock.runFor(420);
   const state=await page.evaluate(()=>{
    const {sim,scene}=(window as unknown as Host).actApp;
    const keys=(pool:Pool)=>pool.images.filter(i=>i.visible).map(i=>i.texture.key);
    return {actors:keys(scene.actors), shots:keys(scene.shots),
     move:sim.state.enemies.find(e=>e.regionalMove)?.regionalMove?.kind,
     hazard:sim.state.hazards[0]?.kind};
   });
   const theme=node.split('_')[0];
   expect(state.actors).toEqual(expect.arrayContaining(['skeleton','goblin','bat','brute'].map(role=>theme+'-'+role)));
   await page.screenshot({path:info.outputPath(node+'.png')});
   if(node==='swamp_2') {
    expect(state.shots).toContain('venom');
    expect(state.hazard).toBe('poison');
    await page.evaluate(()=>{ (window as unknown as Host).actApp.sim.state.player.x+=95; });
    await page.clock.runFor(1100);
    expect(await page.evaluate(()=>(window as unknown as Host).actApp.sim.state.hazards[0]?.fired)).toBe(true);
    await page.screenshot({path:info.outputPath('pool.png')});
   } else {
    expect(state.shots).toEqual([]);
    expect(state.move).toBe('rush');
   }
   expect(errors).toEqual([]);
  } finally { await page.close(); }
 });
}
