// One mastered skill at a time. Same regional roster and exposure as skill-playtest.
import { HEROES } from '../src/game/config';
import { skillTrial, trialSeeds, trialRegions } from './helpers/skill-trial';

for (const hero of ['warrior','archer','mage'] as const) {
 if (process.argv[2] && process.argv[2]!==hero) continue;
 for (const seed of trialSeeds) for (const region of trialRegions) {
  for (const evolved of [false,true]) for (const scene of ['crowd','boss'] as const) {
   for (const skill of ['none' as const,...HEROES[hero].skills]) {
    console.log(JSON.stringify(skillTrial(hero,skill,region,seed,scene,evolved,[],1)));
   }
  }
 }
}

// Matched complete loadouts. Replace only one of the four offense slots,
// or remove the utility without changing the attacks.
if (process.argv[2]==='swap') {
 const builds = {
  warrior:['shield','quake','lunge','blade','sunder'],
  archer:['windWard','rain','blastArrow','forkShot','deadeye'],
  mage:['frost','meteor','runeCross','chain','fire'],
 } as const;
 for (const hero of ['warrior','archer','mage'] as const) {
  const [utility,...main]=builds[hero];
  const rest=HEROES[hero].skills.filter(k=>k!==utility && !main.some(m=>k===m));
  if(rest.length!==3) throw Error('Unexpected choices');
  for (const region of trialRegions.filter(n=>n.act===3)) for (const seed of trialSeeds.slice(0,6)) {
   for (const scene of ['boss','crowd'] as const) for (const evolved of [false,true]) {
    const trial=(replaced:string, added:typeof rest[number] | 'none', others:typeof rest)=>{
     const row=skillTrial(hero,added,region,seed,scene,evolved,others,1);
     console.log(JSON.stringify({...row,replaced}));
    };
    trial('base',utility,main);
    trial(utility,'none',main);
    for (const k of main) for(const alt of rest) trial(k,alt,[utility,...main.filter(id=>id!==k)]);
   }
  }
 }
}
