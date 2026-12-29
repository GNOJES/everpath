import { test, expect } from '@playwright/test';
import type { GameSimulation } from '../src/game/simulation';
import type { HeroId, RunState, SkillId } from '../src/game/types';

type Fixture = Window & { reportApp: {
 game: { loop: { sleep(): void } }; sim: GameSimulation; hero: HeroId; startRun(): void;
 onFrame(s: RunState, elapsed: number): void; handleWebBack(): boolean;
} };
const builds: Record<HeroId,SkillId[]> = {
 warrior:['whirl','bash','blade','quake','shield'],
 archer:['rain','pierce','blastArrow','ricochet','windWard'],
 mage:['fire','meteor','runeCross','prism','frost'],
};
for (const hero of Object.keys(builds) as HeroId[]) {
 test(hero+' shows a mobile battle report and reopens it from history', async ({page},info) => {
  await page.setViewportSize(hero==='archer' ? {width:390,height:844} : {width:320,height:568});
  await page.route('**/combat-report-test',route=>route.fulfill({contentType:'text/html',body:`
   <meta name="viewport" content="width=device-width"><div id="app"></div>
   <script type="module">import '/src/style.css'; import {App} from '/src/ui/app.ts';
    window.reportApp=new App(document.querySelector('#app'));</script>`}));
  await page.goto('/combat-report-test');
  await page.locator('[data-action=embark]').waitFor();
  const total=await page.evaluate(({hero,skills})=>{
   const app=(window as unknown as Fixture).reportApp;
   app.game.loop.sleep();
   app.hero=hero;
   app.startRun();
   const sim=app.sim, s=sim.state;
   for(const id of skills) {
    s.status='upgrade';
    s.choices=[{id:'skill:'+id} as RunState['choices'][number]];
    sim.chooseUpgrade('skill:'+id);
    s.skills[id]=4;
   }
   s.evolved=true; s.weaponLevel=5;
   s.passives={speed:1,power:3,haste:2,vitality:1};
   s.timeStopRemaining=2;
   sim.gainXp=()=>{};
   Object.assign(sim,{spawnTimer:Infinity});
   for(let i=0;i<40;i++)sim.spawnEnemy('brute',s.player.x-30+15*(i%5),s.player.y-32-Math.floor(i/5)*24);
   for(let i=0;i<300;i++)sim.update(1/30);
   s.timeStopRemaining=0;
   for(const cause of ['ground','charge','slam','contact','projectile'] as const){
    s.player.shield=0; s.player.invincible=0;
    sim.damagePlayer(cause==='projectile'?1e6:4,cause,s.player,false,{kind:'skeleton'});
   }
   app.onFrame(s,2);
   return s.kills;
  },{hero,skills:builds[hero]});
  expect(total).toBeGreaterThan(0);
  const open=page.getByRole('button',{name:'전투 통계'});
  await expect(open).toBeVisible();
  await page.screenshot({path:info.outputPath('result.png')});
  await open.click();
  const detail=page.getByRole('region',{name:'전투 통계'});
  await expect(detail.locator('[data-attack]')).toHaveCount(5);
  for(const id of ['weapon',...builds[hero].slice(0,4)])await expect(detail.locator('[data-attack='+id+']')).toBeVisible();
  await expect(detail).toContainText('해골 궁수 · 투사체');
  await expect(detail).toContainText('사망 원인');
  await expect(detail).toContainText('회중시계 사용 시간 2초');
  const rows=await detail.locator('.report-attack').allTextContents();
  const kills=await detail.locator('.report-attack b:last-of-type').allTextContents();
  expect(kills.reduce((n,k)=>n+Number(k),0)).toBe(total);
  const fits=()=>detail.evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
  await page.screenshot({path:info.outputPath('attack.png')});
  expect(await fits()).toEqual([0,0]);
  await detail.getByText('피격 분석').click();
  await expect(detail.locator('.report-cause')).toHaveCount(5);
  await expect(detail.locator('.report-hit')).toHaveCount(3);
  await page.screenshot({path:info.outputPath('defense.png')});
  expect(await fits()).toEqual([0,0]);
  await page.evaluate(()=>(window as unknown as Fixture).reportApp.handleWebBack());
  await expect(detail).toHaveCount(0);
  await page.reload();
  await page.locator('[data-action=settings]').first().click();
  await page.locator('[data-action=history]').first().click();
  await page.locator('.history-record summary').first().click();
  await open.click();
  await expect(detail.locator('.report-attack')).toHaveText(rows);
  await detail.getByRole('button',{name:'통계 닫기'}).click();
  await expect(open).toBeVisible();
 });
}
