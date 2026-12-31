import type { GameSimulation } from './simulation';
import type { SaveStore } from './save';
import type { RunCheckpoint, RunResult } from './types';

export type Offer = 'revive' | 'heal' | 'reroll' | 'gold';

// Local simulation only. A real ad provider must verify completion separately.
export class RewardPreview {
 readonly uses: NonNullable<RunCheckpoint['previewRewards']>;
 bonus = 0;

 constructor(private sim: GameSimulation, saved?: RunCheckpoint['previewRewards']) {
  this.uses = { ...saved };
  sim.onMiddleBossDefeat = () => { this.uses.unlocked = true; };
 }

 // Old checkpoints may carry several usage flags. Unlocking healing alone costs nothing.
 private get spent() { return !!(this.bonus || this.uses.revive || this.uses.heal || this.uses.reroll); }
 private get earlyDefeat() {
  const s = this.sim.state;
  return s.act === 1 && s.elapsed < 480;
 }
 get canRevive() {
  const s = this.sim.state;
  return !this.spent && s.status === 'gameover' && !this.earlyDefeat;
 }
 get canHeal() {
  const s = this.sim.state;
  return !this.spent && !!this.uses.unlocked && s.player.hp < s.player.maxHp;
 }
 get canReroll() {
  return !this.spent && this.sim.state.rerolls === 0 && this.sim.hasRerollOptions;
 }
 get extraGold() {
  const s = this.sim.state;
  return !this.spent && this.earlyDefeat && s.status === 'gameover' ? Math.floor(s.gold / 2) : 0;
 }

 revive() {
  if (!this.canRevive) return false;
  const s = this.sim.state;
  this.uses.revive = true;
  s.player.hp = Math.ceil(s.player.maxHp * .5);
  s.player.invincible = 2;
  s.status = 'running';
  return true;
 }
 heal() {
  if (!this.canHeal || this.sim.state.status !== 'paused') return false;
  const p = this.sim.state.player;
  p.hp = Math.min(p.maxHp, p.hp + Math.ceil(p.maxHp * .3));
  this.uses.heal = true;
  return true;
 }
 reroll() {
  if (!this.canReroll) return false;
  this.sim.state.rerolls++;
  if (!this.sim.rerollChoices()) { this.sim.state.rerolls--; return false; }
  this.uses.reroll = true;
  return true;
 }
 claimGold(result: RunResult, store?: SaveStore) {
  const s = this.sim.state;
  const extra = this.extraGold;
  if (extra <= 0 || result.runId !== s.runId || result.gold !== s.gold) return false;
  // Practice has no ledger. For normal runs only update the already settled record.
  if (store) {
   const record = store.data.history.find(r => r.runId === s.runId);
   if (!record || record.gold !== s.gold || !store.data.settledRuns.includes(s.runId)) return false;
   record.gold = s.gold + extra;
   store.data.gold = Math.min(1e9, store.data.gold + extra);
   store.write();
  }
  result.gold = s.gold + extra;
  this.bonus = extra;
  return true;
 }
}
