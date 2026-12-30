import { attackSkillStats } from '../src/game/skill-stats';
import { describe, it, expect } from 'vitest';
import { GameSimulation } from '../src/game/simulation';
import { BOSS_PATTERN, HEROES, SKILLS, WORLD } from '../src/game/config';
import { parseSave } from '../src/game/save';
import { renderPauseSkills, upgradeNumbers } from '../src/ui/pause-skills';
import { availableUpgrades } from '../src/game/progression';
const frames = (sim: GameSimulation, seconds: number) => { for (let i = 0; i < seconds * 30; i++) sim.update(1 / 30); };
describe('weapon and skill balance regressions', () => {
 it('keeps an aimed arrow at weapon level three instead of missing both sides of a small target', () => {
  const sim = new GameSimulation('archer', parseSave(null), () => .5); sim.state.weaponLevel = 3;
  const target = sim.spawnEnemy('slime', 216, 274)!; target.hp = target.maxHp = 1000; target.speed = 0;
  frames(sim, 1); expect(target.hp).toBeLessThan(1000);
 });
 it('fires one narrow arrow through a line without hitting the flank', () => {
  const sim = new GameSimulation('archer', parseSave(null), () => .5);
  sim.state.weaponLevel = 5;
  sim.state.timeStopRemaining = 2;
  const line = [440, 380, 320, 260].map(y => sim.spawnEnemy('brute', 216, y)!);
  const flank = sim.spawnEnemy('slime', 234, 360)!;
  frames(sim, .15);
  expect(sim.state.projectiles).toHaveLength(1);
  expect(sim.state.projectiles[0].radius).toBe(4);
  frames(sim, .61);
  expect(line.every(enemy => enemy.hp < enemy.maxHp)).toBe(true);
  expect(flank.hp).toBe(flank.maxHp);
 });
 it('starts the bow farther away than either other weapon and keeps opening slime hits below lethal', () => {
  expect(HEROES.archer.range).toBe(410);
  expect(HEROES.mage.range).toBe(280);
  expect(HEROES.warrior.range).toBe(98);
  expect([HEROES.warrior.speed, HEROES.archer.speed, HEROES.mage.speed]).toEqual([120, 135, 126]);
  for (const [hero, hp] of [['warrior', 285], ['archer', 235], ['mage', 190]] as const) {
   const sim = new GameSimulation(hero, parseSave(null), () => .5);
   const slime = sim.spawnEnemy('slime', 216, 455)!;
   expect(sim.state.player.maxHp).toBe(hp);
   expect(sim.damage).toBeLessThan(slime.hp);
   expect(sim.damage * 2).toBeGreaterThanOrEqual(slime.hp);
  }
 });
 it('increases expedition movement speed by 15% of base per pick, up to three picks', () => {
  const sim = new GameSimulation('archer', parseSave(null), () => .5);
  for (let level = 0; level < 3; level++) {
   const speed = availableUpgrades(sim.state).find(upgrade => upgrade.id === 'passive:speed')!;
   expect(speed.max).toBe(3);
   expect(speed.description).toContain('+15%');
   sim.state.status = 'upgrade';
   sim.state.choices = [speed];
   expect(sim.chooseUpgrade(speed.id)).toBe(true);
   expect(sim.state.player.speed).toBeCloseTo(HEROES.archer.speed * (1 + .15 * (level + 1)));
  }
  expect(availableUpgrades(sim.state).some(upgrade => upgrade.id === 'passive:speed')).toBe(false);
 });
 it('keeps trained magic single-target even with a second enemy in the line of fire', () => {
  const sim = new GameSimulation('mage', parseSave(null), () => .5); sim.state.weaponLevel = 4;
  const front = sim.spawnEnemy('slime', 216, 430)!, back = sim.spawnEnemy('slime', 216, 295)!;
  for (const e of [front, back]) { e.hp = e.maxHp = 10000; e.speed = 0; }
  frames(sim, 1.5); expect(front.hp).toBeLessThan(10000); expect(back.hp).toBe(10000);
 });
 it('upgrading the basic weapon does not secretly multiply the damage or recharge of learned skills', () => {
  const cast = (weapon: number) => { const sim = new GameSimulation('mage', parseSave(null), () => .5); sim.state.weaponLevel = weapon; sim.state.skills.fire = 1; const e = sim.spawnEnemy('slime', 216, 450)!; e.hp = 10000; sim.update(.05); return 10000 - e.hp; };
  expect(cast(5)).toBeCloseTo(cast(1));
 });
 it('slows enemies whose collision radius overlaps the visible upgraded frost aura', () => {
  const run = (frost: number) => { const sim = new GameSimulation('mage', parseSave(null), () => .5); sim.state.skills.frost = frost; sim.update(.05); const e = sim.spawnEnemy('slime', 216, 389)!; const before = e.y; sim.update(.05); return e.y - before; };
  // The level-two aura overlaps this slime's collision radius.
  expect(run(2)).toBeLessThan(run(0));
 });
 it('reaches a slime just beyond the old rank-one frost radius', () => {
  const run = (rank: number) => {
   const sim = new GameSimulation('mage', parseSave(null), () => .5);
   sim.state.skills.frost = rank;
   const { player } = sim.state;
   const slime = sim.spawnEnemy('slime', player.x, player.y - 131)!;
   const start = slime.y;
   sim.update(.05);
   return slime.y - start - .14;
  };
  expect(run(1)).toBeCloseTo(run(0) * .6);
 });
 it('slows regular enemies and middle bosses without damaging them', () => {
  const cast = (frost: number) => {
   const sim = new GameSimulation('mage', parseSave(null), () => .5);
   sim.state.skills.frost = frost;
   const p = sim.state.player;
   const briar = sim.spawnEnemy('briar', p.x, p.y - 145)!;
   const warden = sim.spawnEnemy('warden', p.x + 30, p.y - 90)!;
   const slime = sim.spawnEnemy('slime', p.x, p.y - 140)!;
   const startingY = [briar.y, warden.y, slime.y];
   sim.update(.05);
   return {
    moved: [briar, warden, slime].map((enemy, index) => enemy.y - startingY[index]),
    slimeDamage: slime.maxHp - slime.hp,
   };
  };
  const normal = cast(0), frost = cast(4);
  expect(frost.moved[0]).toBeCloseTo(normal.moved[0] * .65);
  expect(frost.moved[1]).toBeCloseTo(normal.moved[1]);
  expect(frost.moved[2] - .14).toBeCloseTo((normal.moved[2] - .14) * .3);
  expect(frost.slimeDamage).toBe(0);
 });
 it.each([
  {act: 2, actNode: 'swamp_2', slow: 49},
  {act: 3, actNode: 'ruins_3', slow: 28},
 ] as const)('uses the Act $act frost rate on hits, cards and the pause panel', ({act,actNode,slow}) => {
  const sim = new GameSimulation('mage', parseSave(null), () => .5);
  const s = sim.state;
  Object.assign(s, {act, actNode});
  s.skills.frost = 3;
  const card = availableUpgrades(s).find(choice => choice.id === 'skill:frost')!;
  for (const text of [card.description, upgradeNumbers(sim, card)]) {
   expect(text).toContain(slow + '%');
   expect(text).toContain(slow / 2 + '%');
  }
  s.skills.frost = 4;
  const panel = renderPauseSkills(sim);
  expect(panel).toContain('일반 적 감속 ' + slow + '%');
  expect(panel).toContain('중간보스 감속 ' + slow / 2 + '%');
  const slime = sim.spawnEnemy('slime', s.player.x, s.player.y - 110)!;
  const before = slime.y;
  sim.update(.05);
  expect(slime.y - before).toBeCloseTo((slime.speed * (1 - slow / 100) + WORLD.enemyDrift) * .05);
 });
 it('applies and removes the aura slow as the player moves into and out of range', () => {
  const sim = new GameSimulation('mage', parseSave(null), () => .5);
  const { player, skills } = sim.state;
  skills.frost = 1;
  const mob = sim.spawnEnemy('slime', player.x, player.y - 150)!;
  mob.speed = 100;
  for (const [y, multiplier] of [[515, 1], [475, .6], [515, 1]]) {
   player.y = y;
   const before = mob.y;
   sim.update(.025);
   expect(mob.y - before).toBeCloseTo((100 * multiplier + 2.8) * .025);
  }
 });
 it('adds no timed hit damage over multiple former pulse intervals', () => {
  const damage = (rank: number) => {
   const sim = new GameSimulation('mage', parseSave(null), () => .5);
   sim.state.skills.frost = rank;
   sim.state.timeStopRemaining = 15;
   const target = sim.spawnEnemy('brute', 216, 395)!;
   target.hp = target.maxHp = 10000;
   frames(sim, 14);
   return target.maxHp - target.hp;
  };
  expect(damage(4)).toBe(damage(0));
 });
 it('applies half of mastered frost slow to a middle boss during its dash', () => {
  const sim = new GameSimulation('mage', parseSave(null), () => .5);
  sim.state.skills.frost = 4;
  const { player } = sim.state;
  const boss = sim.spawnEnemy('boss', player.x, player.y - 140)!;
  const y = boss.y;
  boss.phase = 'dash'; boss.timer = .5;
  sim.update(.05);
  expect(boss.y - y).toBeCloseTo(BOSS_PATTERN.dashSpeed * .65 * .05);
  expect(boss.timer).toBeCloseTo(.45);
 });
 it('tracks three screen-wide meteor impacts at half-second intervals and leaves off-screen enemies alone', () => {
  const sim = new GameSimulation('mage', parseSave(null), () => .5);
  const { skills } = sim.state;
  skills.meteor = 1;
  const impacts: number[] = [];
  const heavyHits: boolean[] = [];
  sim.onSound = sound => { if (sound === 'meteorImpact') impacts.push(sim.state.meteorShower!.elapsed); };
  sim.onFeedback = event => { if (event.kind === 'enemyHit') heavyHits.push(event.heavy); };
  sim.state.timeStopRemaining = 3;
  const left = sim.spawnEnemy('brute', 30, 100)!;
  const right = sim.spawnEnemy('brute', 400, 100)!;
  const outside = sim.spawnEnemy('brute', -50, 110)!;
  for (const enemy of [left, right, outside]) enemy.hp = enemy.maxHp = 1000;
  sim.update(.05);
  expect(left.hp).toBe(1000);
  sim.pause();
  frames(sim, .5);
  sim.resume();
  for (let wave = 1; wave <= 3; wave++) {
   for (let frame = 0; frame < 9; frame++) sim.update(.05);
   expect(left.hp).toBeCloseTo(1000 - (wave - 1) * 7.4);
   sim.update(.05);
   expect(left.hp).toBeCloseTo(1000 - wave * 7.4);
   expect(right.hp).toBeCloseTo(left.hp);
   expect(outside.hp).toBe(1000);
  }
  frames(sim, .55);
  expect(left.hp).toBeCloseTo(977.8);
  expect(impacts.map(time => Number(time.toFixed(2)))).toEqual([.5, 1, 1.5]);
  expect(heavyHits).toEqual([true, true, false, false, false, false]);
  expect(sim.state.meteorShower).toBeUndefined();
 });
 it('keeps cross rune shaped like a cross with a 7.26-second base interval', () => {
  const sim = new GameSimulation('mage', parseSave(null), () => .5);
  sim.state.skills.runeCross = 1;
  sim.state.timeStopRemaining = 12;
  const center = sim.spawnEnemy('brute', 216, 180)!;
  const arm = sim.spawnEnemy('brute', 295, 180)!;
  const diagonal = sim.spawnEnemy('brute', 295, 112)!;
  for (const enemy of [center, arm, diagonal]) enemy.hp = enemy.maxHp = 1000;
  sim.update(.05);
  expect(center.maxHp - center.hp).toBeCloseTo(59.2);
  expect(arm.hp).toBeCloseTo(center.hp);
  expect(diagonal.hp).toBe(1000);
  frames(sim, 7.1);
  expect(center.hp).toBeCloseTo(940.8);
  frames(sim, .25);
  expect(center.hp).toBeCloseTo(881.6);
 });
 it.each([1,2,3,4])('keeps rank %i lightning at 88px and does not refund on kill', rank => {
  const sim = new GameSimulation('mage',parseSave(null));
  Object.assign(sim,{spawnTimer:999,attackTimer:999});
  const s=sim.state,p=s.player;
  s.skills.chain=rank;
  s.timeStopRemaining=5;
  const enemy=sim.spawnEnemy('brute',p.x,p.y-89)!;
  enemy.hp=1000;
  sim.update(.05);
  expect(enemy.hp).toBe(1000);
  enemy.y++;
  sim.update(.05);
  expect(1000-enemy.hp).toBeCloseTo([110,180,265,360][rank-1]);
  const again=new GameSimulation('mage',parseSave(null));
  Object.assign(again,{spawnTimer:999,attackTimer:999});
  again.state.skills.chain=rank;
  again.state.timeStopRemaining=5;
  again.spawnEnemy('slime',p.x,p.y-50)!.hp=1;
  const next=again.spawnEnemy('brute',p.x,p.y-55)!;
  next.hp=1000;
  const cooldown=attackSkillStats('chain',rank,again.power,again.haste).cooldown;
  expect(cooldown).toBeCloseTo([3.2,2.8,2.4,2][rank-1]);
  frames(again,cooldown*.8);
  expect(next.hp).toBe(1000);
  frames(again,cooldown*.3);
  expect(next.hp).toBeLessThan(1000);
 });
 it('marks highest remaining HP in range, burns four times then bursts once', () => {
  const sim = new GameSimulation('mage',parseSave(null));
  Object.assign(sim,{spawnTimer:999,attackTimer:999});
  const s=sim.state,p=s.player;
  s.skills.fire=4;
  s.timeStopRemaining=5;
  const targets=[40,340,351].map((d,i)=>{
   const e=sim.spawnEnemy('brute',p.x,p.y-d)!;
   e.hp=e.maxHp=1000*(i+1);
   e.elite=i===0;
   return e;
  });
  sim.update(.05);
  expect(targets[1].brand).toBeDefined();
  expect(targets[1].hp).toBe(2000);
  for(let i=1;i<=3;i++){
   frames(sim,.5);
   expect(targets[1].hp).toBeCloseTo(2000-18*i);
  }
  frames(sim,.5);
  expect(targets.map(e=>e.hp)).toEqual([1000,1640,3000]);
  expect(targets[1].brand).toBeUndefined();
 });
 it.each([[1, 80], [2, 110], [3, 140], [4, 165]])('grows gravity well at rank %i around the farthest eligible target including middle bosses', (rank, radius) => {
  const sim = new GameSimulation('mage', parseSave(null), () => .5);
  const { player, skills } = sim.state;
  skills.gravity = rank;
  sim.state.timeStopRemaining = 1;
  const close = sim.spawnEnemy('brute', player.x, player.y - 120)!;
  const far = sim.spawnEnemy('brute', player.x, player.y - 255)!;
  const fartherBoss = sim.spawnEnemy('boss', player.x, player.y - 320)!;
  const outside = sim.spawnEnemy('brute', player.x, player.y - 351)!;
  for (const enemy of [close, far, fartherBoss, outside]) enemy.hp = enemy.maxHp = 1000;
  sim.update(.05);
  const hitbox = sim.state.effects.find(effect => effect.kind === 'gravity');
  expect(hitbox).toMatchObject({x: fartherBoss.x, y: fartherBoss.y, radius});
  if (rank === 1) expect(far.hp).toBeCloseTo(997.41);
 });
 it('slides a mob and a middle boss to the same point without moving the final boss', () => {
  const sim = new GameSimulation('mage', parseSave(null), () => .5);
  const { player, skills } = sim.state;
  skills.gravity = 4;
  const anchor = sim.spawnEnemy('brute', player.x, player.y - 155)!;
  const approach = sim.spawnEnemy('brute', player.x, player.y - 95)!;
  const behind = sim.spawnEnemy('brute', player.x, player.y + 25)!;
  const boss = sim.spawnEnemy('boss', player.x + 40, player.y - 160)!;
  const final = sim.spawnEnemy('warden', player.x + 55, player.y - 165)!;
  for (const enemy of [anchor, approach, behind, boss, final]) { enemy.speed = 0; enemy.hp = enemy.maxHp = 1000; }
  const finalAt = {x: final.x, y: final.y};
  const nearStart = approach.y;
  sim.update(.05);
  const center = sim.state.effects.find(effect => effect.kind === 'gravity')!;
  sim.update(.05);
  expect(approach.y).toBeLessThan(nearStart);
  expect(approach.y).toBeGreaterThan(center.y);
  expect((nearStart - approach.y) / (nearStart - center.y)).toBeLessThan(.05);
  for (let i = 0; i < 10; i++) sim.update(.05);
  for (const enemy of [anchor, approach, boss]) {
   expect(enemy.x).toBeCloseTo(center.x);
   expect(enemy.y).toBeCloseTo(center.y);
  }
  expect(behind.y).toBeGreaterThan(player.y);
  expect(final).toMatchObject(finalAt);
 });
});

it('higher shield ranks improve recharge without stockpiling three fully blocked hits', () => {
 const sim = new GameSimulation('warrior', parseSave(null)); sim.state.skills.shield = 3; sim.update(.05);
 expect(sim.state.player.shield).toBe(1);
});

it.each([[1, 40], [2, 30], [3, 20]])('starts the rank %i shield recharge after a hit is blocked', (rank, cooldown) => {
 const sim = new GameSimulation('warrior', parseSave(null));
 const { player, skills, effects } = sim.state;
 skills.shield = rank;
 sim.state.timeStopRemaining = 60;
 sim.update(.05);
 expect(effects.some(effect => effect.kind === 'shieldRaise')).toBe(true);
 frames(sim, 5);
 sim.damagePlayer(30);
 expect(player.shield).toBe(0);
 expect(player.hp).toBe(player.maxHp);
 expect(sim.state.effects.some(effect => effect.kind === 'shieldBreak')).toBe(true);
 frames(sim, cooldown - .1);
 expect(player.shield).toBe(0);
 frames(sim, .2);
 expect(player.shield).toBe(1);
});

it('keeps skill recharge independent of weapon haste bonuses', () => {
 const recharge = (level: number) => { const sim = new GameSimulation('warrior', parseSave(null)); sim.state.skills.shield = 1; sim.state.weaponLevel = level; sim.state.timeStopRemaining = 60; sim.update(.05); sim.damagePlayer(1); let time = 0; while (sim.state.player.shield === 0 && time < 42) { sim.update(.05); time += .05; } return time; };
 expect(recharge(5)).toBeCloseTo(recharge(1));
});

it('lets a sword start a swing when the enemy body already intersects its visible reach', () => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 const target = sim.spawnEnemy('slime', 216, 431)!; target.hp = 1000; target.speed = 0;
 sim.update(.05); sim.update(.05); sim.update(.05); expect(target.hp).toBeLessThan(1000);
});

it('the warrior sweeps away an approaching enemy projectile without a melee target', () => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 const { player, projectiles } = sim.state;
 projectiles.push({ id: 900, x: player.x, y: player.y - 40, kind:'enemy',
  vx:0, vy:50, pierce:1, damage:25, radius:4, life:1, hit:new Set() });
 frames(sim, .2);
 expect(sim.state.projectiles.some(shot => shot.id === 900)).toBe(false);
 expect(player.hp).toBe(player.maxHp);
});

it('puts eight slimes on the field on the first frame of a normal expedition', () => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 sim.update(.016);
 expect(sim.state.spawned).toBe(8);
 expect(sim.state.enemies.every(enemy => enemy.kind === 'slime')).toBe(true);
 expect(sim.state.enemies.every(enemy => enemy.y > 0)).toBe(true);
});

it.each([[1, 1], [2, 2], [3, 3]])('unlocks pierce with bow rank %i', (rank, hits) => {
 const sim = new GameSimulation('archer', parseSave(null), () => .5);
 sim.state.weaponLevel = rank;
 const targets = [465, 420, 375, 330].map(y => sim.spawnEnemy('brute', 216, y)!);
 for (const enemy of targets) enemy.speed = 0;
 frames(sim, .41);
 expect(targets.filter(enemy => enemy.hp < enemy.maxHp)).toHaveLength(hits);
});

it('gives the archer the lowest base single-target DPS', () => {
 const dps = (id: keyof typeof HEROES) => new GameSimulation(id, parseSave(null)).damage / HEROES[id].cooldown;
 expect(dps('archer')).toBeLessThan(dps('mage'));
 expect(dps('archer')).toBeLessThan(dps('warrior'));
});

it('gives the close-range warrior the strongest starting hit', () => {
 const damage = (id: keyof typeof HEROES) => new GameSimulation(id, parseSave(null)).damage;
 expect(damage('warrior')).toBeGreaterThan(damage('mage'));
 expect(damage('mage')).toBeGreaterThan(damage('archer'));
});

it.each([[1, false, 50], [5, false, 66], [5, true, 72]])('limits sword level %i to the advertised frontal cone', (weaponLevel, evolved, degrees) => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 const p = sim.state.player;
 sim.state.weaponLevel = weaponLevel;
 sim.state.evolved = evolved;
 const front = sim.spawnEnemy('brute', p.x, p.y - 55)!;
 const rear = sim.spawnEnemy('brute', p.x, p.y + 62)!;
 const flank = sim.spawnEnemy('brute', p.x + 54, p.y - 86)!;
 for (const enemy of [front, rear, flank]) enemy.speed = 0;
 frames(sim, .15);
 expect(front.hp).toBeLessThan(front.maxHp);
 expect(front.y).toBeLessThan(p.y - 65);
 expect(rear.hp).toBe(rear.maxHp);
 if (weaponLevel === 1) expect(flank.hp).toBe(flank.maxHp);
 const slash = sim.state.effects.find(effect => effect.kind === 'slash');
 expect((slash?.halfAngle ?? 0) * 360 / Math.PI).toBeCloseTo(degrees);
});

it.each([[1, false, 1], [3, false, 2], [5, false, 3], [5, true, 4]])('parries more shots at sword level %i', (weaponLevel, evolved, count) => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 const { player, projectiles } = sim.state;
 sim.state.weaponLevel = weaponLevel;
 sim.state.evolved = evolved;
 for (let i = 0; i < 5; i++) {
  projectiles.push({ id: 900 + i, x: player.x, y: player.y - 60 + i, kind: 'enemy',
   vx: 0, vy: 50, pierce: 1, damage: 25, radius: 4, life: 1, hit: new Set() });
 }
 frames(sim, .15);
 expect(sim.state.projectiles.filter(shot => shot.kind === 'enemy')).toHaveLength(5 - count);
});

it('aims dawn thrust at the highest remaining health within its reach', () => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 const { player } = sim.state;
 sim.state.skills.lunge = 1;
 sim.state.timeStopRemaining = 1;
 const nearby = sim.spawnEnemy('slime', player.x + 48, player.y)!;
 const boss = sim.spawnEnemy('boss', player.x, player.y - 200)!;
 const injured = sim.spawnEnemy('warden', player.x + 135, player.y + 20)!;
 injured.hp = 10;
 const outOfRange = sim.spawnEnemy('warden', player.x, player.y - 240)!;
 sim.update(.05);
 expect(boss.hp).toBeLessThan(boss.maxHp);
 expect(nearby.hp).toBe(nearby.maxHp);
 expect(injured.hp).toBe(10);
 expect(outOfRange.hp).toBe(outOfRange.maxHp);
});

it('sweeps the front three times while keeping the flank safe', () => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 const { player } = sim.state;
 sim.state.skills.whirl = 1;
 const center = sim.spawnEnemy('brute', player.x, player.y - 50)!;
 const flank = sim.spawnEnemy('brute', player.x + 73, player.y - 45)!;
 sim.update(.05);
 expect(center.maxHp - center.hp).toBeCloseTo(23.92 * .3);
 Object.assign(sim,{attackTimer:999});
 frames(sim,.34);
 expect(center.maxHp - center.hp).toBeCloseTo(23.92);
 expect(flank.hp).toBe(flank.maxHp);
});

it('limits a level-one sword wave to four hits, with damage falling off per target', () => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 const { player } = sim.state;
 sim.state.skills.blade = 1;
 sim.state.timeStopRemaining = 1;
 const line = [120, 175, 230, 285, 340].map(distance => sim.spawnEnemy('brute', player.x, player.y - distance)!);
 frames(sim, 1);
 const damage = line.map(enemy => enemy.maxHp - enemy.hp);
 expect(damage[0]).toBeCloseTo(10.14);
 for (let i = 1; i < 4; i++) expect(damage[i]).toBeCloseTo(damage[i - 1] * .9);
 expect(damage[4]).toBe(0);
});

it('shoves an ordinary enemy hundreds of units without pushing bosses', () => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 const { player } = sim.state;
 sim.state.skills.bash = 1;
 const mob = sim.spawnEnemy('brute', player.x, player.y - 50)!;
 const boss = sim.spawnEnemy('boss', player.x + 12, player.y - 76)!;
 mob.speed = boss.speed = 0;
 const before = mob.y, bossY = boss.y;
 sim.update(.05);
 expect(before - mob.y).toBeGreaterThan(295);
 expect(boss.y).toBe(bossY);
 expect(sim.state.effects.some(effect => effect.kind === 'bashImpact')).toBe(true);
});

it('adds an outer quake hit that slows regular enemies without slowing a boss', () => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 const { player } = sim.state;
 sim.state.skills.quake = 1;
 const mob = sim.spawnEnemy('brute', player.x, player.y - 137)!;
 const boss = sim.spawnEnemy('boss', player.x + 5, player.y - 140)!;
 mob.speed = boss.speed = 0;
 sim.update(.05);
 expect(mob.hp).toBeLessThan(mob.maxHp);
 expect(mob.stunnedUntil).toBeCloseTo(sim.state.elapsed + 1.4);
 expect(mob.slowedUntil).toBeCloseTo(sim.state.elapsed + 3.6);
 expect(boss.stunnedUntil).toBeUndefined();
 expect(boss.hp).toBeLessThan(boss.maxHp);
 expect(boss.slowedUntil).toBeUndefined();
});

it.each([
 ['warrior', 'lunge', 'lance'], ['warrior', 'quake', 'quake'], ['warrior', 'sunder', 'sunder'],
 ['archer', 'ricochet', 'ricochetImpact'], ['archer', 'blastArrow', 'blast'], ['archer', 'deadeye', 'deadeye'],
 ['mage', 'gravity', 'gravity'], ['mage', 'prism', 'prism'], ['mage', 'runeCross', 'runeCross'],
] as const)('%s %s damages an enemy and emits its own effect', (hero, skill, effect) => {
 const sim = new GameSimulation(hero, parseSave(null), () => .5);
 const p = sim.state.player;
 const target = sim.spawnEnemy('brute', p.x, p.y - (skill === 'gravity' ? 190 : 42))!;
 target.hp = target.maxHp = 1000;
 sim.state.skills[skill] = 1;
 sim.state.timeStopRemaining = 1;
 sim.update(.05);
 if (skill === 'blastArrow' || skill === 'ricochet') sim.update(.05);
 expect(target.hp).toBeLessThan(1000);
 expect(sim.state.effects.some(entry => entry.kind === effect)).toBe(true);
});

it.each([1,2,3,4])('moves half of the full burn to blast impact without changing rank %i total damage', rank => {
 const sim = new GameSimulation('archer', parseSave(null), () => .5);
 Object.assign(sim,{spawnTimer:999,attackTimer:999});
 const {player,skills}=sim.state;
 skills.blastArrow=rank;
 sim.state.timeStopRemaining=6;
 const target=sim.spawnEnemy('brute',player.x,player.y-35)!;
 target.hp=target.maxHp=1000;
 const base=attackSkillStats('blastArrow',rank,sim.power,sim.haste).damage;
 const ticks=[6,7,8,10][rank-1];
 sim.update(.05);
 expect(1000-target.hp).toBeCloseTo(base*(1+.15*ticks));
 expect(sim.state.groundFields[0].damage).toBeCloseTo(base*.15);
 delete skills.blastArrow;
 frames(sim,ticks*.5);
 expect(1000-target.hp).toBeCloseTo(base*(1+.30*ticks));
});

it('ignites the impact area with front-loaded damage and six smaller burn ticks without slowing', () => {
 const sim = new GameSimulation('archer', parseSave(null), () => .5);
 const { player } = sim.state;
 const target = sim.spawnEnemy('brute', player.x, player.y - 35)!;
 const nearby = sim.spawnEnemy('brute', player.x + 44, player.y - 35)!;
 const distant = sim.spawnEnemy('brute', player.x + 106, player.y - 35)!;
 for (const enemy of [target, nearby, distant]) enemy.hp = enemy.maxHp = 1000;
 sim.state.skills.blastArrow = 1;
 sim.state.timeStopRemaining = 4;
 sim.update(.05);
 expect(target.maxHp - target.hp).toBeCloseTo(18.24);
 expect(nearby.hp).toBeCloseTo(target.hp);
 const impactHp = nearby.hp;
 frames(sim, .5);
 distant.x = player.x + 44;
 frames(sim, .5);
 expect(distant.maxHp - distant.hp).toBeCloseTo(1.44);
 distant.x = player.x + 106;
 frames(sim, 2);
 expect(impactHp - nearby.hp).toBeCloseTo(1.44 * 6);
 expect(distant.maxHp - distant.hp).toBeCloseTo(1.44);
 expect(sim.state.groundFields).toHaveLength(0);
 expect(nearby.slowedUntil).toBeUndefined();
 expect(distant.slowedUntil).toBeUndefined();
});

it('adds the full frost bonus to every pierced target with no separate shot', () => {
 const sim = new GameSimulation('archer',parseSave(null));
 const s=sim.state,p=s.player;
 s.skills.pierce=4;
 s.weaponLevel=5;
 s.timeStopRemaining=2;
 const line=[35,62,90,115,141].map(d=>sim.spawnEnemy('brute',p.x,p.y-d)!);
 for (const e of line) e.hp=e.maxHp=1000;
 sim.update(.05);
 expect(s.projectiles).toHaveLength(0);
 frames(sim,.42);
 line.slice(0,4).forEach((e,i)=>{
  expect(1000-e.hp).toBeCloseTo(sim.damage*.94**i+12);
  expect(e.chilledUntil).toBe(.75);
 });
 expect(line[4].hp).toBe(1000);
});
it.each([[1,3], [2,4], [3,5], [4,6]])('gives lightning arrow rank %i its own chain limit and 10% falloff', (rank, hits) => {
 const sim = new GameSimulation('archer', parseSave(null), () => .5);
 const { player } = sim.state;
 sim.state.skills.ricochet = rank;
 sim.state.timeStopRemaining = 2;
 const line = Array.from({length: 7}, (_, index) => sim.spawnEnemy('slime', player.x, player.y - 50 - index * 45)!);
 for (const mob of line) mob.hp = mob.maxHp = 1000;
 sim.update(.05);
 expect(line.every(mob => mob.hp === 1000)).toBe(true);
 sim.update(.05);
 const damage = line.map(mob => mob.maxHp - mob.hp);
 expect(damage.filter(value => value > 0)).toHaveLength(hits);
 for (let i = 1; i < hits; i++) expect(damage[i]).toBeCloseTo(damage[i - 1] * .9);
});

it('starts the lightning at the first collision along the flight path, even when a different enemy was aimed at', () => {
 const sim = new GameSimulation('archer', parseSave(null), () => .5);
 const { player, skills } = sim.state;
 skills.ricochet = 1;
 sim.state.timeStopRemaining = 1;
 const aim = sim.spawnEnemy('slime', player.x, player.y - 120)!;
 const cues: string[] = [];
 sim.onSound = cue => cues.push(cue);
 sim.update(.05);
 const shot = sim.state.projectiles.find(p => p.skillShot === 'ricochet')!;
 expect(shot).toMatchObject({ kind: 'arrow', x: player.x });
 expect(shot.y).toBeLessThan(player.y);
 expect(cues).toEqual(['ricochet']);
 expect(sim.state.effects).toHaveLength(0);

 // Reversed insertion order puts both new bodies inside the same swept frame.
 const far = sim.spawnEnemy('slime', player.x, shot.y - 30)!;
 const near = sim.spawnEnemy('slime', player.x, shot.y - 25)!;
 const contactY = near.y + near.radius + shot.radius;
 for (const mob of [aim, far, near]) mob.hp = mob.maxHp = 1000;
 sim.update(.05);
 expect(near.hp).toBeLessThan(far.hp);
 expect(far.hp).toBeLessThan(aim.hp);
 expect(cues).toEqual(['ricochet', 'ricochetImpact']);
 const arcs = sim.state.effects.filter(e => e.kind === 'ricochet');
 expect(arcs).toHaveLength(2);
 expect(arcs[0]).toMatchObject({ x: player.x, x2: far.x, y2: far.y });
 expect(arcs[0].y).toBeCloseTo(contactY);
 expect(arcs[1]).toMatchObject({ x: far.x, y: far.y, x2: aim.x, y2: aim.y });
});

it('lets a dodged lightning arrow expire at its range without discharging', () => {
 const sim = new GameSimulation('archer', parseSave(null), () => .5);
 const { player, skills } = sim.state;
 skills.ricochet = 1;
 sim.state.timeStopRemaining = 2;
 const aim = sim.spawnEnemy('slime', player.x, player.y - 200)!;
 const beyond = sim.spawnEnemy('slime', player.x, player.y - 425)!;
 const cues: string[] = [];
 sim.onSound = cue => cues.push(cue);
 sim.update(.05);
 aim.x += 100;
 frames(sim, 1.1);
 expect(cues).toEqual(['ricochet']);
 expect(sim.state.projectiles.some(p => p.skillShot === 'ricochet')).toBe(false);
 expect(beyond.hp).toBe(beyond.maxHp);
});

it('holds a mastered explosion field for five seconds', () => {
 const sim = new GameSimulation('archer', parseSave(null), () => .5);
 const { player, skills } = sim.state;
 const target = sim.spawnEnemy('brute', player.x, player.y - 32)!;
 target.speed = 0;
 target.hp = target.maxHp = 1000;
 skills.blastArrow = 4;
 sim.update(.05);
 const field = sim.state.groundFields[0];
 expect(field.remaining).toBe(5);
 delete skills.blastArrow;
 frames(sim, 4.9);
 expect(sim.state.groundFields).toContain(field);
 frames(sim, .15);
 expect(sim.state.groundFields).not.toContain(field);
});

it('deals one burn tick per half second in overlapping fields with different strengths and start times', () => {
 const sim = new GameSimulation('archer', parseSave(null), () => .5);
 const { player } = sim.state;
 const enemy = sim.spawnEnemy('brute', player.x, player.y - 440)!;
 enemy.hp = enemy.maxHp = 1000;
 sim.state.timeStopRemaining = 3;
 const area = { kind: 'burn' as const, x: enemy.x, groundY: enemy.y, radius: 65 };
 sim.state.groundFields.push({...area, damage: 2, remaining: 1});
 frames(sim, .25);
 sim.state.groundFields.push({...area, damage: 7, remaining: .75});
 frames(sim, .25);
 expect(enemy.hp).toBe(993);
 frames(sim, .25);
 expect(enemy.hp).toBe(993);
 frames(sim, .25);
 expect(enemy.hp).toBe(986);
});

it.each(['boss', 'elite', 'regular'] as const)('prioritizes %s for deadeye and breaks ties by remaining health', priority => {
 const sim = new GameSimulation('archer', parseSave(null), () => .5);
 Object.assign(sim, { attackTimer: 999 });
 const { player } = sim.state;
 sim.state.skills.deadeye = 1;
 sim.state.timeStopRemaining = 2;
 const far = sim.spawnEnemy('brute', player.x, player.y - 300)!;
 const chosen = sim.spawnEnemy(priority === 'boss' ? 'boss' : 'brute', player.x, player.y - 200)!;
 const weak = sim.spawnEnemy(priority === 'boss' ? 'briar' : 'brute', player.x, player.y - 90)!;
 const outOfRange = sim.spawnEnemy('warden', player.x, player.y - 460)!;
 chosen.hp = priority === 'regular' ? 200 : 120;
 far.hp = priority === 'regular' ? 110 : 400;
 weak.hp = 100;
 if (priority !== 'regular') weak.elite = chosen.elite = true;
 if (priority === 'boss') far.elite = true;
 sim.update(.05);
 const shot = sim.state.projectiles.find(shot => shot.target === chosen.id);
 expect(shot).toMatchObject({ kind: 'arrow', damage: 90 });
 expect(chosen.hp).toBe(priority === 'regular' ? 200 : 120);
 expect(sim.state.effects.some(effect => effect.kind === 'deadeye')).toBe(false);
 sim.update(.05);
 sim.update(.05);
 expect(sim.state.effects.some(effect => effect.kind === 'deadeye')).toBe(true);
 expect(chosen.hp).toBe((priority === 'regular' ? 200 : 120) - 90);
 expect(far.hp).toBe(priority === 'regular' ? 110 : 400);
 expect(weak.hp).toBe(100);
 expect(outOfRange.hp).toBe(outOfRange.maxHp);
});

it('parries an imminent shot without a melee target during basic attack recovery', () => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 const { player } = sim.state;
 const target = sim.spawnEnemy('slime', player.x, player.y - 60)!;
 target.hp = 1;
 frames(sim, .15);
 expect(target.hp).toBeLessThanOrEqual(0);
 const arrow = { id: 901, x: player.x + 32, y: player.y, kind: 'enemy' as const, vx: -360, vy: 0, pierce: 1, damage: 25, radius: 4, life: 1, hit: new Set<number>() };
 const outgoing = { ...arrow, id:902, vx:360 };
 sim.state.projectiles.push(arrow, outgoing);
 sim.update(.05);
 expect(sim.state.projectiles).not.toContain(arrow);
 expect(sim.state.projectiles).toContain(outgoing);
 expect(outgoing.life).toBeGreaterThan(0);
 expect(player.hp).toBe(player.maxHp);
 expect(sim.state.effects.filter(effect => effect.kind === 'slash')).toHaveLength(2);
});

it('rank-four damage improves only the selected offensive skill', () => {
 const cast = (rank: number) => {
  const sim = new GameSimulation('mage', parseSave(null), () => .5);
  sim.state.skills.fire = rank;
  sim.state.timeStopRemaining=4;
  Object.assign(sim,{attackTimer:999});
  const target = sim.spawnEnemy('brute', 216, 450)!;
  target.hp = 10000;
  sim.update(.05);
  frames(sim,2);
  return { dealt: 10000 - target.hp, weaponDamage: sim.damage };
 };
 const base = cast(3), mastered = cast(4);
 expect(mastered.dealt).toBeGreaterThan(base.dealt);
 expect(mastered.weaponDamage).toBe(base.weaponDamage);
});

it.each(['warrior', 'archer', 'mage'] as const)('applies the same incoming and outgoing damage for %s', hero => {
 const sim = new GameSimulation(hero, parseSave(null), () => .5);
 for (const kind of ['brute', 'boss', 'briar', 'warden'] as const) {
  const target = sim.spawnEnemy(kind, 216, 150)!;
  sim.damageEnemy(target, 10);
  expect(target.maxHp - target.hp).toBe(10);
  if (kind === 'boss') {
   target.paired = true;
   sim.damageEnemy(target, 10);
   expect(target.maxHp - target.hp).toBe(20);
  }
 }
 const p = sim.state.player;
 const contact = sim.spawnEnemy('slime', p.x, p.y)!;
 const skeleton = sim.spawnEnemy('skeleton', p.x, p.y - 90)!;
 skeleton.timer = 0;
 const before = p.hp;
 sim.update(.025);
 expect(before - p.hp).toBeCloseTo(contact.damage);
 expect(sim.state.projectiles.find(shot => shot.kind === 'enemy')?.damage).toBe(skeleton.damage);
});

it('keeps single-target and area spells distinct with the same damage rules', () => {
 const cast = (skill: 'fire' | 'runeCross') => {
  const sim = new GameSimulation('mage', parseSave(null), () => .5);
  const targets = [
   sim.spawnEnemy('brute', 216, 441)!,
   sim.spawnEnemy('brute', 270, 441)!,
   sim.spawnEnemy('slime', 162, 441)!,
  ];
  sim.state.skills[skill] = 1;
  sim.state.timeStopRemaining=3;
  Object.assign(sim,{attackTimer:999});
  for (const t of targets) t.hp=t.maxHp=500;
  sim.update(.05);
  if (skill==='fire') frames(sim,2);
  return targets.map(target => (target.maxHp - target.hp) / attackSkillStats(skill,1,sim.power,sim.haste).damage);
 };
 const focused = cast('fire'), area = cast('runeCross');
 expect(focused[0]).toBeCloseTo(1);
 expect(focused.slice(1)).toEqual([0, 0]);
 for (const multiplier of area) expect(multiplier).toBeCloseTo(1);
});

 it('retains the bow pierce with falloff on each subsequent target', () => {
  const sim = new GameSimulation('archer', parseSave(null), () => .5);
  sim.state.weaponLevel = 2;
  const front = sim.spawnEnemy('brute', 216, 460)!;
  const back = sim.spawnEnemy('brute', 216, 398)!;
  for (const enemy of [front, back]) enemy.speed = 0;
  frames(sim, .4);
  expect(front.maxHp - front.hp).toBeCloseTo(sim.damage);
  expect(back.maxHp - back.hp).toBeCloseTo(sim.damage * .94);
 });

 it.each([2, Infinity])('uses first contact in one tick with a pierce limit of %s', pierce => {
  const sim = new GameSimulation('archer', parseSave(null), () => .5);
  sim.state.timeStopRemaining = 1;
  const last = sim.spawnEnemy('brute', 266, 200)!;
  const second = sim.spawnEnemy('slime', 243, 212)!;
  // Its center is farther away, but its larger radius intersects the path first.
  const first = sim.spawnEnemy('brute', 251, 200)!;
  sim.state.projectiles.push({
   id: 1001, x: 220, y: 200, vx: 500, vy: 0, radius: 4, damage: 10,
   kind: 'arrow', life: 1, pierce, pierceScale: .94, hit: new Set(),
  });

  sim.update(.05);

  expect(first.maxHp - first.hp).toBeCloseTo(10);
  expect(second.maxHp - second.hp).toBeCloseTo(9.4);
  expect(last.maxHp - last.hp).toBeCloseTo(pierce === 2 ? 0 : 8.836);
 });

 it('scales blastArrow to 70% radius and limits maxed haste builds to at most 2 overlapping burn fields', () => {
  expect(SKILLS.blastArrow.radius).toBe(52);
  expect(SKILLS.blastArrow.radiusPerLevel).toBe(29);
  const sim = new GameSimulation('archer', parseSave(null), () => .5);
  sim.state.skills.blastArrow = 4;
  sim.state.passives.haste = 5;
  sim.state.timeStopRemaining = 20;
  let maxFields = 0;
  for (let step = 0; step < 300; step++) {
   const target = sim.spawnEnemy('brute', 216, 420)!;
   target.hp = target.maxHp = 10000;
   sim.update(.05);
   maxFields = Math.max(maxFields, sim.state.groundFields.filter(f => f.kind === 'burn').length);
   sim.state.enemies = [];
  }
  expect(maxFields).toBeLessThanOrEqual(2);
 });

 it('tags skeleton shots with the enemy-arrow sprite while keeping enemy projectile collisions', () => {
  const sim = new GameSimulation('warrior', parseSave(null), () => .5);
  const { player } = sim.state;
  const skeleton = sim.spawnEnemy('skeleton', player.x, player.y - 120)!;
  skeleton.timer = 0;
  sim.update(.025);
  const arrow = sim.state.projectiles.find(shot => shot.kind === 'enemy');
  expect(arrow?.sprite).toBe('enemy-arrow');
 });

 it('adds current and maximum health at each vitality rank and regenerates once per interval in combat', () => {
  const sim = new GameSimulation('mage', parseSave(null), () => 0);
  Object.assign(sim, { spawnTimer: 999 });
  const {player} = sim.state;
  let max = player.maxHp = 200;
  player.hp = 100;
  for (const [rank, bonus] of [30,30,30,30,30].entries()) {
   const hp = player.hp;
   sim.gainXp(sim.state.xpNext);
   const choice = availableUpgrades(sim.state).find(option => option.id === 'passive:vitality')!;
   sim.state.choices = [choice];
   expect(sim.chooseUpgrade(choice.id)).toBe(true);
   max += bonus;
   expect(player.maxHp).toBe(max);
   expect(player.hp).toBe(hp + bonus);
   sim.pause();
   sim.update(.05);
   sim.resume();
   const steps = (5 - rank) * 20;
   for (let i = 1; i < steps; i++) sim.update(.05);
   expect(player.hp).toBe(hp + bonus);
   sim.update(.05);
   expect(player.hp).toBe(hp + bonus + 1);
  }
  player.hp = player.maxHp;
  for (let i = 0; i < 20; i++) sim.update(.05);
  expect(player.hp).toBe(player.maxHp);
 });

it.each([
 ['warrior', 'twinCut'], ['archer', 'forkShot'], ['mage', 'duskSeal'],
] as const)('%s new attack hits its intended targets at all four ranks', (hero, skill) => {
 for (const rank of [1, 2, 3, 4]) {
  const sim = new GameSimulation(hero, parseSave(null), () => .5);
  Object.assign(sim, { spawnTimer: 999, attackTimer: 999 });
  const p = sim.state.player;
  const enemies = [35, 55, 72, 490].map((dy, i) => {
   const enemy = sim.spawnEnemy('brute', p.x, p.y - dy)!;
   enemy.hp = enemy.maxHp = 2000 - 200 * i;
   return enemy;
  });
  sim.state.skills[skill] = rank;
  sim.state.timeStopRemaining = 1;
  sim.update(.01);
  const damage = attackSkillStats(skill, rank, sim.power, sim.haste).damage;
  if(hero==='archer') expect(sim.state.moonString?.anchor.y).toBe(p.y-72);
  const hits = hero === 'warrior' ? [2,0,0,0] : hero === 'archer' ? [1,1,1,0] : [0,0,1,0];
  enemies.forEach((enemy, i) => expect(enemy.maxHp - enemy.hp).toBeCloseTo(damage * hits[i]));
  expect(sim.state.effects.some(effect => effect.kind === (skill==='forkShot'?'shotImpact':skill))).toBe(true);
 }
});

it.each([
 [0, 0], [1, .05], [2, .10], [3, .15],
])('applies rank %i evasion probability to real enemy projectile collisions', (rank, chance) => {
 const hit = (roll: number) => {
  const sim = new GameSimulation('archer', parseSave(null), () => roll);
  Object.assign(sim, { spawnTimer: 999, attackTimer: 999 });
  sim.state.passives.speed = rank;
  const { player, projectiles } = sim.state;
  projectiles.push({ id: 1, x: player.x, y: player.y - 15, vx: 0, vy: 380, radius: 4,
   damage: 12, life: 1, kind: 'enemy', hit: new Set(), pierce: 1 });
  sim.update(.025);
  expect(projectiles[0]?.life ?? 0).toBe(0);
  return sim.state;
 };
 const missed = hit(chance);
 expect(missed.player.hp).toBe(missed.player.maxHp - 12);
 if (chance > 0) {
  const dodged = hit(chance - .001);
  expect(dodged.player.hp).toBe(dodged.player.maxHp);
  expect(dodged.effects).toContainEqual(expect.objectContaining({ text: '회피', color: 0xff595e }));
 }
});

it.each(['slime', 'boss', 'briar', 'warden'] as const)('only regular contact damage can be evaded (%s)', kind => {
 const sim = new GameSimulation('archer', parseSave(null), () => 0);
 Object.assign(sim, { spawnTimer: 999, attackTimer: 999 });
 sim.state.passives.speed = 3;
 const { player } = sim.state;
 sim.spawnEnemy(kind, player.x, player.y - 2);
 sim.update(.025);
 expect(player.hp === player.maxHp).toBe(kind === 'slime');
});

it.each(['ground','charge','slam','projectile'] as const)('does not evade direct %s damage', cause => {
 const sim = new GameSimulation('archer', parseSave(null), () => 0);
 sim.state.passives.speed = 3;
 sim.damagePlayer(12, cause, sim.state.player);
 expect(sim.state.player.hp).toBe(sim.state.player.maxHp - 12);
});

it('evolved mage shards scatter and all return to a lone surviving target', () => {
 const sim = new GameSimulation('mage', parseSave(null), () => .5);
 const {player} = sim.state;
 const target = sim.spawnEnemy('brute', player.x, player.y - 110)!;
 target.hp = target.maxHp = 10000;
 sim.state.weaponLevel = 5;
 sim.state.evolved = true;
 sim.state.timeStopRemaining = 3;
 Object.assign(sim, {spawnTimer:999, attackTimer:0});
 sim.update(.025);
 Object.assign(sim, {attackTimer:999});
 for (let i = 0; i < 100; i++) sim.update(.025);
 expect(target.maxHp - target.hp).toBeCloseTo(sim.damage * 2);
});

it('evolved archer reaches enemies beyond the former fifth-hit cap', () => {
 const sim = new GameSimulation('archer', parseSave(null), () => .5);
 const {player} = sim.state;
 sim.state.evolved = true;
 sim.state.weaponLevel = 5;
 sim.state.timeStopRemaining = 3;
 Object.assign(sim, {spawnTimer:999, attackTimer:0});
 const targets = Array.from({length:7}, (_, i) => {
  const target = sim.spawnEnemy('brute', player.x, player.y - 40 * (i + 1))!;
  target.hp = target.maxHp = 10000;
  return target;
 });
 sim.update(.025);
 Object.assign(sim, {attackTimer:999});
 for (let i = 0; i < 35; i++) sim.update(.025);
 expect(targets.every(target => target.hp < target.maxHp)).toBe(true);
});

it('evolved warrior launches a short piercing blade instead of damaging at cast time', () => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 sim.state.weaponLevel = 5;
 sim.state.evolved = true;
 sim.state.timeStopRemaining = 2;
 Object.assign(sim, {spawnTimer:999, attackTimer:0});
 const p = sim.state.player;
 const targets = [45,135,225].map(distance => {
  const enemy = sim.spawnEnemy('brute',p.x,p.y-distance)!;
  enemy.hp = enemy.maxHp = 10000;
  return enemy;
 });
 sim.update(.025);
 expect(sim.state.projectiles.some(shot => shot.evolution === 'blade')).toBe(true);
 expect(targets[0].hp).toBe(10000);
 Object.assign(sim,{attackTimer:999});
 for (let i=0; i<30; i++) sim.update(.025);
 expect(targets.map(enemy=>Math.round(enemy.maxHp-enemy.hp))).toEqual([Math.round(sim.damage),Math.round(sim.damage),0]);
});

it('arrow rain hits at 0.4, 0.8 and 1.2 seconds and divides total damage between the waves', () => {
 const impacts: string[] = [];
 const sim = new GameSimulation('archer', parseSave(null), () => .5);
 Object.assign(sim, {spawnTimer:999, attackTimer:999});
 sim.onSound = cue => { if (cue === 'rainImpact') impacts.push(cue); };
 sim.state.skills.rain = 1;
 sim.state.timeStopRemaining = 4;
 const { player } = sim.state;
 const target = sim.spawnEnemy('brute', player.x, player.y - 120)!;
 const outside = sim.spawnEnemy('brute', player.x + 70, target.y)!;
 for (const enemy of [target, outside]) enemy.hp = enemy.maxHp = 1000;
 const dt = 1 / 120;
 sim.update(dt);
 expect(sim.state.hazards[0].radius).toBe(40);
 for (let frame = 1; frame <= 180; frame++) {
  if (frame > 1) sim.update(dt);
  const hits = Math.min(3, Math.floor(frame / 48));
  expect(impacts).toHaveLength(hits);
  expect(target.hp).toBeCloseTo(1000 - 9.6 * hits);
  expect(outside.hp).toBe(1000);
 }
});

it.each([['skeleton','enemy-arrow'], ['boss','grorm-orb']] as const)(
 'wind ward rank one gives time to dodge a real %s shot',
 (kind, sprite) => {
  const trial = (rank: number, moveAfter = Infinity) => {
   const sim = new GameSimulation('archer', parseSave(null), () => .5);
   Object.assign(sim, {spawnTimer:999, attackTimer:999});
   sim.state.skills.windWard = rank;
   const {player} = sim.state;
   const enemy = sim.spawnEnemy(kind, player.x, player.y - (kind === 'boss' ? 160 : 110))!;
   enemy.speed = 0;
   enemy.timer = 0;
   const dt = 1 / 120;
   let firstHit = Infinity;
   const boundary = 1.55;
   for (let frame = 0; frame < boundary / dt; frame++) {
    sim.update(dt, {x:sim.state.elapsed >= moveAfter ? 1 : 0,y:0});
    if (frame === 0) {
     expect(sim.state.projectiles.some(shot=>shot.sprite === sprite)).toBe(true);
     enemy.timer = 999;
    }
    if (player.hp < player.maxHp) { firstHit = sim.state.elapsed; break; }
   }
   return firstHit;
  };
  const normal = trial(0), slowed = trial(1);
  expect(Number.isFinite(normal)).toBe(true);
  expect(Number.isFinite(slowed)).toBe(true);
  expect(slowed - normal).toBeGreaterThan(.24);
  expect(trial(1, normal - .05)).toBe(Infinity);
 }
);

it('slows only the portion of a projectile step inside wind ward and restores speed outside', () => {
 const sim = new GameSimulation('archer', parseSave(null), () => .5);
 Object.assign(sim,{spawnTimer:999,attackTimer:999});
 const {player,projectiles} = sim.state;
 sim.state.skills.windWard = 1;
 const shot = {id:1, x:player.x-115, y:player.y, vx:100, vy:0, radius:4, damage:10, life:1,
  kind:'enemy' as const, hit:new Set<number>(), pierce:1};
 projectiles.push(shot);
 sim.update(.04);
 expect(shot.x).toBeCloseTo(player.x-112.26);
 expect(shot.life).toBeCloseTo(.9726);
 player.y += 150;
 sim.update(.04);
 expect(shot.x).toBeCloseTo(player.x-108.26);
 expect(shot.life).toBeCloseTo(.9326);
});


it('caps shield bash after bonuses, shoves healthy enemies and can finish wounded ones', () => {
 const save = parseSave(null);
 save.upgrades.attack = 20;
 const sim = new GameSimulation('warrior',save,()=>.5);
 const s=sim.state, p=s.player;
 Object.assign(sim,{spawnTimer:999,attackTimer:999});
 s.skills.bash=4;
 s.passives.power=5;
 s.relicStats.bossDamageBonus=.36;
 const normal=sim.spawnEnemy('slime',p.x,p.y-65)!;
 const elite=sim.spawnEnemy('brute',p.x+14,p.y-72)!;
 elite.elite=true;
 const wounded=sim.spawnEnemy('slime',p.x-14,p.y-75)!;
 for (const e of [normal,elite,wounded]) {
  e.speed=0;
  e.hp=e.maxHp=20;
 }
 wounded.hp=3;
 sim.update(1/30);
 for (const e of [normal,elite]) {
  expect(e.hp).toBeCloseTo(11);
  expect(p.y-e.y).toBeGreaterThan(350);
 }
 expect(wounded.hp).toBeLessThanOrEqual(0);
});

it.each(['brute','boss','briar','warden'] as const)('applies the same uncapped skill hit to %s without relics', kind => {
 for (const [hero,id] of [['mage','chain'],['warrior','bash'],['warrior','sunder'],['mage','fire']] as const) {
  const sim=new GameSimulation(hero,parseSave(null),()=>.5);
  const s=sim.state;
  Object.assign(sim,{spawnTimer:999,attackTimer:999});
  s.skills[id]=4;
  s.timeStopRemaining=4;
  const enemy=sim.spawnEnemy(kind,s.player.x,s.player.y-70)!;
  enemy.hp=enemy.maxHp=10000;
  sim.update(1/30);
  if (id==='fire') frames(sim,2);
  expect(enemy.maxHp-enemy.hp).toBeCloseTo(attackSkillStats(id,4,sim.power,sim.haste).damage);
 }
});

it('reaches separated targets within the new lightning arrow bounce distance', () => {
 const sim = new GameSimulation('archer',parseSave(null),()=>.5);
 const s=sim.state, p=s.player;
 Object.assign(sim,{spawnTimer:999,attackTimer:999});
 s.skills.ricochet=4;
 s.timeStopRemaining=1;
 const line=[50,180,320].map(d=>sim.spawnEnemy('brute',p.x,p.y-d)!);
 for (const e of line) e.hp=e.maxHp=1000;
 frames(sim,.3);
 expect(1000-line[1].hp).toBeCloseTo((1000-line[0].hp)*.9);
 expect(line[1].hp).toBeLessThan(1000);
 expect(line[2].hp).toBe(1000);
});


it('locks the sweep direction through a pause and rechecks moving targets at each cut', () => {
 const sim=new GameSimulation('warrior',parseSave(null),()=>.5);
 Object.assign(sim,{attackTimer:999,spawnTimer:999});
 const s=sim.state, p=s.player;
 s.skills.whirl=4;
 const front=sim.spawnEnemy('brute',p.x,p.y-50)!;
 const flank=sim.spawnEnemy('brute',p.x+70,p.y)!;
 for (const e of [front,flank]) { e.hp=e.maxHp=1000; e.speed=0; }
 const sounds:string[]=[];
 sim.onSound=cue=>sounds.push(cue);
 const total=attackSkillStats('whirl',4,sim.power,sim.haste).damage;
 sim.update(.01);
 sim.pause();
 frames(sim,1);
 expect(sounds).toEqual(['whirl']);
 sim.resume();
 front.y=p.y+60;
 flank.x=p.x; flank.y=p.y-90;
 s.timeStopRemaining=2;
 frames(sim,.17);
 expect(1000-flank.hp).toBeCloseTo(total*.3);
 frames(sim,.17);
 expect(1000-front.hp).toBeCloseTo(total*.3);
 expect(1000-flank.hp).toBeCloseTo(total*.7);
 expect(sounds).toEqual(['whirl','whirlReturn','whirlFinish']);
});

it('interrupts an ordinary rush and freezes actions and contact before slowing movement', () => {
 const sim=new GameSimulation('warrior',parseSave(null),()=>.5);
 Object.assign(sim,{attackTimer:999,spawnTimer:999});
 const s=sim.state, p=s.player;
 Object.assign(s,{act:3,actNode:'caldera_3'});
 s.skills.quake=4;
 const enemy=sim.spawnEnemy('goblin',p.x,p.y-125)!;
 enemy.hp=enemy.maxHp=1000; enemy.timer=0;
 sim.update(.05);
 expect(enemy.regionalMove).toBeUndefined();
 expect(enemy.stunnedUntil).toBeDefined();
 enemy.y=p.y-4;
 const health=p.hp;
 frames(sim,1.2);
 expect(p.hp).toBe(health);
 expect(enemy.y).toBe(p.y-4);
 enemy.y=p.y-110; enemy.timer=99;
 frames(sim,.3);
 const start=enemy.y;
 frames(sim,.5);
 expect(enemy.y-start).toBeCloseTo((enemy.speed*.28 + WORLD.enemyDrift)*.5);
});
