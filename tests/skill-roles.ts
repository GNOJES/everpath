// Compare an empty slot with the same slot filled in a late-game build.
import { skillTrial, trialRegions, trialSeeds } from './helpers/skill-trial';
import type { SkillId } from '../src/game/types';

const trials: {hero:'warrior'|'mage'; skills:SkillId[]; companions:SkillId[]}[] = [
 {hero:'warrior',skills:['bash','whirl','quake'],companions:[]},
 {hero:'warrior',skills:['bash','whirl','quake'],companions:['blade','sunder','lunge','shield']},
 {hero:'mage',skills:['chain','fire','duskSeal'],companions:[]},
 {hero:'mage',skills:['chain','fire','duskSeal'],companions:['frost','meteor','runeCross','prism']},
];
for (const {hero,skills,companions} of trials) {
 if (process.argv[2] && process.argv[2]!==hero) continue;
 for (const region of trialRegions) for (const seed of trialSeeds) {
  for (const scene of ['crowd','boss'] as const) for (const skill of ['none',...skills] as const) {
   console.log(JSON.stringify(skillTrial(hero,skill,region,seed,scene,true,companions)));
  }
 }
}
