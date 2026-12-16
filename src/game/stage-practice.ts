import { GameSimulation } from './simulation';
import { WORLD_NODES, type WorldNode } from './world-map';
import type { HeroId, RelicId, SaveData } from './types';

// Median clear levels for the preceding act, measured on 2026-12-14.
export const PRACTICE_LEVEL = { 1: 1, 2: 26, 3: 33 } as const;

export class StagePractice extends GameSimulation {
 constructor(hero: HeroId, save: SaveData, rank: number, readonly target: WorldNode) {
  super(hero, save, Math.random, rank);
  if (target.act === 1) throw new Error('Stage practice starts in Act 2 or 3');
  this.applyXp(this.state.xpNext);
 }

 get preparing() {
  return this.state.act < this.target.act;
 }

 override chooseUpgrade(id: string) {
  if (!super.chooseUpgrade(id)) return false;
  if (!this.preparing) return true;
  const s = this.state;
  const entry = s.act === 1 && this.target.act === 3
   ? WORLD_NODES.find(node => node.act === 2 && node.branches.includes(this.target.id))
   : this.target;
  if (!entry) throw new Error('Missing practice route');
  // One level per hand, independent of XP bonuses from the first relic.
  if (s.level < PRACTICE_LEVEL[entry.act]) this.applyXp(s.xpNext - s.xp);
  else this.enterSanctuary(entry);
  return true;
 }

 override chooseRelic(id: RelicId) {
  if (!super.chooseRelic(id)) return false;
  if (this.preparing) this.applyXp(this.state.xpNext - this.state.xp);
  return true;
 }

 private enterSanctuary(node: WorldNode) {
  this.state.effects = [];
  this.state.status = 'crossroad';
  if (!this.chooseCrossroad(node.id)) throw new Error('Invalid practice route');
 }
}
