import { test, expect } from '@playwright/test';
import { mkdtemp, cp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startBalanceEditor } from '../scripts/balance-editor.mjs';

let server, directory, url, postedBooks;
const fakeTestUrl='https://everpath-balance-test.vercel.app';
const fakePlaytest={
 status:async()=>({active:false,url:fakeTestUrl}),
 change:async books=>{
  postedBooks=books;
  return {active:!!books,url:fakeTestUrl,version:'TEST-01234567',removed:books?undefined:2};
 },
};
test.beforeAll(async () => {
 directory = await mkdtemp(join(tmpdir(),'everpath-editor-'));
 await cp('src/data/balance',directory,{recursive:true});
 server = await startBalanceEditor({directory,port:5191,playtest:fakePlaytest});
 url = 'http://127.0.0.1:'+server.httpServer.address().port;
});
// A prior save can remove a skill override. Start each comparison from the actual books.
test.beforeEach(async () => { await cp('src/data/balance',directory,{recursive:true}); });
test.afterAll(async () => { await server?.close(); if(directory) await rm(directory,{recursive:true,force:true}); });

test('edits scalar, optional, rank and text values in their source files', async ({ page }) => {
 await page.goto(url);
 await page.getByRole('button',{name:'방패 밀치기',exact:true}).click();
 const push=page.getByLabel('밀어내는 거리 (px)',{exact:true});
 await push.fill('345');
 const growth=page.locator('[id="skills.bash.damagePerLevel"]');
 await growth.fill('0.52');
 await page.getByLabel('설명',{exact:true}).fill('밀어낼 때 "방패" 사용');
 await page.getByText('변경 전후 비교',{exact:false}).click();
 await expect(page.locator('#changes')).toContainText('300 → 345');
 await page.getByRole('button',{name:'마법사',exact:true}).click();
 await page.getByRole('button',{name:'냉기 오라',exact:true}).click();
 const last=page.locator('[id="skills.frost.effect.slow.3"]');
 await last.fill('1.5');
 await expect(page.getByRole('button',{name:'파일 저장'})).toBeDisabled();
 await expect(last).toHaveAttribute('aria-invalid','true');
 await last.fill('0.65');
 await page.getByRole('button',{name:'파일 저장'}).click();
 await expect(page.getByRole('status')).toContainText('mage.json 저장 완료');
 const mage=JSON.parse(await readFile(join(directory,'mage.json'),'utf8'));
 expect(mage.skills.frost.effect.slow[3]).toBe(.65);
 await page.getByRole('button',{name:/전사/}).click();
 await page.getByRole('button',{name:'방패 밀치기',exact:true}).click();
 await expect(push).toHaveValue('345');
 await page.getByRole('button',{name:'파일 저장'}).click();
 await expect(page.getByRole('status')).toContainText('warrior.json 저장 완료');
 await page.reload();
 await page.getByRole('button',{name:'방패 밀치기',exact:true}).click();
 await expect(growth).toHaveValue('0.52');
 await expect(page.getByLabel('설명',{exact:true})).toHaveValue('밀어낼 때 "방패" 사용');
 await growth.fill('');
 await page.getByRole('button',{name:'파일 저장'}).click();
 await expect(page.getByRole('status')).toContainText('저장 완료');
 expect(JSON.parse(await readFile(join(directory,'warrior.json'),'utf8')).skills.bash).not.toHaveProperty('damagePerLevel');
});

test('protects changes from stale tabs and rejects invalid writes', async ({ page, context }) => {
 await page.goto(url);
 const other=await context.newPage(); await other.goto(url);
 const hp = other.getByLabel('기본 체력',{exact:true});
 await hp.fill('311');
 await page.getByLabel('기본 체력',{exact:true}).fill('315');
 await page.getByRole('button',{name:'파일 저장'}).click();
 await expect(page.getByRole('status')).toContainText('저장 완료');
 await other.getByRole('button',{name:'파일 저장'}).click();
 await expect(other.getByRole('status')).toContainText('최신 파일');
 await expect(hp).toHaveValue('311');
 other.once('dialog',dialog=>dialog.accept());
 await other.getByRole('button',{name:'최신 파일 불러오기'}).click();
 await expect(hp).toHaveValue('315');
 const api=url+'/api/balance/warrior', original=await (await page.request.get(api)).json();
 original.data.hero.hp=-1;
 const invalid=await page.request.put(api,{data:original,headers:{Origin:url}});
 expect(invalid.status()).toBe(422);
 expect((await page.request.put(api,{data:original,headers:{Origin:'http://example.invalid'}})).status()).toBe(403);
 expect((await (await page.request.get(api)).json()).data.hero.hp).toBe(315);
});

test('opens all hero skills and shared passives on a narrow screen', async ({ page }, testInfo) => {
 await page.setViewportSize({width:360,height:740});await page.goto(url);
 for (const name of ['전사','궁수','마법사','공통 성장']) {
  await page.getByRole('button',{name,exact:true}).click();
  const picker=page.locator('#section-picker');
  const count=await picker.locator('option').count();
  expect(count).toBe(name==='공통 성장'?5:11);
  for(let i=0;i<count;i++){
   await picker.selectOption({index:i});
   await expect(page.locator('#fields input').first()).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
 }
 await page.getByRole('button',{name:'전사',exact:true}).click();
 await page.locator('#section-picker').selectOption('skills.bash');
 await page.screenshot({path:testInfo.outputPath('editor-mobile.png')});
 await page.setViewportSize({width:1280,height:900});
 await page.screenshot({path:testInfo.outputPath('editor-desktop.png')});
});

test('compares live damage, cooldown and DPS across ranks and unsaved files', async ({page})=>{
 await page.goto(url);
 await expect(page.locator('.class-table tbody tr')).toHaveCount(9);
 await page.getByRole('button',{name:'공격별 상세',exact:true}).click();
 const rows=page.locator('#preview-output tbody tr');
 await expect(rows).toHaveCount(6);
 await expect(rows.first().locator('td').first()).toHaveText('17.8');
 await page.getByRole('button',{name:'방패 밀치기',exact:true}).click();
 await expect(rows).toHaveCount(4);
 const multiplier=page.locator('[id="skills.bash.damageMultiplier"]');
 await multiplier.fill('2');
 await page.locator('[id="skills.bash.damagePerLevel"]').fill('');
 await expect(rows.first().locator('td').nth(0)).toHaveText('7.8 → 10.4');
 await expect(rows.first().locator('td').nth(2)).toHaveText('1.535 → 2.047');
 await page.locator('[id="skills.bash.cooldown"]').fill('4');
 await expect(rows.first().locator('td').nth(1)).toHaveText('5.081 → 4');
 await expect(rows.first().locator('td').nth(2)).toHaveText('1.535 → 2.6');
 await page.getByRole('button',{name:'공통 성장',exact:true}).click();
 await page.locator('[id="skillDamageStep"]').fill('0.5');
 await expect(rows.nth(1).locator('td').nth(0)).toHaveText('11.7 → 15.6');
 await page.locator('#preview-ability').selectOption('weapon');
 await page.locator('[id="weaponDamageStep"]').fill('0.2');
 await expect(rows.nth(1).locator('td').nth(0)).toHaveText('20.114 → 21.36');
 await page.locator('[id="weaponDamageStep"]').fill('-1');
 await expect(page.locator('#preview-output')).toContainText('growth.json의 입력 오류');
 page.once('dialog', dialog=>dialog.accept());
 await page.getByRole('button',{name:'변경 취소'}).click();
 await expect(rows.nth(1).locator('td').nth(0)).toHaveText('20.114');
 await page.getByRole('button',{name:/전사/}).click();
 await page.getByRole('button',{name:'방패 밀치기',exact:true}).click();
 await expect(rows.first().locator('td').nth(0)).toHaveText('7.8 → 10.4');
 await page.getByRole('button',{name:'파일 저장'}).click();
 await expect(rows.first().locator('td').nth(0)).toHaveText('10.4');
 await expect(rows.first().locator('td').nth(2)).toHaveText('2.6');
});

test('accounts for defensive effects, overlapping burns, waves and chained targets',async({page})=>{
 await page.goto(url);
 await expect(page.locator('.class-table tbody tr')).toHaveCount(9);
 await page.getByRole('button',{name:'공격별 상세',exact:true}).click();
 const row=page.locator('#preview-output tbody tr').last();
 await page.getByRole('button',{name:'수호의 방패',exact:true}).click();
 await expect(row.locator('td')).toHaveText(['0','20','0']);
 await page.locator('#scenario summary').click();
 await page.locator('#preview-haste').selectOption({index:5});
 await expect(row.locator('td')).toHaveText(['0','20','0']);
 await page.locator('#preview-haste').selectOption({index:0});
 await page.locator('#scenario summary').click();
 await page.getByRole('button',{name:'마법사',exact:true}).click();
 await page.getByRole('button',{name:'냉기 오라',exact:true}).click();
 await expect(row.locator('td')).toHaveText(['0','상시','0']);
 const details = page.locator('#preview-detail li').last();
 await expect(details).toContainText('1막 70%/35% · 2막 49%/24.5% · 3막 28%/14%');
 await page.locator('[id="skills.frost.effect.act3Scale"]').fill('0.5');
 await expect(details).toContainText('3막 35%/17.5%');
 await page.getByRole('button',{name:'별똥별',exact:true}).click();
 await expect(page.locator('#preview-output tbody tr').first().locator('td')).toHaveText(['22.2','10.714','2.072']);
 await page.locator('#preview-detail summary').click();
 await expect(page.locator('#preview-detail li').first()).toContainText('7.4 × 3회');
 await page.getByRole('button',{name:'궁수',exact:true}).click();
 await page.getByRole('button',{name:'전격 화살',exact:true}).click();
 await page.locator('#scenario summary').click();
 await page.locator('#preview-targets').fill('3');
 await expect(page.locator('#preview-output tbody tr').first().locator('td').first()).toHaveText('58.536');
 await page.locator('#preview-targets').fill('1');
 await page.getByRole('button',{name:'폭발 화살',exact:true}).click();
 await page.locator('[id="skills.blastArrow.cooldown"]').fill('1');
 await expect(page.locator('#preview-output tbody tr').first().locator('td')).toHaveText(['26.88','4.615 → 1','5.824 → 21.12']);
 await page.locator('[id="skills.blastArrow.effect.impactShare"]').fill('0');
 await expect(page.locator('#preview-output tbody tr').first().locator('td')).toHaveText(['26.88','4.615 → 1','5.824 → 15.36']);
});

test('class overview shows the weapon and eight skills at the selected rank and tracks unsaved hero and growth edits', async ({page})=>{
 await page.goto(url);
 const table=page.locator('.class-table');
 const rows=table.locator('tbody tr');
 const row=name=>rows.filter({has:page.getByRole('rowheader',{name,exact:true})});
 await expect(rows).toHaveCount(9);
 for(const hero of ['archer','mage','warrior']){
  await page.locator('#preview-hero').selectOption(hero);
  await expect(page.locator('#filename')).toContainText(hero+'.json');
  await expect(rows).toHaveCount(9);
 }
 await page.locator('#preview-rank').selectOption('4');
 await expect(row('수호의 방패')).toContainText('최대 3단계');
 await page.locator('#preview-rank').selectOption('5');
 await expect(table.locator('.rank-limit')).toHaveCount(8);
 await expect(rows.first().locator('td')).toHaveCount(3);
 await page.locator('#preview-rank').selectOption('2');
 await page.locator('#scenario summary').click();
 await page.locator('#preview-targets').fill('2');
 await page.getByRole('button',{name:'휩쓸기',exact:true}).click();
 const cells=row('휩쓸기').locator('td');
 const ownFile=await readFile(join(directory,'warrior.json'),'utf8');
 const sharedFile=await readFile(join(directory,'growth.json'),'utf8');
 await page.locator('[id="skills.whirl.damageMultiplier"]').fill('5');
 await expect(cells.first()).toHaveText('78.936 → 85.8');
 await page.locator('[id="skills.whirl.damagePerLevel"]').fill('');
 await expect(cells.first()).toHaveText('78.936 → 72.8');
 await page.getByRole('button',{name:'공통 성장',exact:true}).click();
 await page.locator('[id="skillDamageStep"]').fill('0.5');
 await expect(cells.first()).toHaveText('78.936 → 78');
 const metrics=await cells.allTextContents();
 expect(await readFile(join(directory,'warrior.json'),'utf8')).toBe(ownFile);
 expect(await readFile(join(directory,'growth.json'),'utf8')).toBe(sharedFile);
 await page.getByRole('button',{name:'공격별 상세',exact:true}).click();
 await page.locator('#preview-ability').selectOption('whirl');
 await expect(page.locator('#preview-output tbody tr').nth(1).locator('td')).toHaveText(metrics);
 await page.getByRole('button',{name:'직업 전체',exact:true}).click();
 await page.locator('[id="skillDamageStep"]').fill('-1');
 await expect(table).toHaveCount(0);
 await expect(page.locator('#preview-output')).toContainText('입력 오류');
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'변경 취소'}).click();
 await expect(cells.first()).toHaveText('78.936 → 72.8');
 await page.getByRole('button',{name:/전사/}).click();
 await page.getByRole('button',{name:'파일 저장'}).click();
 await expect(cells.first()).toHaveText('72.8');
 await page.setViewportSize({width:360,height:740});
 await expect(rows).toHaveCount(9);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('publishes all unsaved books, preserves files and drafts, then takes the test offline',async({page})=>{
 await page.goto(url);
 const hp=page.getByLabel('기본 체력',{exact:true});
 const original=await readFile(join(directory,'warrior.json'),'utf8');
 await hp.fill('302');
 await page.getByRole('button',{name:'마법사',exact:true}).click();
 await hp.fill('109');
 page.on('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'테스트판 올리기'}).click();
 await expect(page.locator('#test-state')).toContainText('TEST-01234567');
 expect(Object.keys(postedBooks).sort()).toEqual(['archer','enemies','growth','mage','warrior']);
 expect(postedBooks.warrior.hero.hp).toBe(302);
 expect(postedBooks.mage.hero.hp).toBe(109);
 expect(await readFile(join(directory,'warrior.json'),'utf8')).toBe(original);
 await expect(page.getByRole('button',{name:'파일 저장'})).toBeEnabled();
 await page.getByRole('button',{name:'테스트판 내리기'}).click();
 await expect(page.locator('#test-state')).toContainText('이전 배포 2개');
 await expect(page.locator('#test-url')).toBeHidden();
 expect(postedBooks).toBeNull();
 await hp.fill('');
 await expect(page.getByRole('button',{name:'테스트판 올리기'})).toBeDisabled();
 const blocked=await page.request.delete(url+'/api/playtest',{data:{},headers:{Origin:'https://elsewhere.example'}});
 expect(blocked.status()).toBe(403);
});

test('edits each new attack and previews its four ranks before saving', async ({page}) => {
 await page.goto(url);
 await page.getByRole('button',{name:'공격별 상세',exact:true}).click();
 for (const [hero,book,id,name] of [
  ['전사','warrior','twinCut','쌍월 베기'],
  ['궁수','archer','forkShot','달빛 시위'],
  ['마법사','mage','duskSeal','황혼 인장'],
 ]) {
  await page.getByRole('button',{name:hero,exact:true}).click();
  await page.getByRole('button',{name,exact:true}).click();
  const rows = page.locator('#preview-output tbody tr');
  await expect(rows).toHaveCount(4);
  const file = join(directory,book+'.json');
  const original = await readFile(file,'utf8');
  const key=id==='twinCut'?'cooldown':'cooldownByRank.0';
  await page.locator('[id="skills.'+id+'.'+key+'"]').fill('2');
  await expect(rows.first().locator('td').nth(1)).toContainText('→ 2');
  await expect(rows.first().locator('td').nth(2)).toContainText('→');
  expect(await readFile(file,'utf8')).toBe(original);
  await page.getByRole('button',{name:'파일 저장'}).click();
  await expect(page.getByRole('status')).toContainText(book+'.json 저장 완료');
  const saved=JSON.parse(await readFile(file,'utf8')).skills[id];
  expect(saved.cooldownByRank?.[0] ?? saved.cooldown).toBe(2);
 }
});

test('shows the real monster sprites and saves monster stats in the test snapshot', async ({page}) => {
 await page.setViewportSize({width:360,height:740});
 await page.goto(url);
 await page.getByRole('button',{name:'몬스터',exact:true}).click();
 const picker = page.locator('#section-picker');
 await expect(picker.locator('option')).toHaveCount(14);
 await picker.selectOption('units.skeleton');
 const sprite = page.getByRole('img',{name:'해골 궁수'});
 await expect(page.locator(".monster-note canvas")).toHaveCount(5);
 await expect(page.locator(".monster-note")).toContainText("갈대 독침꾼");
 await expect(page.locator(".monster-note")).toContainText("모래 암살자");
 for (const name of ['초승달 궁수','검은숲 추적자','불씨 운반꾼']) await expect(page.locator('.monster-note')).toContainText(name);
 await expect(sprite).toBeVisible();
 const atlas = await sprite.evaluate(async element => {
  const url = getComputedStyle(element).backgroundImage.slice(5,-2);
  const image = new Image();
  image.src = url;
  await image.decode();
  return image.naturalWidth;
 });
 expect(atlas).toBe(168);
 const file=join(directory,'enemies.json'), original=await readFile(file,'utf8');
 const hp=page.locator('[id="units.skeleton.hp"]');
 await expect(hp).toHaveValue('20');
 await hp.fill('18');
 await picker.selectOption('waves.loneEnt');
 await expect(page.getByRole('img',{name:/바르크/})).toBeVisible();
 await expect(page.locator('[id="waves.loneEnt.hp"]')).toHaveValue('3280');
 page.once('dialog', dialog=>dialog.accept());
 await page.getByRole('button',{name:'테스트판 올리기'}).click();
 await expect.poll(()=>postedBooks?.enemies.units.skeleton.hp).toBe(18);
 expect(await readFile(file,'utf8')).toBe(original);
 await page.getByRole('button',{name:'파일 저장'}).click();
 await expect(page.getByRole('status')).toContainText('enemies.json 저장 완료');
 expect(JSON.parse(await readFile(file,'utf8')).units.skeleton.hp).toBe(18);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('edits and validates the three shared evasion probabilities', async ({page}) => {
 await page.goto(url);
 await page.getByRole('button',{name:'공통 성장',exact:true}).click();
 await expect(page.locator('[id="permanentAttack.0"]')).toHaveValue('0.06');
 await expect(page.locator('[id="permanentAttack.1"]')).toHaveValue('0.07');
 await expect(page.locator('[id="permanentAttack.3"]')).toHaveValue('0.09');
 const mastery = page.locator('#extraMasteryChance');
 await expect(mastery).toHaveValue('0.1');
 await mastery.fill('1.1');
 await expect(mastery).toHaveAttribute('aria-invalid','true');
 await mastery.fill('0.12');
 const third = page.locator('[id="speedEvasion.2"]');
 await expect(third).toHaveValue('0.15');
 await third.fill('1.1');
 await expect(third).toHaveAttribute('aria-invalid','true');
 await expect(page.getByRole('button',{name:'파일 저장'})).toBeDisabled();
 await third.fill('0.2');
 await page.getByRole('button',{name:'파일 저장'}).click();
 await expect(page.getByRole('status')).toContainText('growth.json 저장 완료');
 expect(JSON.parse(await readFile(join(directory,'growth.json'),'utf8')).speedEvasion).toEqual([.05,.1,.2]);
});

test('edits skill unlock levels and shows the shared weapon gates', async ({page}) => {
 await page.goto(url);
 await page.getByRole('button',{name:'방패 밀치기',exact:true}).click();
 const unlock = page.locator('[id="skills.bash.unlockLevel"]');
 await unlock.fill('0');
 await expect(unlock).toHaveAttribute('aria-invalid','true');
 await unlock.fill('7');
 await page.getByRole('button',{name:'파일 저장'}).click();
 await expect(page.getByRole('status')).toContainText('warrior.json 저장 완료');
 expect(JSON.parse(await readFile(join(directory,'warrior.json'),'utf8')).skills.bash.unlockLevel).toBe(7);
 await page.getByRole('button',{name:'공통 성장',exact:true}).click();
 await expect(page.locator('[id="weaponUnlockLevels.3"]')).toHaveValue('10');
 await expect(page.locator('[id="weaponUnlockLevels.4"]')).toHaveValue('15');
 await expect(page.locator('[id="evolutionUnlockLevel"]')).toHaveValue('20');
});

test('edits both wind ward rank curves and previews it as a continuous utility', async ({page}) => {
 await page.goto(url);
 await page.getByRole('button',{name:'궁수',exact:true}).click();
 await page.getByRole('button',{name:'바람의 결계',exact:true}).click();
 await page.getByRole('button',{name:'공격별 상세',exact:true}).click();
 const rows = page.locator('#preview-output tbody tr');
 await expect(rows).toHaveCount(4);
 await expect(rows.first().locator('td')).toHaveText(['0','상시','0']);
 await page.locator('#preview-detail summary').click();
 const detail = page.locator('#preview-detail li').last();
 await expect(detail).toContainText('72% · 반경 204');
 await page.locator('[id="skills.windWard.effect.radius.3"]').fill('220');
 await page.locator('[id="skills.windWard.effect.slow.3"]').fill('0.85');
 await expect(detail).toContainText('85% · 반경 220');
 await page.getByRole('button',{name:'파일 저장'}).click();
 await expect(page.getByRole('status')).toContainText('archer.json 저장 완료');
 const {effect} = JSON.parse(await readFile(join(directory,'archer.json'),'utf8')).skills.windWard;
 expect(effect.radius).toEqual([114,144,174,220]);
 expect(effect.slow).toEqual([.42,.52,.62,.85]);
});

test('previews arrow rain total damage and its editable wave timing', async ({ page }) => {
 await page.goto(url);
 await page.getByRole('button', { name: '궁수', exact: true }).click();
 await page.getByRole('button', { name: '화살비', exact: true }).click();
 await page.getByRole('button', { name: '공격별 상세', exact: true }).click();
 await page.locator('#preview-detail summary').click();
 const detail = page.locator('#preview-detail li').first();
 await expect(detail).toContainText('× 3회 · 0.4초 간격');
 await page.locator('[id="skills.rain.effect.interval"]').fill('0.5');
 await expect(detail).toContainText('× 3회 · 0.5초 간격');
});

test('orders and labels hero sections, then places the editor above the comparison', async ({page}) => {
 await page.setViewportSize({width:360,height:740});
 await page.goto(url);
 const picker = page.locator('#section-picker');
 for (const [hero, weapon, evolution, utility] of [
  ['전사','새벽의 검','여명의 성검','shield'],
  ['궁수','바람의 활','폭풍의 활','windWard'],
  ['마법사','별빛 지팡이','천체의 지팡이','frost'],
 ]) {
  await page.getByRole('button',{name:hero,exact:true}).click();
  await expect(picker.locator('option').nth(0)).toHaveText('영웅 능력치');
  await expect(picker.locator('option[value="weapon"]')).toHaveText('[기본무기] '+weapon);
  await expect(picker.locator('option[value="evolution"]')).toHaveText('[무기진화] '+evolution);
  await expect(picker.locator('option[data-category="attack"]')).toHaveCount(7);
  await expect(picker.locator('option').last()).toHaveAttribute('value','skills.'+utility);
  await picker.selectOption('weapon');
  const badge = page.locator('#heading .section-category');
  await expect(badge).toHaveText('[기본무기]');
  const weaponColor = await badge.evaluate(el=>getComputedStyle(el).color);
  await picker.selectOption('skills.'+utility);
  await expect(badge).toHaveText('[보조스킬]');
  expect(await badge.evaluate(el=>getComputedStyle(el).color)).not.toBe(weaponColor);
 }
 for (const width of [360,900,1440]) {
  await page.setViewportSize({width,height:800});
  const {editorBottom,previewTop}=await page.evaluate(()=>({
   editorBottom:document.querySelector('.sheet').getBoundingClientRect().bottom,
   previewTop:document.querySelector('#preview').getBoundingClientRect().top,
  }));
  expect(previewTop).toBeGreaterThan(editorBottom);
 }
});


test('previews the shield bash health ceiling and rejects one-shot settings', async ({page}) => {
 await page.goto(url);
 await page.getByRole('button',{name:'방패 밀치기',exact:true}).click();
 await page.getByRole('button',{name:'공격별 상세',exact:true}).click();
 await page.locator('#preview-detail summary').click();
 const detail = page.locator('#preview-detail li').first();
 await expect(detail).toContainText('최대 체력의 45%');
 const cap=page.locator('[id="skills.bash.effect.maxHpRatio"]');
 await cap.fill('1');
 await expect(cap).toHaveAttribute('aria-invalid','true');
 await cap.fill('0.35');
 await expect(detail).toContainText('최대 체력의 35%');
});

test('previews frost per basic shot, moonstring contact and the new mage tables',async({page})=>{
 await page.goto(url);
 await page.getByRole('button',{name:'공격별 상세',exact:true}).click();
 const pick = name => page.getByRole('button',{name,exact:true}).click();
 const row = page.locator('#preview-output tbody tr').last().locator('td');
 await pick('궁수');
 await pick('냉기 화살');
 await expect(row.first()).toHaveText('12');
 await page.locator('#scenario summary').click();
 await page.locator('#preview-bow').selectOption('3');
 await page.locator('#preview-targets').fill('4');
 await expect(row.first()).toHaveText('36');
 await page.locator('[id="skills.pierce.damageByRank.3"]').fill('14');
 await expect(row.first()).toHaveText('36 → 42');
 await pick('달빛 시위');
 await expect(row).toHaveText(['1,104','9','122.667']);
 await page.locator('[id="skills.forkShot.effect.ticks"]').fill('3');
 await expect(row).toHaveText(['1,104 → 552','9','122.667 → 61.333']);
 await pick('마법사');
 await pick('집중 낙뢰');
 await expect(row).toHaveText(['360','2','180']);
 await pick('화염 낙인');
 await expect(row.first()).toHaveText('360');
 await pick('황혼 인장');
 await page.locator('#preview-targets').fill('6');
 await expect(row.first()).toHaveText('632.555');
});

test('previews Deadeye rank damage separately while keeping a shared cooldown', async ({page}) => {
 await page.goto(url);
 for (const name of ['공격별 상세','궁수','매의 눈']) await page.getByRole('button',{name,exact:true}).click();
 const rows = page.locator('#preview-output tbody tr');
 await expect(rows.locator('td:first-of-type')).toHaveText(['70','110','155','213.84']);
 await expect(rows.locator('td:nth-of-type(2)')).toHaveText(['2.744','2.744','2.744','2.744']);
 await page.locator('[id="skills.deadeye.damageByRank.0"]').fill('75');
 await expect(rows.first().locator('td').first()).toHaveText('70 → 75');
 await expect(rows.last().locator('td').first()).toHaveText('213.84');
});

test('edits the wolf contact guard on the warrior weapon', async ({ page }) => {
 await page.goto(url);
 await page.getByRole('button', { name:'새벽의 검', exact:true }).click();
 const field = page.locator('[id="weapon.wolfContactGuard"]');
 await expect(field).toHaveValue('0.7');
 await field.fill('0.6');
 await page.getByRole('button', { name:'파일 저장' }).click();
 await expect(page.getByRole('status')).toContainText('warrior.json 저장 완료');
 const book = JSON.parse(await readFile(join(directory,'warrior.json'),'utf8'));
 expect(book.weapon.wolfContactGuard).toBe(.6);
});
