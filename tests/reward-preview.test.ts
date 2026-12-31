import { expect, it } from 'vitest';
import { RewardPreview } from '../src/game/reward-preview';
import { parseSave, SaveStore } from '../src/game/save';
import { GameSimulation } from '../src/game/simulation';

it.each(['warrior', 'archer', 'mage'] as const)('%s can revive once from 8:00 or any later act', hero => {
 const sim = new GameSimulation(hero, parseSave(null));
 const trial = new RewardPreview(sim);
 const s = sim.state;
 expect(trial.revive()).toBe(false);
 s.elapsed = 479.99;
 sim.damagePlayer(1e6);
 expect(trial.revive()).toBe(false);
 s.elapsed = 480;
 expect(trial.revive()).toBe(true);
 expect(s.player.hp).toBe(Math.ceil(s.player.maxHp / 2));
 expect(s.player.invincible).toBe(2);
 sim.damagePlayer(1e6);
 expect(s.status).toBe('running');
 s.player.invincible = 0;
 sim.damagePlayer(1e6);
 expect(trial.revive()).toBe(false);
});

it('healing spends the shared reward, including across checkpoint restore', () => {
 const save = parseSave(null);
 const sim = new GameSimulation('mage', save);
 const trial = new RewardPreview(sim);
 sim.state.player.hp--;
 sim.pause();
 expect(trial.heal()).toBe(false);
 sim.resume();
 sim.damageEnemy(sim.spawnEnemy('boss', 100, 100)!, 1e6);
 sim.pause();
 expect(trial.heal()).toBe(true);
 expect(sim.state.player.hp).toBe(sim.state.player.maxHp);
 sim.resume();
 sim.gainXp(sim.state.xpNext);
 expect(trial.canReroll).toBe(false);
 expect(trial.reroll()).toBe(false);
 expect(sim.state.rerolls).toBe(0);
 save.checkpoint = { ...sim.createCheckpoint(), act: 2, actNode: 'swamp_2', route: ['forest_1','swamp_2'], previewRewards: trial.uses };
 const cp = parseSave(JSON.stringify(save)).checkpoint!;
 expect(cp.previewRewards).toEqual({ unlocked: true, heal: true });
 const next = new GameSimulation('mage', save, Math.random, 0, { checkpoint: cp });
 const resumed = new RewardPreview(next, cp.previewRewards);
 next.damagePlayer(1e6);
 expect(resumed.revive()).toBe(false);
 expect(resumed.heal()).toBe(false);
});

it('an ordinary reroll does not spend the reward but a preview reroll does', () => {
 const sim = new GameSimulation('archer', parseSave(null));
 const trial = new RewardPreview(sim);
 sim.state.rerolls = 1;
 sim.gainXp(sim.state.xpNext);
 expect(trial.reroll()).toBe(false);
 expect(sim.rerollChoices()).toBe(true);
 expect(trial.reroll()).toBe(true);
 expect(trial.reroll()).toBe(false);
 sim.chooseUpgrade(sim.state.choices[0].id);
 sim.damageEnemy(sim.spawnEnemy('boss', 100, 100)!, 1e6);
 sim.state.player.hp--;
 sim.pause();
 expect(trial.heal()).toBe(false);
 sim.resume();
 sim.state.gold = 100;
 sim.damagePlayer(1e6);
 expect(trial.extraGold).toBe(0);
 sim.state.elapsed = 480;
 expect(trial.revive()).toBe(false);
});

it('offers gold only before 8:00 on defeat, never on victory or after reviving', () => {
 const sim = new GameSimulation('warrior', parseSave(null));
 const trial = new RewardPreview(sim);
 const s = sim.state;
 s.gold = 100;
 s.elapsed = 479.99;
 s.status = 'victory';
 expect(trial.extraGold).toBe(0);
 s.status = 'gameover';
 expect(trial.extraGold).toBe(50);
 s.elapsed = 480;
 expect(trial.extraGold).toBe(0);
 expect(trial.revive()).toBe(true);
 s.player.invincible = 0;
 sim.damagePlayer(1e6);
 expect(trial.extraGold).toBe(0);
 expect(trial.claimGold(sim.result())).toBe(false);
});

it.each([2,3] as const)('uses the whole expedition budget in act %i including legacy saves', act => {
 const sim = new GameSimulation('mage', parseSave(null));
 Object.assign(sim.state, { act, elapsed: 0, gold: 100, status: 'gameover' });
 expect(new RewardPreview(sim, { reroll:true, heal:true }).canRevive).toBe(false);
 const fresh = new RewardPreview(sim, { unlocked:true });
 expect(fresh.extraGold).toBe(0);
 expect(fresh.revive()).toBe(true);
});

it('only credits an already settled result, once, and never credits practice to save', () => {
 const store = new SaveStore(undefined, parseSave(null));
 const sim = new GameSimulation('archer', store.data);
 const trial = new RewardPreview(sim);
 sim.state.gold = 103;
 sim.damagePlayer(1e6);
 const result = sim.result();
 expect(trial.claimGold(result, store)).toBe(false);
 expect(store.settle(result)).toBe(true);
 expect(trial.claimGold(result, store)).toBe(true);
 expect(trial.claimGold(result, store)).toBe(false);
 expect(new RewardPreview(sim).claimGold(sim.result(), store)).toBe(false);
 expect(store.data.gold).toBe(154);
 expect(store.data.history[0].gold).toBe(154);
 expect(store.data.totalRuns).toBe(1);
 const practiceResult = sim.result();
 expect(new RewardPreview(sim).claimGold(practiceResult)).toBe(true);
 expect(practiceResult.gold).toBe(154);
 expect(store.data.gold).toBe(154);
});
