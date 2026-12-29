// Headless only. Aid is injected into a simulation, never into an actual save.
import { GameSimulation } from '../../src/game/simulation';
import { parseSave } from '../../src/game/save';
import { utilitySkills } from '../../src/game/progression';
import type { HeroId } from '../../src/game/types';
import { Pilot, seededRandom } from './playtest';
import { routes, preferred, seeds, pick } from './route-policy';

export function growthTrial(hero:HeroId, i:number, tier:number, aid='none', build='attack') {
 const seed=seeds[i%seeds.length]+100000*Math.floor(i/seeds.length), path=i%4;
 const save=parseSave(null);
 Object.assign(save.upgrades,{attack:tier,hp:tier,speed:tier,gold:tier,timeStop:tier?3:0,reroll:tier===20?3:0});
 const sim=new GameSimulation(hero,save,seededRandom(seed));
 const s=sim.state,p=s.player, pilot=new Pilot('reactive','predictive',true);
 const spot=()=>({a:s.act,t:Math.round(s.actElapsed*10)/10});
 const snapshot=()=>({...spot(),used:uses.length,lv:s.level,hp:Math.round(p.hp),max:p.maxHp,weapon:s.weaponLevel,evo:s.evolved,
  skills:{...s.skills},passives:{...s.passives},masters:Object.entries(s.skills).filter(([k,v])=>!utilitySkills.has(k)&&v===4).length});
 const bosses:ReturnType<typeof snapshot>[]=[], ends:ReturnType<typeof snapshot>[]=[], uses:ReturnType<typeof spot>[]=[];
 const alt={warrior:['quake','whirl'],archer:['rain','ricochet'],mage:['chain','duskSeal']}[hero];
 const [skip,replace]=build==='alt'?alt:['',''];
 const wants=preferred[hero].map(k=>k===skip?replace:k);
 const reroll=()=>s.rerolls>0 && s.act===1 && !s.choices.some(c=>c.id==='weapon'||c.id==='evolve'||wants.some(k=>c.id==='skill:'+k));
 sim.onFeedback=e=>{
  if(e.kind!=='hurt'||uses.length>=2) return;
  if(aid==='revive' && p.hp<=0){
   uses.push(spot());p.hp=p.maxHp*.5;p.invincible=2;
  }
 };
 let move={x:0,y:0};
 for(let f=0;f<30*2400;f++){
  if(s.status==='gameover'||s.status==='victory'||s.status==='crossroad'){
   ends.push(snapshot());
   if(s.status!=='crossroad') break;
   if(!sim.chooseCrossroad(routes[path][s.act-1])) throw Error('Branch');
  }
  if(s.status==='relic'&&!sim.chooseRelic(s.relicChoices[1].id)) throw Error('Relic');
  while(s.status==='upgrade'){
   if(reroll() && sim.rerollChoices()) continue;
   if(!sim.chooseUpgrade(build==='vitality' && s.act===1 && s.passives.vitality<3 && s.choices.some(c=>c.id==='passive:vitality')
     ? 'passive:vitality' : pick(s,skip,build==='light',replace))) throw Error('Hand');
  }
  if(f%3===0) move=pilot.direction(s);
  if(p.hp<p.maxHp*.35 && !p.invincible && s.projectiles.some(q=>q.kind==='enemy'&&Math.hypot(p.x-q.x,p.y-q.y)<48)) sim.activateTimeStop();
  if(p.hp<=p.maxHp*.3 && aid.startsWith('heal') && uses.length<Number(aid.slice(-1))){
   uses.push(spot());p.hp+=p.maxHp*.35;
  }
  const wasFinal=s.finalSpawned;
  sim.update(1/30,move);
  if(!wasFinal&&s.finalSpawned)bosses.push(snapshot());
 }
 if(!['gameover','victory'].includes(s.status)||ends.length!==s.act)throw Error('Incomplete');
 return {hero,tier,seed,path,build,aid,uses,bosses,ends,win:s.status==='victory',cause:s.status==='gameover'?sim['report'].recent[0]?.cause:null};
}
