import { test, expect, type Page } from '@playwright/test';
import type { GameSimulation } from '../src/game/simulation';

type Fixture = Window & { game: { sim:GameSimulation } };
const tap = (p:Page, action:string) => p.locator('[data-action="'+action+'"]').first().tap();
async function back(p:Page) {
 await p.goBack();
 await expect.poll(()=>p.evaluate(()=>history.state?.everpathBack)).toBe('game');
}

test.describe('touch browser back',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:360,height:740}});

 test('offline credits expose boss attribution and license notices without leaving settings',async({page,context})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto('/');
  await tap(page,'settings');
  await context.setOffline(true);
  const credits = page.getByRole('button',{name:'제작진·라이선스'});
  await expect(credits).toBeInViewport();
  await credits.tap();
  const panel = page.locator('.credits-panel');
  for (const term of ['Admurin','Matthew Ashworth','https://creativecommons.org/licenses/by/4.0/','DENZI','Dungeon Crawl','Kenney']) {
   await expect(panel.getByText(term,{exact:false}).first()).toBeVisible();
  }
  for (const label of ['Phaser','Capacitor']) {
   const summary = panel.locator('summary').filter({hasText:label}).first();
   await summary.tap();
   await expect(panel.locator('details[open]')).toContainText('Permission is hereby granted');
   expect(await panel.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
   await back(page);
   await expect(panel.locator('details[open]')).toHaveCount(0);
  }
  await back(page);
  await expect(credits).toBeVisible();
  await credits.tap();
  await page.getByRole('button',{name:'뒤로',exact:true}).tap();
  await tap(page,'settings-back');
  await expect(page.locator('.title-version')).toBeVisible();
 });

 test('Android notices include the library versions and embedded third-party terms offline',async({page,context})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto('/');
  await tap(page,'settings');
  await context.setOffline(true);
  await tap(page,'credits');
  const panel=page.locator('.credits-list');
  for (const [title,terms] of [
   ['Android 라이브러리', ['androidx.webkit:webkit:', 'org.jetbrains.kotlin:kotlin-stdlib:', 'org.apache.cordova:framework:', 'com.google.guava:listenablefuture:']],
   ['Apache License', ['TERMS AND CONDITIONS','Grant of Patent License','END OF TERMS AND CONDITIONS']],
   ['Cordova · NOTICE', ['2015-2020 The Apache Software Foundation','This product includes software developed at']],
   ['Chromium', ['2012 The Chromium Authors','2025 The Chromium Authors','Google Inc.', 'Google LLC', 'Redistributions in binary form']],
   ['FileUtils', ['2017 Ivan Pusic', 'Permission is hereby granted']],
   ['ionfilesystem-android', ['2025 Ionic','Permission is hereby granted']]
  ] as const) {
   await panel.locator('summary').filter({hasText:title}).tap();
   const open=panel.locator('details[open]');
   for(const text of terms) await expect(open).toContainText(text);
   expect(await panel.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
   await back(page);
   await expect(open).toHaveCount(0);
  }
  await back(page);
  await expect(page.locator('.settings-panel')).toBeVisible();
 });

 test('reuses one entry, closes menus, allows cancel and confirmed exit',async({page})=>{
  await page.route('**/previous',route=>route.fulfill({contentType:'text/html',body:'<a href="/">Play</a>'}));
  await page.goto('/previous');
  await page.locator('a').tap();
  await page.locator('.title-version').waitFor();
  const length=await page.evaluate(()=>history.length);
  await page.reload();
  await tap(page,'embark');
  await tap(page,'worldmap');
  await back(page);
  await expect(page.locator('[data-action=start]')).toBeVisible();
  await back(page);
  await tap(page,'shop');
  await back(page);
  await tap(page,'settings');
  await tap(page,'history');
  await back(page);
  await expect(page.locator('[data-action=settings-back]').first()).toBeVisible();
  await back(page);
  await expect(page.locator('[data-action=embark]')).toBeVisible();
  let asked=false;
  page.once('dialog',async d=>{asked=d.type()==='confirm';await d.dismiss()});
  await back(page);
  expect(asked).toBe(true);
  await expect(page.locator('.title-version')).toBeVisible();
  expect(await page.evaluate(()=>history.length)).toBe(length);
  page.once('dialog',d=>d.accept());
  await page.goBack();
  await expect(page).toHaveURL(/\/previous$/);
 });

 test('system history pauses the same expedition and preserves choices, skill details and results',async({page})=>{
  // Expose the production App only inside this test page.
  await page.route('**/src/main.ts*',async route=>{
   const response=await route.fetch();
   const source=await response.text();
   await route.fulfill({response,body:source.replace('new App(root, store)', '(window.game = new App(root, store))')});
  });
  await page.clock.install();
  await page.goto('/');
  await tap(page,'embark');
  await tap(page,'start');
  await page.clock.runFor(750);
  const snapshot=()=>page.evaluate(()=>{
   const s=(window as unknown as Fixture).game.sim.state;
   return {id:s.runId,hp:s.player.hp,time:s.elapsed,level:s.level,skills:s.skills,weapon:s.weaponLevel,status:s.status};
  });
  const first=await snapshot();
  await back(page);
  const paused=await snapshot();
  expect(paused).toMatchObject({id:first.id,status:'paused',hp:first.hp});
  await page.clock.runFor(1500);
  expect(await snapshot()).toEqual(paused);
  await page.locator('.pause-skills summary').first().tap();
  await back(page);
  await expect(page.locator('.pause-skills details[open]')).toHaveCount(0);
  await tap(page,'settings');await back(page);
  expect(await snapshot()).toEqual(paused);
  await back(page);
  await page.clock.runFor(250);
  expect((await snapshot()).time).toBeGreaterThan(paused.time);
  await page.evaluate(()=>{const sim=(window as unknown as Fixture).game.sim;sim.gainXp(sim.state.xpNext)});
  await page.clock.runFor(100);
  const cards=page.locator('[data-action=upgrade]');
  await expect(cards).toHaveCount(3);
  const offered=await cards.allTextContents();
  await back(page);
  expect(await cards.allTextContents()).toEqual(offered);
  await tap(page,'upgrade-loadout');
  await page.locator('.pause-skills summary').first().tap();
  await back(page);
  await expect(page.locator('.upgrade-loadout')).toBeVisible();
  await back(page);
  expect(await cards.allTextContents()).toEqual(offered);
  await tap(page,'upgrade');
  await back(page);
  expect(await snapshot()).toMatchObject({id:first.id,status:'paused',level:2});
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('everpath.save.v1')??'{}').history??[])).toEqual([]);
  await back(page);
  await page.evaluate(()=>{(window as unknown as Fixture).game.sim.damagePlayer(1e6)});
  await page.clock.runFor(1500);
  await expect(page.locator('.result-actions')).toBeVisible();
  await back(page);
  await expect(page.locator('.title-version')).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('everpath.save.v1')!).history.length)).toBe(1);
 });
});

test('desktop leaves browser history alone',async({page})=>{
 await page.goto('/');
 await page.locator('.title-version').waitFor();
 expect(await page.evaluate(()=>history.state?.everpathBack)).toBeUndefined();
});
