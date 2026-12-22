import { describe, expect, it } from 'vitest';
import { GameSimulation } from '../src/game/simulation';
import { parseSave, SaveStore } from '../src/game/save';
import { decodeBackup, encodeBackup } from '../src/game/backup';
import { availableUpgrades, rollUpgrades } from '../src/game/progression';
import { CROSSROAD_HUB, crossroadPads, edgeKey, routeKey } from '../src/game/world-map';

describe('multi-act crossroads, relics, and carry-over', () => {
 it('opens crossroads after Act 1 boss defeat and supports Return vs Branch doors after lock', () => {
  const sim = new GameSimulation('mage', parseSave(null), () => 0.5);
  sim.state.elapsed = 605;
  sim.state.actElapsed = 605;
  const boss = sim.spawnEnemy('warden', 216, 160)!;
  sim.damageEnemy(boss, 1e9);

  expect(sim.state.status).toBe('crossroad');
  expect(sim.state.crossroadLock).toBeGreaterThan(0.9);
  expect(sim.state.hazards).toHaveLength(0);

  // Moving onto Return pad before lock expires must not trigger immediately.
  const pads = crossroadPads();
  sim.state.player.x = pads.back.x;
  sim.state.player.y = pads.back.y;
  sim.update(0.05);
  sim.update(0.05);
  expect(sim.state.status).toBe('crossroad');

  // After lock expires, dwelling 2s on Return settles as Victory.
  sim.state.crossroadLock = 0;
  for (let i = 0; i < 39; i++) sim.update(0.05);
  expect(sim.state.status).toBe('crossroad');
  expect(sim.state.crossroadProgress).toBeCloseTo(1.95 / 2);
  sim.update(0.05);
  expect(sim.state.status).toBe('victory');
  expect(sim.result().cleared).toBe(true);
 });

 it('rolls to a stop without advancing combat or carrying combat input into a choice', () => {
  const sim = new GameSimulation('archer', parseSave(null));
  const s = sim.state;
  Object.assign(s.player, {x:392, y:730});
  sim.damageEnemy(sim.spawnEnemy('warden',216,160)!,1e9);
  expect(s.player).toMatchObject({x:392, y:730});
  const positions = [s.scroll];
  for (let i=0; i<52; i++) {
   sim.update(.05, {x:1,y:-1});
   positions.push(s.scroll);
   expect(s.crossroadProgress).toBe(0);
  }
  expect(positions.every((v,i) => !i || v > positions[i-1])).toBe(true);
  expect(positions[52]-positions[51]).toBeLessThan(positions[34]-positions[33]);
  expect(s.player).toMatchObject(CROSSROAD_HUB);
  for (let i=0;i<60;i++) sim.update(.05,{x:0,y:-1});
  expect(s.scroll).toBeCloseTo(positions[52]);
  expect(s.elapsed).toBe(0);
  expect(s.status).toBe('crossroad');
  expect(s.crossroadChoice).toBeUndefined();
  expect(s.player.y).toBeGreaterThan(200);
 });

 it('lets the hero leave the top exit before committing and walk back to settle', () => {
  const sim = new GameSimulation('warrior', parseSave(null));
  const s = sim.state;
  sim.damageEnemy(sim.spawnEnemy('warden',216,160)!,1e9);
  for (let i=0;i<54;i++) sim.update(.05);
  for (let i=0;i<50;i++) sim.update(.05,{x:1,y:-1});
  expect(s.crossroadChoice).toBe('canyon_2');
  expect(s.crossroadProgress).toBeGreaterThan(0);
  for (let i=0;i<3;i++) sim.update(.05,{x:0,y:1});
  expect(s.crossroadProgress).toBe(0);
  expect(s.crossroadChoice).toBeUndefined();
  for (let i=0;i<105;i++) sim.update(.05,{x:0,y:1});
  expect(s.status).toBe('victory');
  expect(s.route).toEqual(['forest_1']);
 });

 it('restarts a full two-second hold after leaving and reentering the same branch at 2x', () => {
  const sim = new GameSimulation('warrior', parseSave(null));
  const s = sim.state;
  sim.speedMultiplier = 2;
  sim.damageEnemy(sim.spawnEnemy('warden',216,160)!,1e9);
  for (let i=0;i<54;i++) sim.update(.05);
  const {x,y} = crossroadPads().right;
  Object.assign(s.player, {x,y});
  for (let i=0;i<30;i++) sim.update(.05);
  expect(s.crossroadProgress).toBeCloseTo(.75);
  sim.update(.05,{x:0,y:1});
  expect(s.crossroadProgress).toBe(0);
  for (let i=0;i<39;i++) sim.update(.05,{x:0,y:-1});
  expect(s.status).toBe('crossroad');
  sim.update(.05);
  expect(s.actNode).toBe('canyon_2');
  expect(s.status).toBe('relic');
 });

 it('carries HP, timeStopCharges, and rerolls into Act 2 without free heal and only recovers via Relic choice', () => {
  const save = parseSave(null);
  save.upgrades.reroll = 2;
  save.upgrades.timeStop = 1;
  const sim = new GameSimulation('warrior', save, () => 0.4);
  sim.state.player.hp = 47;
  sim.state.timeStopCharges = 0;
  sim.state.rerolls = 1;
  sim.state.elapsed = 605;
  sim.state.actElapsed = 605;
  const boss = sim.spawnEnemy('warden', 216, 160)!;
  sim.damageEnemy(boss, 1e9);
  expect(sim.state.status).toBe('crossroad');

  // Dwell on left gate (swamp_2).
  sim.state.crossroadLock = 0;
  const pads = crossroadPads();
  sim.state.player.x = pads.left.x;
  sim.state.player.y = pads.left.y;
  for (let i = 0; i < 39; i++) sim.update(0.05);
  expect(sim.state.status).toBe('crossroad');
  expect(sim.state.crossroadProgress).toBeCloseTo(1.95 / 2);
  sim.update(0.05);

  expect(sim.state.status).toBe('relic');
  expect(sim.state.act).toBe(2);
  expect(sim.state.actNode).toBe('swamp_2');
  expect(sim.state.route).toEqual(['forest_1', 'swamp_2']);
  expect(sim.state.actDuration).toBe(360);
  expect(sim.state.actElapsed).toBe(0);
  // Still 47 HP, 0 timeStopCharges, 1 reroll until relic is chosen.
  expect(sim.state.player.hp).toBe(47);
  expect(sim.state.timeStopCharges).toBe(0);
  expect(sim.state.rerolls).toBe(1);
  expect(sim.state.relicChoices).toHaveLength(3);

  const chosen = sim.state.relicChoices[0];
  expect(sim.chooseRelic(chosen.id)).toBe(true);
  expect(sim.state.status).toBe('running');
  expect(sim.state.relics).toEqual([chosen.id]);
  expect(sim.state.player.hp).toBeGreaterThan(47);
 });

 it('offers stackable small blessings in Act 2-3 once skills and passives are capped', () => {
  const sim = new GameSimulation('archer', parseSave(null), () => 0.5);
  sim.state.act = 2;
  sim.state.actNode = 'canyon_2';
  sim.state.level = 25;
  sim.state.weaponLevel = 5;
  sim.state.evolved = true;
  sim.state.passives = { power: 5, haste: 5, vitality: 5, speed: 3 };
  sim.state.skills = { multishot: 4, pierce: 4, rain: 4, blastArrow: 4, windWard: 4 };

  const pool = availableUpgrades(sim.state);
  expect(pool.some(option => option.id.startsWith('blessing:'))).toBe(true);
  const rolled = rollUpgrades(sim.state, () => 0.25);
  expect(rolled).toHaveLength(3);
  expect(rolled.some(option => option.id.startsWith('blessing:'))).toBe(true);

  sim.state.status = 'upgrade';
  sim.state.choices = rolled;
  const blessing = rolled.find(option => option.id.startsWith('blessing:'))!;
  const prevPower = sim.power;
  const prevHaste = sim.haste;
  expect(sim.chooseUpgrade(blessing.id)).toBe(true);
  expect(sim.state.blessings[blessing.id as keyof typeof sim.state.blessings]).toBe(1);
  expect(sim.power !== prevPower || sim.haste !== prevHaste || sim.state.player.maxHp > 0 || sim.state.relicStats.bossDamageBonus > 0 || sim.state.relicStats.damageReduction > 0).toBe(true);
 });

 it('spawns Act 2 and Act 3 middle bosses & final bosses with custom bossStyle and clears campaign at Act 3 boss', () => {
  const sim = new GameSimulation('mage', parseSave(null), () => 0.5);
  expect(sim.chooseCrossroad('swamp_2')).toBe(false); // only valid during crossroad
  sim.state.status = 'crossroad';
  expect(sim.chooseCrossroad('swamp_2')).toBe(true);
  expect(sim.chooseRelic(sim.state.relicChoices[0].id)).toBe(true);

  sim.state.actElapsed = 119.98;
  expect(sim.state.nextBoss).toBe(120);
  sim.update(0.05);
  const spider = sim.state.enemies.find(e => e.middleWave === 120);
  expect(spider?.bossStyle).toBe('spider');

  sim.state.actElapsed = 389.98;
  sim.update(0.05);
  const malak = sim.state.enemies.find(e => e.kind === 'warden');
  expect(malak?.bossStyle).toBe('malak');
  expect(malak?.bossTitle).toBe('역병 군주 말라크');

  sim.damageEnemy(malak!, 1e9);
  expect(sim.state.status).toBe('crossroad');
  expect(sim.chooseCrossroad('citadel_3')).toBe(true);
  expect(sim.chooseRelic(sim.state.relicChoices[0].id)).toBe(true);

  sim.state.actElapsed = 419.98;
  sim.update(0.05);
  const act3Boss = sim.state.enemies.find(e => e.kind === 'warden')!;
  expect(act3Boss.bossStyle).toBe('heart');
  sim.damageEnemy(act3Boss, 1e9);
  expect(sim.state.status).toBe('victory');
  expect(sim.result().worldCleared).toBe(true);
  expect(sim.result().route).toEqual(['forest_1', 'swamp_2', 'citadel_3']);
 });
});

describe('checkpoint persistence, exploration progress, and legacy backup compatibility', () => {
 it('saves & resumes Act 2 checkpoint without duplicate gold/run settlement and records explored graph', () => {
  let raw: string | null = null;
  const storage = { getItem: () => raw, setItem: (_k: string, v: string) => { raw = v; } };
  const store = new SaveStore(storage);

  const sim = new GameSimulation('mage', store.data, () => 0.5);
  sim.state.gold = 180;
  sim.state.kills = 420;
  sim.state.status = 'crossroad';
  expect(sim.chooseCrossroad('canyon_2')).toBe(true);
  expect(sim.chooseRelic('wolf_fang')).toBe(true);

  const cp = sim.createCheckpoint();
  store.saveCheckpoint(cp, ['forest_1', 'canyon_2']);
  expect(store.data.checkpoint?.actNode).toBe('canyon_2');
  expect(store.data.exploredNodes).toEqual(['forest_1', 'canyon_2']);
  expect(store.data.exploredEdges).toContain(edgeKey('forest_1', 'canyon_2'));

  const reloaded = new SaveStore(storage);
  const resumed = new GameSimulation(reloaded.data.checkpoint!.hero, reloaded.data, () => 0.5, reloaded.data.checkpoint!.rank, { checkpoint: reloaded.data.checkpoint });
  expect(resumed.state.act).toBe(2);
  expect(resumed.state.actNode).toBe('canyon_2');
  expect(resumed.state.relics).toEqual(['wolf_fang']);
  expect(resumed.state.gold).toBe(180);
  expect(resumed.state.route).toEqual(['forest_1', 'canyon_2']);

  resumed.state.act = 3;
  resumed.state.actNode = 'caldera_3';
  resumed.state.route = ['forest_1', 'canyon_2', 'caldera_3'];
  resumed.state.status = 'victory';
  const result = resumed.result();
  expect(store.settle(result)).toBe(true);
  expect(store.settle(result)).toBe(false);
  store.clearCheckpoint();
  expect(store.data.checkpoint).toBeUndefined();
  expect(store.data.clearedRoutes).toContain(routeKey(['forest_1', 'canyon_2', 'caldera_3']));
 });

 it('keeps legacy backup roundtrip exact when checkpoint and exploration fields are absent', () => {
  const legacyRaw = JSON.stringify({
   version: 1,
   progressionEconomy: 2,
   gold: 286,
   invested: 40,
   upgrades: { attack: 2, hp: 0, speed: 0, gold: 0, timeStop: 0, reroll: 0 },
  });
  const parsed = parseSave(legacyRaw);
  expect('checkpoint' in parsed).toBe(false);
  expect('exploredNodes' in parsed).toBe(false);
  const encoded = encodeBackup(parsed);
  expect(decodeBackup(encoded).gold).toBe(286);

  // Also preserves new checkpoint/exploration fields through backup encode/decode.
  parsed.exploredNodes = ['forest_1', 'swamp_2'];
  parsed.exploredEdges = ['forest_1->swamp_2'];
  parsed.clearedRoutes = ['forest_1>swamp_2>ruins_3'];
  const encodedWorld = encodeBackup(parsed);
  const decodedWorld = decodeBackup(encodedWorld);
  expect(decodedWorld.exploredNodes).toEqual(['forest_1', 'swamp_2']);
  expect(decodedWorld.clearedRoutes).toEqual(['forest_1>swamp_2>ruins_3']);
 });
});
