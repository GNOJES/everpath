import { expect, test } from '@playwright/test';

test('fixed-branch crossroads, relic sanctuary, Act 2-3 biomes/bosses, checkpoint resume, and exploration map fit 320x568 mobile', async ({ browser }) => {
 const context = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
 const page = await context.newPage();
 const errors: string[] = [];
 page.on('pageerror', e => errors.push(e.message));

 try {
  await page.clock.install();
  await page.route('**/worldmap-e2e', route => route.fulfill({
   contentType: 'text/html',
   body: '<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.worldApp = new App(document.querySelector("#app"));</script>',
  }));

  await page.goto('/worldmap-e2e');
  await page.locator('[data-action="embark"]').tap();
  const selectOverflow = await page.locator('.menu-panel').evaluate(el => el.scrollHeight - el.clientHeight);
  expect(selectOverflow).toBeLessThanOrEqual(1);

  // Open Exploration Map from Hero Select and inspect 320x568 fit.
  await page.locator('[data-action="worldmap"]').tap();
  await expect(page.locator('.worldmap-panel')).toBeVisible();
  await expect(page.locator('.worldmap-node')).toHaveCount(6);
  const mapOverflow = await page.locator('.worldmap-panel').evaluate(el => el.scrollHeight - el.clientHeight);
  expect(mapOverflow).toBeLessThanOrEqual(1);
  await page.locator('[data-action="map-node"][data-node="swamp_2"]').tap();
  await expect(page.locator('.worldmap-detail')).toContainText('역병 군주 말라크');
  await page.screenshot({ path: 'test-results/worldmap-modal.png' });

  await page.locator('[data-action="worldmap-back"]').first().tap();
  await page.locator('[data-action="start"]').tap();
  await page.clock.runFor(200);

  // Trigger Act 1 boss defeat into Crossroads clearing.
  await page.evaluate(() => {
   const { sim } = (window as unknown as { worldApp: { sim: import('../src/game/simulation').GameSimulation } }).worldApp;
   sim.state.player.hp = 52;
   sim.state.elapsed = 602;
   const boss = sim.spawnEnemy('warden', 216, 170)!;
   sim.damageEnemy(boss, 1e9);
  });
  await page.clock.runFor(2800);
  await expect(page.locator('#campaign-goal')).toHaveText('갈림길 · 이동해 선택');
  await page.screenshot({ path: 'test-results/worldmap-crossroad.png' });

  // Dwell onto Left Gate (swamp_2) -> opens Act 2 Relic Sanctuary WITHOUT free heal beforehand.
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down('ArrowUp');
  await page.clock.runFor(3200);
  await expect(page.locator('.relic-panel')).toHaveCount(0);
  await page.clock.runFor(1600);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('ArrowUp');
  await expect(page.locator('.relic-panel')).toBeVisible();
  await expect(page.locator('.relic-status-bar')).toContainText('체력 52/');
  await page.screenshot({ path: 'test-results/worldmap-relic.png' });

  // Pick first relic -> resumes combat in swamp_2 + saves checkpoint.
  await page.locator('[data-action="relic"]').first().tap();
  await page.clock.runFor(150);
  await expect(page.locator('#hud-level')).toContainText('2막');

  // Verify terrain switched to terrain-swamp and Act 2 spider / Malak sprites render.
  const swampTextures = await page.evaluate(() => {
   const app = (window as unknown as { worldApp: { sim: import('../src/game/simulation').GameSimulation; scene: import('phaser').Scene & { ground: { texture: { key: string } } } } }).worldApp;
   app.sim.state.actElapsed = 149.98;
   app.sim.state.nextBoss = 150;
   app.sim.update(0.05);
   app.sim.state.actElapsed = 359.98;
   app.sim.update(0.05);
   for (const e of app.sim.state.enemies) e.entryTarget = undefined;
   return {
    ground: app.scene.ground.texture.key,
    bossStyles: app.sim.state.enemies.filter(e => e.bossStyle).map(e => e.bossStyle),
   };
  });
  await page.clock.runFor(200);
  await expect(page.locator('#campaign-goal')).toBeHidden();
  await expect(page.locator('#campaign-goal')).toBeEmpty();
  await expect(page.locator('#hud-time')).toHaveText('06:00');
  expect(swampTextures.ground).toBe('terrain-swamp');
  expect(swampTextures.bossStyles).toContain('spider');
  expect(swampTextures.bossStyles).toContain('malak');
  await page.screenshot({ path: 'test-results/worldmap-act2-swamp.png' });

  // Reload page and confirm [2막 이어하기 · 안개 늪지] appears and resumes Act 2.
  await page.reload();
  const resumeBtn = page.locator('[data-action="resume-checkpoint"]');
  await expect(resumeBtn).toBeVisible();
  await expect(resumeBtn).toContainText('2막 이어하기 · 안개 늪지');
  await resumeBtn.tap();
  await page.clock.runFor(200);
  await expect(page.locator('#hud-level')).toContainText('2막');

  // Switch cleanly via Crossroads to Act 3 caldera_3 (Ignis), defeat it, and verify Result + Map.
  await page.evaluate(() => {
   const { sim } = (window as unknown as { worldApp: { sim: import('../src/game/simulation').GameSimulation } }).worldApp;
   sim.state.actNode = 'canyon_2';
   sim.state.status = 'crossroad';
   sim.chooseCrossroad('caldera_3');
  });
  await page.clock.runFor(100);
  await page.locator('[data-action="relic"]').first().tap();
  await page.clock.runFor(150);

  const act3Ground = await page.evaluate(() => {
   const app = (window as unknown as { worldApp: { sim: import('../src/game/simulation').GameSimulation; scene: import('phaser').Scene & { ground: { texture: { key: string } } } } }).worldApp;
   app.sim.state.actElapsed = 359.98;
   app.sim.update(0.05);
   const boss = app.sim.state.enemies.find(e => e.kind === 'warden')!;
   boss.entryTarget = undefined;
   return { ground: app.scene.ground.texture.key, style: boss.bossStyle, title: boss.bossTitle };
  });
  await page.clock.runFor(150);
  await expect(page.locator('#campaign-goal')).toBeHidden();
  await expect(page.locator('#hud-time')).toHaveText('06:00');
  expect(act3Ground).toEqual({ ground: 'terrain-caldera', style: 'ignis', title: '잿빛 군주 이그니스' });
  await page.screenshot({ path: 'test-results/worldmap-act3-dragon.png' });

  await page.evaluate(() => {
   const { sim } = (window as unknown as { worldApp: { sim: import('../src/game/simulation').GameSimulation } }).worldApp;
   const boss = sim.state.enemies.find(e => e.kind === 'warden')!;
   sim.damageEnemy(boss, 1e9);
  });
  await page.clock.runFor(1850);
  await expect(page.locator('.result-panel')).toBeVisible();
  await expect(page.locator('.result-panel')).toContainText('세계 분기 완주');
  await expect(page.locator('.result-route')).toContainText('안개 늪지 → 화염 제단');
  const resultOverflow = await page.locator('.result-panel').evaluate(el => el.scrollHeight - el.clientHeight);
  expect(resultOverflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: 'test-results/worldmap-result.png' });

  expect(errors).toEqual([]);
 } finally {
  await context.close();
 }
});

for (const [theme, role, action] of [
 ['swamp','bat','leap'], ['canyon','bat','burrow'], ['ruins','skeleton','volley'],
 ['citadel','brute','roots'], ['caldera','goblin','rush'],
] as const) {
 test(`Region ${theme} switches the whole roster, destination tell and score`, async ({ browser }) => {
  const page = await browser.newPage({ viewport: {width: 360, height: 740}, isMobile: true, hasTouch: true });
  try {
   await page.clock.install();
   await page.route('**/region-e2e', route => route.fulfill({
    contentType: 'text/html',
    body: '<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.worldApp = new App(document.querySelector("#app"));</script>',
   }));
   await page.goto('/region-e2e');
   await page.locator('[data-action="embark"]').tap();
   await page.locator('[data-action="start"]').tap();
   await page.clock.runFor(200);
   await page.evaluate(theme => {
    const {sim} = (window as unknown as {worldApp:{sim:import('../src/game/simulation').GameSimulation}}).worldApp;
    sim.state.elapsed = 605;
    sim.state.status = 'crossroad';
    sim.chooseCrossroad(theme === 'swamp' || theme === 'ruins' ? 'swamp_2' : 'canyon_2');
    if (theme !== 'swamp' && theme !== 'canyon') {
     sim.chooseRelic(sim.state.relicChoices[0].id);
     sim.state.status = 'crossroad';
     sim.chooseCrossroad(`${theme}_3`);
    }
   }, theme);
   await page.clock.runFor(100);
   await page.locator('[data-action="relic"]').first().tap();
   const roles = (['brute','skeleton','shaman','goblin','bat'] as const).filter(kind=>theme!=='canyon'||kind!=='shaman');
   await page.evaluate(({role,roles}) => {
    const {sim} = (window as unknown as {worldApp:{sim:import('../src/game/simulation').GameSimulation}}).worldApp;
    let i = 0;
    for (const kind of roles) {
     const special = kind === role;
     const enemy = sim.spawnEnemy(kind, special ? 216 : 76+i++*94, special ? (kind === 'brute' ? 414 : 303) : 195)!;
     if (special) { enemy.timer = 0; enemy.hp = enemy.maxHp = 500; }
    }
   }, {role,roles});
   await page.clock.runFor(650);
   const visual = await page.evaluate(() => {
    const {scene,sim} = (window as unknown as {worldApp:{
     sim:import('../src/game/simulation').GameSimulation;
     scene:{audio:{track:string};actors:{images:{texture:{key:string}}[]};ground:{texture:{key:string}}}
    }}).worldApp;
    return { terrain:scene.ground.texture.key, track:scene.audio.track, actors:scene.actors.images.map(im=>im.texture.key),
     action:sim.state.enemies.find(e=>e.regionalMove)?.regionalMove?.kind };
   });
   expect(visual.terrain).toBe('terrain-'+theme);
   expect(visual.track).toBe(theme);
   expect(visual.actors).toEqual(expect.arrayContaining(roles.map(role=>theme+'-'+role)));
   expect(visual.action).toBe(action);
   await page.screenshot({path:'test-results/region-'+theme+'.png'});
  } finally { await page.close(); }
 });
}

for (const [theme, exit] of [['forest','right'],['swamp','back'],['canyon','left']] as const) {
 test(`Walk through the ${theme} junction by touch to ${exit}`, async ({browser}) => {
  const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try {
   await page.clock.install();
   await page.route('**/junction',route=>route.fulfill({contentType:'text/html',
    body:'<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css";import {App} from "/src/ui/app.ts";window.app=new App(document.querySelector("#app"));</script>'}));
   await page.goto('/junction');
   await page.locator('[data-action="embark"]').tap();
   await page.locator('[data-action="start"]').tap();
   await page.clock.runFor(200);
   await page.evaluate(theme=>{
    const {sim}=(window as unknown as {app:{sim:import('../src/game/simulation').GameSimulation}}).app;
    const s=sim.state;
    if (theme !== 'forest') {
     s.status='crossroad';
     sim.chooseCrossroad(theme === 'swamp' ? 'swamp_2' : 'canyon_2');
     sim.chooseRelic(s.relicChoices[0].id);
    }
    s.elapsed=s.act===1 ? 613 : 986;
    s.actElapsed=s.actDuration+10;
    s.scroll=42*s.elapsed;
    s.player.x=358;
    s.player.y=604;
    sim.damageEnemy(sim.spawnEnemy('warden',216,160)!,1e9);
   },theme);
   await page.clock.runFor(1760);
   await page.screenshot({path:`test-results/fork-${theme}-arrival.png`});
   await page.clock.runFor(1050);
   await page.screenshot({path:`test-results/fork-${theme}.png`});
   const state=()=>page.evaluate(()=>{
    const {sim,scene}=(window as unknown as {app:{sim:import('../src/game/simulation').GameSimulation;
     scene:{junction:{y:number;texture:{key:string}},crossroadLabels:{text:string}[]}}}).app;
    return {y:scene.junction.y,key:scene.junction.texture.key,labels:scene.crossroadLabels.map(l=>l.text),
     actNode:sim.state.actNode,status:sim.state.status};
   });
   expect(await state()).toMatchObject({y:0,key:'junction-'+theme,status:'crossroad',labels:
    theme==='forest'?['안개 늪지','가시 협곡','귀환 정산']:theme==='swamp'?['달빛 유적','뿌리 성채','귀환 정산']:['뿌리 성채','화염 제단','귀환 정산']});
   const client=await page.context().newCDPSession(page);
   await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:194,y:480}]});
   await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:exit==='back'?194:exit==='right'?228:160,y:exit==='back'?550:400}]});
   await page.clock.runFor(2650);
   expect((await state()).status).toBe('crossroad');
   await page.clock.runFor(1600);
   await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   if (exit==='back') {
    await page.clock.runFor(1800);
    await expect(page.locator('.result-panel')).toBeVisible();
   } else {
    expect(await state()).toMatchObject({status:'relic',actNode:exit==='right'?'canyon_2':'citadel_3'});
    await expect(page.locator('.relic-panel')).toBeVisible();
   }
  } finally {await page.close();}
 });
}
