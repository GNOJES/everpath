import { test,expect } from '@playwright/test';
test('growth refund requires confirmation, preserves records, persists and can be rebuilt on a small phone',async({browser})=>{
 const context=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true});const page=await context.newPage();
 // Menu transaction fixture, not a balance/playtime trial.
 await page.addInitScript(()=>{if(!localStorage.getItem('campaign.fixture')){localStorage.setItem('everpath.save.v1',JSON.stringify({version:1,gold:1000,bestTime:123,upgrades:{attack:2,hp:1,speed:0,gold:0},settledRuns:['preserve-me']}));localStorage.setItem('campaign.fixture','true');}});
 await page.goto('/');await page.locator('[data-action="shop"]').click();const before=await page.locator('.gold-wallet strong').textContent();
 await page.locator('[data-action="refund-preview"]').click();await expect(page.locator('[data-action="refund-confirm"]')).toContainText('43 골드');
 await page.locator('[data-action="refund-cancel"]').click();await expect(page.locator('.gold-wallet strong')).toHaveText(before!);
 await page.locator('[data-action="refund-preview"]').click();await page.locator('[data-action="refund-confirm"]').click();await expect(page.locator('.gold-wallet strong')).toContainText('1,043');
 await expect(page.locator('[data-action="refund-preview"]')).toBeDisabled();await page.locator('[data-action="buy"][data-id="attack"]').click();await expect(page.locator('.shop-item').first()).toContainText('+6%');
 await page.reload();await page.locator('[data-action="shop"]').click();await expect(page.locator('.gold-wallet strong')).toContainText('943');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('everpath.save.v1')!));expect(saved.bestTime).toBe(123);expect(saved.settledRuns).toContain('preserve-me');expect(saved.invested).toBe(100);
 await page.locator('[data-action="buy"][data-id="gold"]').click();await expect(page.locator('.shop-item').filter({has:page.locator('[data-action=buy][data-id=gold]')})).toContainText('+2.5%');
 await page.screenshot({path:'test-results/campaign-refund-small.png'});await context.close();
});
test('first objective and locked challenges are visible before a normal run',async({page})=>{
 await page.goto('/');await page.locator('[data-action="embark"]').click();await expect(page.locator('.hero-clear-record')).toContainText('무기 진화');await expect(page.locator('[data-rank="1"]')).toBeDisabled();await page.locator('[data-action="start"]').click();
 await expect(page.locator('#campaign-goal')).toBeHidden();await expect(page.locator('#hud')).toBeVisible();
});

test('common menus fit one small screen and refund buttons work without a reset', async ({ browser }) => {
 const context = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
 try {
  const page = await context.newPage();
  const headerSizes = () => page.locator('.modal-topbar').evaluate(el => Array.from(el.querySelectorAll(':scope > span'), item => getComputedStyle(item).fontSize));
  const noScroll = async () => {
   const overflow = await page.locator('.menu-panel').evaluate(panel => ({
    panel: panel.scrollHeight - panel.clientHeight,
    page: document.documentElement.scrollHeight - innerHeight,
   }));
   expect(overflow.panel).toBeLessThanOrEqual(1);
   expect(overflow.page).toBeLessThanOrEqual(1);
  };
  await page.addInitScript(() => localStorage.setItem('everpath.save.v1', JSON.stringify({ version:1, progressionEconomy:2, gold:100 })));
  await page.goto('/');
  await page.getByRole('button', {name:'설정', exact:true}).tap();
  const sizes = await headerSizes();
  await expect(page.locator('.backup-controls, [data-action="diagnostics"]')).toHaveCount(0);
  await page.locator('[data-action="history"]').tap();
  expect(await headerSizes()).toEqual(sizes);
  await page.locator('[data-action="history-back"]').first().tap();
  await noScroll();
  await page.getByRole('button', {name:'설정 완료'}).tap();
  await page.getByRole('button', {name:'영웅 강화'}).tap();
  expect(await headerSizes()).toEqual(sizes);
  const shopPortrait = await page.locator('.shop-hero img').evaluate(async (image: HTMLImageElement) => {
   await image.decode();
   return { src: image.src, height: image.naturalHeight };
  });
  expect(shopPortrait.height).toBeGreaterThan(0);
  await noScroll();
  await page.locator('[data-action="buy"][data-id="attack"]').tap();
  await expect(page.locator('.gold-wallet strong')).toHaveText('0');
  const attack = page.locator('.shop-item').filter({has:page.locator('[data-action=buy][data-id=attack]')});
  await expect(attack.locator('.shop-rank strong')).toHaveText('1');
  await expect(attack.locator('.shop-bonus')).toHaveText('+6%');
  await expect(attack.getByRole('meter')).toHaveAttribute('aria-valuenow', '1');
  await noScroll();
  await page.screenshot({path:'test-results/shop-ranks-mobile.png'});
  await page.getByRole('button', {name:'공격력 한 단계 낮추기 · 100 골드 환불'}).tap();
  await expect(page.locator('.gold-wallet strong')).toHaveText('100');
  await expect(page.locator('[data-action="downgrade"][data-id="attack"]')).toBeDisabled();
  await page.getByRole('button', {name:'원정 준비로 돌아가기'}).tap();
  await page.getByRole('button', {name:'모험 시작'}).tap();
  expect(await headerSizes()).toEqual(sizes);
  await expect(page.locator('[data-hero="warrior"] img')).toHaveAttribute('src', shopPortrait.src);
  for (const hero of ['warrior', 'archer', 'mage']) {
   await page.locator(`[data-hero="${hero}"]`).tap();
   await noScroll();
  }
 } finally { await context.close(); }
});

test('buys three watch charges and uses a touch charge that refills next run', async ({ browser }) => {
 const context = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
 try {
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem('everpath.save.v1', JSON.stringify({version:1, progressionEconomy:2, gold:1100})));
  await page.goto('/');
  const watch = page.locator('.time-stop-button');
  const frozen = page.locator('#time-stop-fx');
  const start = async () => {
   await page.getByRole('button', {name:'모험 시작'}).tap();
   await page.getByRole('button', {name:'숲으로 떠나기'}).tap();
  };
  const returnToTitle = async () => {
   await page.getByRole('button', {name:'일시정지', exact:true}).tap();
   await page.getByRole('button', {name:'원정 마치고 타이틀로'}).tap();
  };
  await start();
  await expect(watch).toHaveText('0');
  await expect(watch).toBeDisabled();
  await returnToTitle();
  await page.getByRole('button', {name:'영웅 강화'}).tap();
  const buy = page.locator('[data-action="buy"][data-id="timeStop"]');
  for (let i = 0; i < 3; i++) await buy.tap();
  await expect(buy).toBeDisabled();
  await expect(page.locator('.gold-wallet strong')).toHaveText('100');
  await page.getByRole('button', {name:'원정 준비로 돌아가기'}).tap();
  await start();
  await expect(watch).toHaveText('3');
  await watch.tap();
  await expect(frozen).toBeVisible();
  await expect(watch).toHaveText('2');
  await expect(watch).toBeDisabled();
  await expect(frozen).toBeHidden();
  await expect(watch).toBeEnabled();
  await returnToTitle();
  await start();
  await expect(watch).toHaveText('3');
 } finally { await context.close(); }
});

test('skill upgrades fit a short phone and remain legible while pressed', async ({ page }) => {
 await page.setViewportSize({width:320,height:480});
 await page.route('**/skill-choice-test', route => route.fulfill({
  contentType:'text/html',
  body:'<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.skillTest = new App(document.querySelector("#app"));</script>',
 }));
 await page.goto('/skill-choice-test');
 await page.getByRole('button', {name:'모험 시작'}).click();
 const header = page.locator('.screen-select .modal-topbar');
 expect(await header.getByText('영웅 선택').evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
 expect(await header.locator('.purse').evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(17);
 const emblems = new Set<string>();
 for (const hero of ['mage','archer','warrior']) {
  await page.locator(`[data-hero="${hero}"]`).click();
  const drawings = await page.locator('.starting-skills .skill-emblem').evaluateAll(icons => icons.map(svg => svg.innerHTML));
  expect(drawings).toHaveLength(8);
  drawings.forEach(drawing => emblems.add(drawing));
 }
 expect(emblems.size).toBe(24);
 const portraits = await page.locator('.hero-card img').evaluateAll(async elements => {
  const images = elements as HTMLImageElement[];
  await Promise.all(images.map(image => image.decode()));
  return images.map(image => ({src:image.src, height:image.naturalHeight}));
 });
 expect(new Set(portraits.map(portrait => portrait.src)).size).toBe(3);
 expect(portraits.every(portrait => portrait.height > 0)).toBe(true);
 await page.getByRole('button', {name:'숲으로 떠나기'}).click();
 await page.evaluate(async () => {
  const {sim} = (window as unknown as {skillTest:{sim:import('../src/game/simulation').GameSimulation}}).skillTest;
  const {availableUpgrades} = await import('../src/game/progression');
  sim.state.skills.shield = 1;
  sim.state.skills.bash = 1;
  sim.state.choices = availableUpgrades(sim.state).filter(choice => ['weapon','skill:whirl','skill:shield'].includes(choice.id));
  sim.state.status = 'upgrade';
 });
 const panel = page.locator('.upgrade-panel');
 await expect(panel.locator('.upgrade-card')).toHaveCount(3);
 await expect(panel.locator('.upgrade-heading img')).toHaveAttribute('src', portraits[0].src);
 await expect(panel.locator('.upgrade-heading')).not.toContainText('공격기');
 const weapon = panel.locator('[data-id="weapon"]');
 await expect(weapon.locator('.upgrade-numbers')).toHaveText('적마다 피해 17.8 → 20.11');
 await expect(panel.locator('[data-id="skill:whirl"] .upgrade-numbers')).toHaveText('3타 합계 23.92');
 await expect(panel.locator('[data-id="skill:shield"] .upgrade-numbers')).toHaveText('재충전 40초 → 30초');
 await expect(weapon.locator('.upgrade-badge')).toHaveText('기본무기');
 await expect(weapon.locator('.upgrade-transition')).toHaveText('1 → 2');
 const whirl = panel.locator('[data-id="skill:whirl"]');
 await expect(whirl.locator('.upgrade-badge')).toHaveText('새 습득');
 await expect(whirl.locator('.upgrade-transition')).toHaveText('Lv.1');
 const shield = panel.locator('[data-id="skill:shield"]');
 await expect(shield.locator('.upgrade-badge')).toHaveText('보유 강화');
 await expect(shield.locator('.upgrade-transition')).toHaveText('1 → 2');
 await expect(shield.locator('.upgrade-levels > i')).toHaveClass(['lit','next','']);
 await expect(shield.locator('.upgrade-levels > .next')).toHaveCSS('animation-name','upgrade-rank-pulse');
 await page.emulateMedia({reducedMotion:'reduce'});
 await expect(shield.locator('.upgrade-levels > .next')).toHaveCSS('animation-name','none');
 const size = await panel.evaluate(el => ({
  panel:el.scrollHeight - el.clientHeight,
  page:document.documentElement.scrollHeight - innerHeight,
 }));
 expect(size.panel).toBeLessThanOrEqual(1);
 expect(size.page).toBeLessThanOrEqual(1);
 const shieldIcon = await shield.locator('.skill-emblem').innerHTML();
 const bounds = (await shield.boundingBox())!;
 await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
 await page.mouse.down();
 try {
  const palette = await shield.evaluate(button => ({
   background:getComputedStyle(button).backgroundColor,
   title:getComputedStyle(button.querySelector('.upgrade-name')!).color,
   description:getComputedStyle(button.querySelector('.upgrade-description')!).color,
  }));
  const luminance = (color: string) => {
   const values = color.match(/[\d.]+/g)!.slice(0,3).map(value => Number(value) / 255);
   return values.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [.2126,.7152,.0722][index],0);
  };
  for (const text of [palette.title,palette.description]) {
   const values = [luminance(text),luminance(palette.background)].sort((a,b) => a-b);
   expect((values[1] + .05) / (values[0] + .05)).toBeGreaterThanOrEqual(4.5);
  }
  await page.screenshot({path:'test-results/skill-upgrade-pressed-small.png'});
 } finally { await page.mouse.up(); }
 await page.getByRole('button', {name:'일시정지',exact:true}).click();
 await expect(page.getByRole('heading', {name:'습득한 스킬'})).toBeVisible();
 await expect(page.locator('.pause-skills')).toContainText('방패 밀치기');
 await expect(page.locator('.pause-skills')).toContainText('수호의 방패');
 await expect(page.locator('.pause-objective')).toHaveCount(0);
 const details = page.locator('.pause-skills details');
 const defence = details.filter({ hasText: '수호의 방패' });
 const bash = details.filter({ hasText: '방패 밀치기' });
 expect(await defence.locator('summary .skill-emblem').innerHTML()).toBe(shieldIcon);
 expect(await bash.locator('summary .skill-emblem').innerHTML()).not.toBe(shieldIcon);
 await expect(defence.locator('summary small')).toHaveText('재충전 30초');
 await defence.locator('summary').click();
 await expect(defence).toHaveAttribute('open', '');
 await expect(defence.locator('.pause-skill-values')).toContainText('30초');
 await bash.locator('summary').click();
 await expect(defence).not.toHaveAttribute('open', '');
 await expect(bash.locator('.pause-skill-values')).toContainText('300');
 await expect(page.locator('#hud .loadout')).toHaveCount(0);
 const fast = page.getByRole('button', {name:'2배속',exact:true});
 await expect(fast).toHaveAttribute('aria-pressed','false');
 await fast.click();
 await expect(fast).toHaveAttribute('aria-pressed','true');
 await expect(page.getByRole('heading', {name:'일시정지'})).toBeVisible();
 await page.getByRole('button', {name:'모험 계속하기'}).click();
 await page.getByRole('button', {name:'일시정지',exact:true}).click();
 await expect(fast).toHaveAttribute('aria-pressed','true');
 const normal = page.getByRole('button', {name:'1배속',exact:true});
 await normal.click();
 await expect(normal).toHaveAttribute('aria-pressed','true');
 expect(await page.locator('.pause-panel').evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.getByRole('button', {name:'모험 계속하기'}).click();
 await page.evaluate(() => {
  const {sim} = (window as unknown as {skillTest:{sim:import('../src/game/simulation').GameSimulation}}).skillTest;
  // The earlier fixture gave out cards without enqueuing a level-up.
  Object.assign(sim, {pendingChoices:0});
  sim.state.level = 19;
  sim.state.weaponLevel = 5;
  sim.state.passives.power = 3;
  sim.gainXp(sim.state.xpNext);
 });
 const evolution = panel.locator('[data-upgrade-kind="evolve"]');
 await expect(evolution).toBeVisible();
 await expect(evolution.locator('.upgrade-badge')).toHaveText('진화');
 expect(await evolution.evaluate(el=>getComputedStyle(el,'::before').animationName)).toBe('upgrade-evolution-shine');
 await page.emulateMedia({reducedMotion:'reduce'});
 expect(await evolution.evaluate(el=>getComputedStyle(el,'::before').animationName)).toBe('none');
 expect(await panel.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1);

 await evolution.click();
 await expect(panel).toHaveCount(0);
 await page.evaluate(async () => {
  const {sim} = (window as unknown as {skillTest:{sim:import('../src/game/simulation').GameSimulation}}).skillTest;
  const {availableUpgrades} = await import('../src/game/progression');
  sim.state.passives.vitality = 4;
  sim.gainXp(sim.state.xpNext);
  sim.state.choices = availableUpgrades(sim.state).filter(c => ['passive:power','passive:haste','passive:vitality'].includes(c.id));
 });
 await expect(panel.locator('[data-id="passive:power"] .upgrade-numbers')).toHaveText('원정 공격 피해 +18% → +24%');
 await expect(panel.locator('[data-id="passive:haste"] .upgrade-numbers')).toHaveText('원정 공격 가속 +6%');
 await expect(panel.locator('[data-id="passive:vitality"] .upgrade-numbers')).toHaveText('최대·현재 체력 +30 · 2 → 1초마다 1 HP 회복');
 await expect(panel).not.toContainText(/방패 밀치기|여명의 성검|수호의 방패/);
 expect(await panel.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1);
});

test('pause loadout opens on touch and keeps resume in reach on a short phone', async ({ browser }, testInfo) => {
 const context = await browser.newContext({ viewport: { width: 320, height: 480 }, isMobile: true, hasTouch: true });
 try {
  const page = await context.newPage();
  await page.route('**/pause-loadout-test', route => route.fulfill({
   contentType: 'text/html',
   body: '<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.skillTest = new App(document.querySelector("#app"));</script>',
  }));
  await page.goto('/pause-loadout-test');
  await page.getByRole('button', { name: '모험 시작' }).tap();
  await page.locator('[data-hero="mage"]').tap();
  await page.getByRole('button', { name: '숲으로 떠나기' }).tap();
  const time = await page.evaluate(() => {
   const { sim } = (window as unknown as { skillTest: { sim: import('../src/game/simulation').GameSimulation } }).skillTest;
   Object.assign(sim.state, {
    elapsed: 620, finalSpawned: true, evolved: true, weaponLevel: 5, level: 22,
    relics: ['chronos_sand'], timeStopCharges: 1,
    skills: { chain: 4, fire: 3, frost: 4, meteor: 3, gravity: 4, prism: 4, runeCross: 4 },
    passives: { power: 2, haste: 2, vitality: 1, speed: 3 },
   });
   sim.pause();
   return sim.state.elapsed;
  });
  const panel = page.getByRole('region', { name: '일시정지' });
  await expect(panel.locator('.pause-objective')).toContainText('모르바 격파');
  await expect(panel.locator('.pause-run-summary')).toContainText('회중시계 1회');
  // Final encounters no longer have a countdown.
  await expect(panel.locator('.pause-objective')).not.toContainText(/\d+:\d{2}/);
  await expect(panel.locator('.pause-skills details')).toHaveCount(12);
  await page.screenshot({ path: testInfo.outputPath('pause-overview-mobile.png') });
  await expect(panel.locator('[data-action="diagnostics"]')).toHaveCount(0);
  await expect(panel).not.toContainText('이름을 눌러');
  expect(await page.locator('.hud-loadout').evaluate(el =>
   el.getBoundingClientRect().bottom <= document.querySelector('.hud-vitals')!.getBoundingClientRect().top)).toBe(true);
  const weapon = panel.locator('summary').filter({ hasText: '천체의 지팡이' });
  await weapon.tap();
  await expect(weapon.locator('..').locator('.pause-skill-values')).toContainText('첫 명중 피해 42.03');
  const lightning = panel.locator('summary').filter({ hasText: '집중 낙뢰' });
  await lightning.tap();
  await expect(lightning.locator('..').locator('.pause-skill-values')).toContainText('사거리 88');
  await expect(lightning.locator('..')).not.toContainText('처치 시');
  const aura = panel.locator('summary').filter({ hasText: '냉기 오라' });
  await aura.tap();
  await expect(aura.locator('..').locator('.pause-skill-values')).toContainText('중간보스 감속 35%');
  await expect(aura.locator('..').getByText('중간보스 감속 35%')).toBeInViewport({ ratio: 1 });
  await expect(weapon.locator('..')).not.toHaveAttribute('open', '');
  await page.screenshot({ path: testInfo.outputPath('pause-loadout-mobile.png') });
  const last = panel.locator('summary').filter({ hasText: '가벼운 발걸음' });
  await last.tap();
  await expect(last.locator('..').locator('.pause-skill-values')).toContainText('기본 이동 속도 기준 +45%');
  await expect(last.locator('..').locator('.pause-skill-values')).toContainText('회피율 15%');
  const layout = await panel.evaluate(el => ({
   pageScroll: document.documentElement.scrollHeight - innerHeight,
   panelScroll: el.scrollHeight - el.clientHeight,
   bodyScroll: el.querySelector('.pause-body')!.scrollTop,
   resumeBottom: el.querySelector('[data-action="resume"]')!.getBoundingClientRect().bottom,
  }));
  expect(layout.pageScroll).toBeLessThanOrEqual(1);
  expect(layout.panelScroll).toBeLessThanOrEqual(1);
  expect(layout.bodyScroll).toBeGreaterThan(0);
  expect(layout.resumeBottom).toBeLessThanOrEqual(480);
  expect(await page.evaluate(() => (window as unknown as { skillTest: { sim: import('../src/game/simulation').GameSimulation } }).skillTest.sim.state.elapsed)).toBe(time);
  await panel.getByRole('button', { name: '모험 계속하기' }).tap();
  await expect(panel).toHaveCount(0);
 } finally { await context.close(); }
});

test('chooses consecutive level-up cards using only the desktop keyboard', async ({ page }) => {
 await page.route('**/keyboard-upgrade-test', route => route.fulfill({
  contentType: 'text/html',
  body: '<div id="app"></div><script type="module">import "/src/style.css";import {App} from "/src/ui/app.ts";window.runTest=new App(document.querySelector("#app"));</script>',
 }));
 await page.goto('/keyboard-upgrade-test');
 await page.locator('[data-action=embark]').click();
 await page.locator('[data-action=start]').click();
 await page.evaluate(() => {
  const fixture = window as unknown as { runTest: { sim: import('../src/game/simulation').GameSimulation }; selected: string[] };
  const { sim } = fixture.runTest;
  fixture.selected = [];
  const choose = sim.chooseUpgrade.bind(sim);
  sim.chooseUpgrade = id => {
   const accepted = choose(id);
   if (accepted) fixture.selected.push(id);
   return accepted;
  };
  sim.gainXp(sim.state.xpNext);
  sim.gainXp(sim.state.xpNext);
 });
 const cards = page.locator('.upgrade-card');
 await expect(cards.first()).toBeFocused();
 await expect(cards.first()).toHaveCSS('outline-style', 'solid');
 await page.keyboard.press('ArrowUp');
 await expect(cards.last()).toBeFocused();
 await page.keyboard.press('ArrowDown');
 await expect(cards.first()).toBeFocused();
 await page.keyboard.press('ArrowDown');
 await expect(cards.nth(1)).toBeFocused();
 const selected = await cards.nth(1).getAttribute('data-id');

 await page.keyboard.down('Enter');
 await expect(cards.first()).toBeFocused();
 await page.keyboard.down('Enter');
 await expect(cards.first()).toBeFocused();
 await page.keyboard.up('Enter');
 const chosen = () => page.evaluate(() => (window as unknown as { selected: string[] }).selected);
 expect(await chosen()).toEqual([selected]);

 const next = await cards.first().getAttribute('data-id');
 await page.keyboard.press('Enter');
 await expect(cards).toHaveCount(0);
 expect(await chosen()).toEqual([selected, next]);
});

test('buy a reroll and change level-up cards on a phone', async ({ browser }) => {
 const context = await browser.newContext({ viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true });
 try {
  const page = await context.newPage();
  await page.addInitScript(() => {
   const matchMedia = window.matchMedia.bind(window);
   // A touch interaction should take precedence even if a mouse or trackpad reports as primary.
   window.matchMedia = query => query === '(any-pointer: fine)' || query === '(pointer: fine)'
    ? Object.defineProperty(matchMedia(query), 'matches', { value: true })
    : matchMedia(query);
  });
  await page.addInitScript(() => localStorage.setItem('everpath.save.v1', JSON.stringify({version:1, progressionEconomy:2, gold:1500})));
  await page.route('**/reroll-test', route => route.fulfill({contentType:'text/html', body:'<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css";import {App} from "/src/ui/app.ts";window.runTest=new App(document.querySelector("#app"));</script>'}));
  await page.goto('/reroll-test');
  await page.locator('[data-action=shop]').tap();
  await page.locator('[data-id=reroll][data-action=buy]').tap();
  await expect(page.locator('.gold-wallet strong')).toHaveText('0');
  await page.locator('[data-action=shop-back]').last().tap();
  await page.locator('[data-action=embark]').tap();
  await page.locator('[data-action=start]').tap();
  await page.evaluate(() => {
   const {sim} = (window as unknown as {runTest:{sim:import('../src/game/simulation').GameSimulation}}).runTest;
   sim.gainXp(sim.state.xpNext);
  });
  const ids = () => page.locator('.upgrade-card').evaluateAll(cards => cards.map(card=>card.getAttribute('data-id')));
  const reroll = page.getByRole('button',{name:'다시 뽑기 · 1회'});
  await expect(reroll).toBeVisible();
  await expect(page.locator('.upgrade-card').first()).not.toBeFocused();
  await expect(page.locator('.keyboard-upgrades')).toHaveCount(0);
  const first = await ids();
  await reroll.tap();
  const next = await ids();
  expect(next).toHaveLength(3);
  await expect(page.locator('.upgrade-card').first()).not.toBeFocused();
  expect(next.every(id => !first.includes(id))).toBe(true);
  await expect(page.getByRole('button',{name:'다시 뽑기 · 0회'})).toBeDisabled();
  await page.locator('.upgrade-card').first().tap();
  await expect(page.locator('.upgrade-panel')).toHaveCount(0);
 } finally { await context.close(); }
});

test('shield bash visibly carries surviving and defeated enemies across the field', async ({ browser }) => {
 const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
 try {
  await page.route('**/shove-test', route => route.fulfill({contentType:'text/html', body:'<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css";import {App} from "/src/ui/app.ts";window.shoveTest=new App(document.querySelector("#app"));</script>'}));
  await page.goto('/shove-test');
  await page.locator('[data-action=embark]').tap();
  await page.locator('[data-action=start]').tap();
  const frames = await page.evaluate(() => {
   const { sim, scene, game } = (window as unknown as { shoveTest: {
    sim: import('../src/game/simulation').GameSimulation;
    scene: { update(time: number, delta: number): void; actors: { images: {visible: boolean; y: number; alpha: number}[] } };
    game: { loop: { sleep(): void } };
   }}).shoveTest;
   game.loop.sleep();
   Object.assign(sim, {spawnTimer: 999, attackTimer: 999});
   sim.state.xpNext = 999;
   sim.state.enemies = [];
   const p = sim.state.player;
   const survivor = sim.spawnEnemy('brute', p.x, p.y - 48)!;
   const defeated = sim.spawnEnemy('brute', p.x + 8, p.y - 65)!;
   survivor.speed = defeated.speed = 0;
   survivor.hp = survivor.maxHp = 1000;
   defeated.hp = 1;
   sim.state.skills.bash = 1;
   const samples = [];
   for (let frame = 0; frame <= 22; frame++) {
    scene.update(frame * 1000 / 60, 1000 / 60);
    const [live, fallen] = scene.actors.images;
    samples.push({ liveY: live.y, actualY: survivor.y, fallenY: fallen?.y, fallenVisible: fallen?.visible, alpha: fallen?.alpha });
   }
   return samples;
  });
  expect(frames[0].liveY - frames[0].actualY).toBeGreaterThan(260);
  expect(frames[0].liveY - frames[5].liveY).toBeGreaterThan(65);
  expect(frames[5].liveY - frames[12].liveY).toBeGreaterThan(50);
  expect(Math.abs(frames[22].liveY - frames[22].actualY)).toBeLessThan(15);
  expect(frames[0].fallenY - frames[12].fallenY).toBeGreaterThan(120);
  expect(frames[15].alpha).toBeGreaterThan(0);
  expect(frames[15].alpha).toBeLessThan(1);
  expect(frames[22].fallenVisible).toBe(false);
 } finally { await page.close(); }
});
