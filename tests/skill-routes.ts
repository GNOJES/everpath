// Play from the first slime to the last boss using only offered cards, no checkpoint or HP edits.
import { GameSimulation } from '../src/game/simulation';
import { parseSave } from '../src/game/save';
import type { HeroId } from '../src/game/types';
import { Pilot, seededRandom } from './helpers/playtest';
import { trialSeeds } from './helpers/skill-trial';

const routes = [
 ['swamp_2','ruins_3'], ['swamp_2','citadel_3'],
 ['canyon_2','citadel_3'], ['canyon_2','caldera_3'],
] as const;
const picks = {
 warrior:['shield','quake','lunge','blade','sunder'],
 archer:['windWard','rain','blastArrow','multishot','deadeye'],
 mage:['frost','meteor','runeCross','chain','fire'],
};
// Vary one archer preference without changing route, seed or the other card priorities.
const archerShot = process.argv[2]==='warrior' ? 'multishot' : process.argv[3] ?? 'multishot';
if (!['multishot','forkShot','ricochet','pierce'].includes(archerShot)) throw Error('Unknown shot');
const slot = process.argv[4] ?? 'multishot';
if (!['multishot','deadeye'].includes(slot) || (slot==='deadeye' && archerShot==='multishot')) throw Error('Unknown slot');
picks.archer[picks.archer.indexOf(slot)] = archerShot;

if (process.argv[2]==='warrior' && process.argv[3]==='whirl') picks.warrior[1]='whirl';
const earlyAttacks = process.argv[5]==='offense';
const offset = process.argv[6]==='holdout' ? 50000 : 0;
function expedition(hero: HeroId, seed: number, index: number, weaponFirst: boolean) {
 const save = parseSave(null);
 Object.assign(save.upgrades,{hp:20,attack:20,speed:20,gold:20,timeStop:3});
 const sim = new GameSimulation(hero,save,seededRandom(seed));
 const s = sim.state, pilot = new Pilot('reactive');
 const route = routes[index % routes.length];
 const [utility,...attacks] = picks[hero].map(k=>'skill:'+k);
 const build = earlyAttacks ? [...attacks,'passive:power','passive:haste','passive:vitality',utility]
  : ['passive:vitality',utility,...attacks,'passive:power','passive:haste'];
 const priority = [...(weaponFirst ? ['evolve','weapon'] : []),...build,'passive:speed',
  'blessing:might','blessing:fervor','blessing:vital','blessing:bulwark'];
 const acts = [];
 let move = {x:0,y:0};
 for (let frame=0;frame<2000*30;frame++) {
  if (s.status==='gameover' || s.status==='victory' || s.status==='crossroad') {
   acts.push({act:s.act,time:s.actElapsed,status:s.status,level:s.level,weapon:s.weaponLevel,
    evolved:s.evolved,skills:{...s.skills},hp:s.player.hp});
   if (s.status!=='crossroad') break;
   if (!sim.chooseCrossroad(route[s.act-1])) throw Error('Invalid branch');
  }
  if (s.status==='relic') {
   const pick = s.relicChoices.find(r=>r.id!=='giant_slayer');
   if (!pick || !sim.chooseRelic(pick.id)) throw Error('Invalid relic');
  }
  while (s.status==='upgrade') {
   const pick = priority.find(id=>s.choices.some(c=>c.id===id)) ??
    s.choices.find(c=>c.id!=='weapon' && c.id!=='evolve' && c.id!=='blessing:slayer')?.id;
   if (!pick || !sim.chooseUpgrade(pick)) throw Error('Unexpected hand');
  }
  if (frame%3===0) move=pilot.direction(s);
  if (s.player.hp<s.player.maxHp*.35 && !s.player.invincible &&
   s.projectiles.some(q=>q.kind==='enemy' && Math.hypot(s.player.x-q.x,s.player.y-q.y)<48)) sim.activateTimeStop();
  sim.update(1/30,move);
 }
 if (!['gameover','victory'].includes(s.status) || (!weaponFirst && s.weaponLevel!==1)) throw Error('Incomplete route');
 return {hero,seed,route,weaponFirst,earlyAttacks,archerShot,slot,acts,status:s.status,relics:s.relics};
}
for (const hero of ['warrior','archer','mage'] as const) {
 if (process.argv[2] && process.argv[2]!==hero) continue;
 for (const [index,seed] of trialSeeds.entries()) for (const weaponFirst of [false,true]) {
  console.log(JSON.stringify(expedition(hero,seed+offset,index,weaponFirst)));
 }
}
