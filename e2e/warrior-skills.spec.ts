import { expect, test } from '@playwright/test';
import type { GameSimulation } from '../src/game/simulation';

test('warrior mastery shows three separate sweeps and an interrupting shockwave', async ({browser}, info) => {
 const page = await browser.newPage({viewport:{width:360,height:720},isMobile:true,hasTouch:true});
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 try {
  await page.clock.install();
  await page.route('**/warrior-skills',route=>route.fulfill({contentType:'text/html',
   body:'<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.app=new App(document.querySelector("#app"));</script>'}));
  for (const skill of ['whirl','quake'] as const) {
   await page.goto('/warrior-skills');
   await page.locator('[data-action="embark"]').tap();
   await page.locator('[data-action="start"]').tap();
   await page.clock.runFor(300);
   await page.evaluate(id=>{
    const {sim}=(window as unknown as {app:{sim:GameSimulation}}).app;
    Object.assign(sim,{attackTimer:999,spawnTimer:999});
    const s=sim.state;
    s.enemies=[]; s.effects=[]; s.skills[id]=4; s.player.y=385;
    for (const [x,y] of [[0,-62],[-72,-85],[70,-78],[96,8],[-115,-8],[48,100],[-60,85]]) {
     const e=sim.spawnEnemy('brute',s.player.x+x,s.player.y+y)!;
     e.speed=0; e.hp=e.maxHp=500;
    }
   },skill);
   for (const [index,ms] of (skill==='whirl' ? [110,160,160] : [180,280]).entries()) {
    await page.clock.runFor(ms);
    const state=await page.evaluate(id=>{
     const {sim}=(window as unknown as {app:{sim:GameSimulation}}).app;
     return {effects:sim.state.effects.filter(e=>e.kind===id).map(e=>e.cut??0),
      stunned:sim.state.enemies.filter(e=>(e.stunnedUntil??0)>sim.state.elapsed).length};
    },skill);
    expect(state.effects).toContain(skill==='whirl' ? index+1 : 0);
    expect(state.stunned).toBe(skill==='whirl' ? 0 : 7);
    await page.screenshot({path:info.outputPath(skill+'-'+(index+1)+'.png')});
   }
  }
  expect(errors).toEqual([]);
 } finally { await page.close(); }
});
