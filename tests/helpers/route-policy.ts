import type { RunState } from '../../src/game/types';
import { chooseAbility } from './playtest';
import { trialSeeds } from './skill-trial';

export const routes = [
 ['swamp_2','ruins_3'], ['swamp_2','citadel_3'],
 ['canyon_2','citadel_3'], ['canyon_2','caldera_3'],
] as const;
export const preferred = {
 warrior:['quake','lunge','blade','sunder'],
 archer:['rain','blastArrow','forkShot','deadeye'],
 mage:['meteor','runeCross','chain','fire'],
};
export const seeds = [...trialSeeds,...trialSeeds.map(x=>x+50000)];
export function pick(s: RunState, skip:string, light:boolean, replacement?:string) {
 const extra = s.hero==='archer' && s.passives.haste<3 ? 'passive:haste' :
  s.hero==='mage' && !s.skills.runeCross ? 'skill:runeCross' : '';
 const basic=['evolve','passive:vitality','skill:frost','skill:windWard','skill:shield',extra];
 const attack=['evolve','weapon',...preferred[s.hero].map(id=>'skill:'+(id===skip && replacement ? replacement : id)),'passive:power','passive:haste'];
 const order=s.act===1 ? [...attack,...basic] : basic;
 const allowed=s.choices.filter(c=>c.id!=='skill:'+skip && (!light || !['weapon','evolve'].includes(c.id)));
 const choices=allowed.length ? allowed : s.choices.filter(c=>!light || !['weapon','evolve'].includes(c.id));
 return order.find(id=>choices.some(c=>c.id===id)) ?? chooseAbility({...s,choices},'balanced');
}
