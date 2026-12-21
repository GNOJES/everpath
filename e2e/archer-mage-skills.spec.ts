import { expect, test } from '@playwright/test';
import type { GameSimulation } from '../src/game/simulation';

type GameWindow = Window & { app: { sim: GameSimulation } };

for (const hero of ['archer','mage'] as const) test(hero + ' renders new skills during mobile combat', async ({browser}, info) => {
 const page = await browser.newPage({viewport:{width:360,height:720},isMobile:true,hasTouch:true});
 const errors: string[] = [];
 page.on('pageerror', e => errors.push(e.message));
 try {
  await page.clock.install();
  await page.route('**/skill-preview', route => route.fulfill({contentType:'text/html',
   body:'<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.app=new App(document.querySelector("#app"));</script>'}));
  await page.goto('/skill-preview');
  await page.locator('[data-action="embark"]').tap();
  await page.locator('[data-hero="'+hero+'"]').tap();
  await page.locator('[data-action="start"]').tap();
  await page.clock.runFor(300);
  await page.evaluate(hero => {
   const { sim } = (window as unknown as GameWindow).app;
   const s = sim.state;
   Object.assign(sim,{attackTimer:hero==='mage'?999:0,spawnTimer:999});
   s.enemies=[]; s.effects=[]; s.projectiles=[]; s.player.y=560; s.xpNext=9999;
   s.skills=hero==='archer'?{pierce:4,forkShot:4}:{chain:4,fire:4,duskSeal:4};
   const targets=hero==='archer' ? [[0,310,3000],[0,100,500]]
    : [[0,310,3000],[0,55,600],[-48,145,10],[42,170,14],[-12,226,18]];
   for (const [dx,dy,hp] of targets) {
    const e=sim.spawnEnemy('brute',s.player.x+dx,s.player.y-dy)!;
    e.speed=0; e.hp=e.maxHp=hp;
   }
  },hero);
  for (const [index,ms] of (hero==='archer'?[360,360,520]:[210,950,980]).entries()) {
   await page.clock.runFor(ms);
   const state=await page.evaluate(() => {
    const s=(window as unknown as GameWindow).app.sim.state;
    return {chilled:s.enemies.some(e=>(e.chilledUntil??0)>s.elapsed), linked:!!s.moonString,
     marked:s.enemies.some(e=>!!e.brand), kills:s.kills, targetHp:s.enemies[0]?.hp};
   });
   if (hero==='archer' && index===0) expect(state).toMatchObject({linked:true,chilled:true});
   if (hero==='mage' && index===1) expect(state).toMatchObject({marked:true,kills:3});
   if (index===2) expect(state.targetHp).toBeLessThan(hero==='archer'?2900:2800);
   await page.screenshot({path:info.outputPath(hero+'-'+index+'.png')});
  }
  expect(errors).toEqual([]);
 } finally { await page.close(); }
});
