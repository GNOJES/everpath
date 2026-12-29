// Offline campaign audit. No forced cards, level-ups, healing or checkpoint edits.
import { GameSimulation } from '../src/game/simulation';
import { parseSave } from '../src/game/save';
import { BALANCE, PERMANENT, isBoss, permanentLimit } from '../src/game/config';
import type { HeroId } from '../src/game/types';
import { Pilot, seededRandom } from './helpers/playtest';
import { routes, preferred, seeds, pick } from './helpers/route-policy';

// Opt-in experiments are scoped to this standalone Node process.
const full = process.argv.includes('--full');
const curve = process.argv.find(arg=>arg.startsWith('--curve='))?.split('=')[1];
if (curve) {
 const presets = { A:[.015,.02,.004], B:[.02,.025,.005], C:[.025,.025,.005] };
 if (curve!=='A' && curve!=='B' && curve!=='C') throw Error('Unknown curve');
 [PERMANENT.attack.step,PERMANENT.hp.step,PERMANENT.speed.step]=presets[curve];
 for (const id of ['attack','hp','speed'] as const) PERMANENT[id].steps?.fill(PERMANENT[id].step);
 BALANCE.powerStep=.10;
 BALANCE.hasteStep=.07;
}
function run(hero:HeroId,tier:number,seed:number,path:number,mode:string) {
 const save=parseSave(null);
 Object.assign(save.upgrades,{attack:tier,hp:tier,speed:tier,gold:tier,timeStop:tier===0 ? 0 : 3});
 if(full) {
  if(tier!==permanentLimit('attack')) throw Error('Full requires maximum tier');
  save.upgrades.reroll=permanentLimit('reroll');
 }
 const sim=new GameSimulation(hero,save,seededRandom(seed));
 const s=sim.state, pilot=new Pilot('reactive','predictive',mode!=='current');
 const [policy,skip='',replacement]=mode.split('-');
 const near=()=>s.enemies.filter(e=>e.hp>0 && Math.hypot(e.x-s.player.x,e.y-s.player.y)<100).length;
 const bosses=()=>s.enemies.filter(e=>isBoss(e.kind)&&e.hp>0).map(e=>e.kind);
 const snapshots:object[]=[], hits:object[]=[], ends:object[]=[];
 sim.onFeedback=e=>{
  if(e.kind!=='hurt') return;
  const hit=sim['report'].recent[0];
  hits.push({a:s.act,t:s.actElapsed,c:hit.cause,k:hit.attacker?.kind,d:hit.damage,n:near(),b:bosses().length});
 };
 let move={x:0,y:0}, next=0, lastBoss=false;
 for(let f=0;f<30*2400;f++){
  if(s.status==='gameover'||s.status==='victory'||s.status==='crossroad'){
   ends.push({a:s.act,t:s.actElapsed,h:s.player.hp,m:s.player.maxHp,skills:{...s.skills},passives:{...s.passives},weapon:s.weaponLevel,evolved:s.evolved});
   if(s.status!=='crossroad') break;
   if(!sim.chooseCrossroad(routes[path][s.act-1])) throw Error('Branch');
   next=0; lastBoss=false;
  }
  if(s.status==='relic' && !sim.chooseRelic(s.relicChoices[1].id)) throw Error('Relic');
  while(s.status==='upgrade'){
   if(full && s.act===1 && s.rerolls>0 && !s.choices.some(c=>c.id==='weapon'||c.id==='evolve'||
    preferred[hero].some(k=>c.id==='skill:'+k)) && sim.rerollChoices()) continue;
   if(!sim.chooseUpgrade(pick(s,policy==='later' && s.act===3 ? '' : skip,policy==='light',replacement))) throw Error('Hand');
  }
  if(f%3===0) move=pilot.direction(s);
  if(s.player.hp<s.player.maxHp*.35 && !s.player.invincible &&
    s.projectiles.some(q=>q.kind==='enemy' && Math.hypot(s.player.x-q.x,s.player.y-q.y)<48)) sim.activateTimeStop();
  const boss=s.enemies.some(e=>isBoss(e.kind)&&e.hp>0);
  if(s.actElapsed>=next||boss!==lastBoss) {
   if(s.actElapsed>=next) next+=5;
   snapshots.push({a:s.act,t:s.actElapsed,h:s.player.hp,m:s.player.maxHp,n:near(),b:bosses().length,l:s.enemies.length});
   lastBoss=boss;
  }
  sim.update(1/30,move);
 }
 const report=sim['report'];
 if(!['gameover','victory'].includes(s.status)||policy==='light'&&s.weaponLevel!==1||
    Object.values(report.taken).reduce((n,r)=>n+r.hits,0)!==hits.length||
    Object.values(report.attacks).reduce((n,r)=>n+r.kills,0)!==s.kills) throw Error('Incomplete or attribution mismatch');
 console.log(JSON.stringify({hero,seed,tier,path,mode,curve,rerollsUsed:save.upgrades.reroll-s.rerolls,win:s.status==='victory',ends,hits,snapshots,report}));
}
const [hero,tier,mode,paths='all',offset='0',step='1']=process.argv.slice(2).filter(arg=>!arg.startsWith('--'));
if(!Number.isInteger(+step)||+step<1) throw Error('Invalid step');
if(hero!=='warrior'&&hero!=='archer'&&hero!=='mage') throw Error('hero');
for(let i=+offset;i<seeds.length;i+=+step){
 for(const p of paths==='all'?[0,1,2,3]:[i%4]) run(hero,+tier,seeds[i]+(paths==='holdout'?100000:0),p,mode);
}
