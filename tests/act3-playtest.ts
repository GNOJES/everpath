// Headless analysis entry point. Build and run as documented in docs/playtests/act3-steering.md.
import { chooseAbility, Pilot, seededRandom, type Build } from './helpers/playtest';
import type { Act3Steering } from './helpers/act3-steering';
import { StagePractice } from '../src/game/stage-practice';
import { parseSave } from '../src/game/save';
import { worldNodeById } from '../src/game/world-map';
import { distance } from '../src/game/math';
import type { CombatFeedback, Enemy, Hazard, HeroId, Projectile, RunState, Vec } from '../src/game/types';

const nodes = ['ruins_3','citadel_3','caldera_3'] as const;
const routes = ['swamp_2','canyon_2',...nodes] as const;
const trio = ['warrior','archer','mage'] as const;
const builds = ['weapon','balanced','skills'] as const;
const common = [42,271,2026];
const extended = [...common,91,777,4096,13,57,310,6841,8089,16381];

type Hurt = Extract<CombatFeedback, {kind:'hurt'}>;

// Attribute only damage that reduced HP. Match the origin emitted by moveProjectiles
// at collision time, before the shot gets removed. Never feed this data to the pilot.
function classify(s: RunState, { cause, source }: Hurt, fan: WeakSet<Projectile>) {
 if ('kind' in source && source.kind === 'regionalBoss') return 'regionalBoss';
 if (cause === 'projectile') {
  if ('kind' in source && source.kind === 'warden') return 'wardenSweep';
  const shot = s.projectiles.find(q=>q.kind === 'enemy' && q.life > 0 &&
   source.x === q.x-q.vx*.12 && source.y === q.y-q.vy*.12);
  if (!shot?.sprite) throw Error('Unattributed projectile');
  return fan.has(shot) ? 'volley' : shot.sprite;
 }
 if (cause === 'ground') {
  if (!('kind' in source)) return 'roots';
  const h = source as Hazard;
  return h.kind === 'vines' ? 'vines' : h.impactSound ?? 'ground';
 }
 if (cause !== 'contact') return cause;
 const enemy = source as Enemy;
 return enemy.regionalMove?.kind === 'rush' ? 'rush' : 'contact-' + enemy.kind;
}

function run(hero: HeroId, node: typeof routes[number], seed: number, build: Build, mode: Act3Steering, focused: boolean, priority = false, level26 = false, meta = 20) {
 const save = parseSave(null);
 for (const key of ['attack','hp','speed','gold'] as const) save.upgrades[key] = meta;
 save.upgrades.timeStop = 3;
 if (focused) save.upgrades.reroll = 3;
 const originalRandom = Math.random;
 Math.random = seededRandom(seed);
 try {
  const sim = new StagePractice(hero,save,0,worldNodeById(level26 ? 'swamp_2' : node));
  const s = sim.state, pilot = new Pilot('reactive', mode);
  const fan = new WeakSet<Projectile>();
  const hits: {t:number; source:string; amount:number; hp:number; bosses:number; near:number}[] = [];
  const snapshots: {t:number; hp:number; max:number; kills:number; alive:number; near:number; shooters:number; bosses:number; watches:number}[] = [];
  const bosses = () => s.enemies.filter(e=>e.hp>0 && e.middleWave !== undefined).length;
  const near = () => s.enemies.filter(e=>e.hp>0 && distance(e,s.player)<100).length;
  let announced = 0, resolved = 0;
  // Look at the pre-tick cue to identify the archer who just fired. Normal
  // arrows share the same sprite and later travel independently of the caster.
  let cue: Enemy | undefined;
  sim.onEnemyAttack = e => {
   if (e.kind !== 'skeleton' || cue !== e) return;
   for (const q of s.projectiles.slice(-3)) {
    if (q.sprite === 'enemy-arrow' && q.x === e.x && q.y === e.y && q.life === 3.5) fan.add(q);
   }
  };
  sim.onFeedback = event => {
   if (event.kind === 'hurt') hits.push({t:s.actElapsed, source:classify(s,event,fan),
    amount:event.amount, hp:s.player.hp, bosses:bosses(), near:near()});
  };
  let direction: Vec = {x:0,y:0};
  const preferred = focused
   ? ['evolve','weapon','passive:vitality','skill:meteor','skill:frost','passive:power','passive:haste']
   : ['evolve','passive:vitality','skill:frost','skill:windWard','skill:shield'];
  let entry = '', evolutionAt: number | null = null;
  for (let frame=0;frame<14500;frame++) {
   if (s.status === 'gameover' || s.status === 'victory' || s.status === 'crossroad') break;
   while (s.status === 'upgrade') {
    // Sensitivity check: change only the priority of the indicated card.
    const extra = hero === 'archer' ? (s.passives.haste < 3 ? 'passive:haste' : '') :
     (!s.skills.runeCross ? 'skill:runeCross' : '');
    const order = priority ? [...preferred,extra] : preferred;
    const pick = order.find(id=>s.choices.some(c=>c.id===id));
    if (focused && !pick && sim.rerollChoices()) continue;
    if (!sim.chooseUpgrade(pick ?? chooseAbility(s,build))) throw Error('Invalid card');
   }
   if (s.status === 'relic') {
    const relic = focused && s.relicChoices.find(r=>r.id==='wolf_fang');
    sim.chooseRelic(relic ? relic.id : s.relicChoices[1].id);
    continue;
   }
   if (s.evolved && evolutionAt === null) evolutionAt = s.actElapsed;
   if (!entry) {
    // For the equal-loadout control, swap only the encounter after taking one relic.
    if (level26) {
     const region=worldNodeById(node);
     Object.assign(s,{act:region.act,actNode:node,actDuration:region.duration,finalBossName:region.bossName});
    }
    if (s.act !== worldNodeById(node).act || s.level !== (level26 || s.act===2 ? 26 : 33)) throw Error('Unexpected entry');
    entry = JSON.stringify({hp:s.player.hp,weapon:s.weaponLevel,evolved:s.evolved,skills:s.skills,passives:s.passives,relics:s.relics});
   }
   if (frame%3===0) direction = pilot.direction(s);
   if (s.player.hp<s.player.maxHp*.35 && !s.player.invincible &&
    s.projectiles.some(q=>q.kind==='enemy' && distance(s.player,q)<48)) sim.activateTimeStop();
   if (s.actElapsed >= snapshots.length) snapshots.push({t:s.actElapsed,hp:s.player.hp,max:s.player.maxHp,kills:s.kills,
    alive:s.enemies.length,near:near(),shooters:s.enemies.filter(e=>e.kind==='skeleton').length,bosses:bosses(),watches:s.timeStopCharges});
   cue = s.enemies.find(e=>e.regionalMove);
   const before = cue?.regionalMove;
   sim.update(1/30,direction);
   if (!cue && s.enemies.some(e=>e.regionalMove)) announced++;
   if (before && before.elapsed>=before.travel+before.windup-1e-9 && !cue?.regionalMove) resolved++;
  }
  if (s.status === 'gameover' && hits.at(-1)?.hp !== 0) throw Error('Missing fatal event');
  return {hero,node,seed,build,mode,focused,priority,level26,evolutionAt,entry:JSON.parse(entry),time:s.actElapsed,status:s.status,
   level:s.level,hp:s.player.hp,kills:s.kills,announced,resolved,hits,snapshots};
 } finally { Math.random = originalRandom; }
}

const suite = process.argv[2] ?? 'matched';
const focused = suite === 'mage';
const sensitivity = suite === 'priority';
if (suite==='act2' || suite==='act3') {
 const offset = process.argv[3]==='holdout' ? 50000 : 0;
 for (const meta of [10,20]) for (const hero of trio) for (const initial of extended) {
  const seed = initial + offset;
  const selected = suite==='act3' ? nodes : ['swamp_2','canyon_2'] as const;
  const pair = selected.map(node =>
   run(hero,node,seed,'balanced','predictive',false,hero!=='warrior',false,meta));
  if (pair.some(r=>JSON.stringify(pair[0].entry)!==JSON.stringify(r.entry))) throw Error('Entry mismatch');
  for (const result of pair) {
   if (![suite==='act3'?'victory':'crossroad','gameover'].includes(result.status)) throw Error('Incomplete run '+result.status);
   const {snapshots,hits,...summary}=result;
   console.log(JSON.stringify({...summary,meta,received:hits.reduce((n,h)=>n+h.amount,0),
    fatal:result.status==='gameover'?hits.at(-1)?.source:null,
    bossHp:snapshots.find(s=>s.t>=360)?.hp, peak:Math.max(...snapshots.map(s=>s.alive))}));
  }
 }
} else if (suite==='difficulty') {
 const offset = process.argv[4]==='holdout' ? 50000 : 0;
 for (const hero of trio) {
  if (process.argv[3] && hero!==process.argv[3]) continue;
  for (const initial of extended) {
   const seed = initial + offset;
   let baseline='';
   for (const node of routes) {
    const second=worldNodeById(node).act===2;
    const direct=run(hero,node,seed,'balanced','predictive',false,hero!=='warrior');
    const control=run(hero,node,seed,'balanced',second?'previous2':'predictive',false,hero!=='warrior',!second);
    const entry=JSON.stringify(control.entry);
    if (baseline && baseline!==entry || second && entry!==JSON.stringify(direct.entry)) throw Error('Mismatched starting loadouts');
    baseline=entry;
    for (const result of [direct,control]) {
     if (!['victory','crossroad','gameover'].includes(result.status)) throw Error('Incomplete run '+node);
     console.log(JSON.stringify(result));
    }
   }
  }
 }
} else if (suite==='regions') {
 // Smoke test with the previous priority experiment and no rerolls.
 for (const hero of trio) for (const node of routes) for (const seed of common) {
  const result=run(hero,node,seed,'balanced','predictive',false,hero!=='warrior');
  if (!['victory','crossroad','gameover'].includes(result.status)) throw Error('Incomplete run '+node);
  console.log(JSON.stringify(result));
 }
} else if (!['matched','full','mage','priority'].includes(suite)) throw Error('Choose matched, full, mage, priority, difficulty, act2, act3 or regions');
const modes: Act3Steering[] = focused ? ['legacy','predictive'] : ['legacy','tells','predictive'];
if (suite!=='act3' && suite!=='act2' && suite!=='regions' && suite!=='difficulty') for (const hero of trio) {
 if (focused && hero !== 'mage' || sensitivity && hero === 'warrior') continue;
 if (process.argv[3] && hero !== process.argv[3]) continue;
 for (const seed of suite==='matched' ? common : extended) {
  for (const build of builds) {
   if (focused && build !== 'weapon') continue;
   for (const node of nodes) {
    if (sensitivity) {
     for (const priority of [false,true]) console.log(JSON.stringify(run(hero,node,seed,build,'predictive',false,priority)));
     continue;
    }
    let entry = '';
    for (const mode of modes) {
     const result = run(hero,node,seed,build,mode,focused);
     const loadout = JSON.stringify(result.entry);
     if (entry && loadout !== entry) throw Error('Mismatched loadouts');
     entry = loadout;
     console.log(JSON.stringify(result));
    }
   }
  }
 }
}
