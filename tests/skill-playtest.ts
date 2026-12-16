// Headless comparison of each class skill against the same weapon alone.
import { HEROES, SKILLS } from '../src/game/config';
import { skillTrial, trialSeeds, trialRegions, type Scene, type TrialSkill } from './helpers/skill-trial';

const heroes = ['warrior','archer','mage'] as const;
const args = process.argv.slice(2);
const raw = args.includes('--jsonl');
const [heroFilter='all', limit=String(trialSeeds.length), weapon='both'] = args.filter(x => x !== '--jsonl');
if (!['all', ...heroes].includes(heroFilter) || !['both','basic','evolved'].includes(weapon) ||
 !Number.isInteger(+limit) || +limit < 1 || +limit > trialSeeds.length) {
 throw Error('Expected warrior|archer|mage|all, 1–12 seeds and basic|evolved|both');
}

type Sample = ReturnType<typeof skillTrial>;
for (const hero of heroes) {
 if (heroFilter !== 'all' && hero !== heroFilter) continue;
 const skills: TrialSkill[] = ['none', ...HEROES[hero].skills];
 const results: Sample[] = [];
 for (const seed of trialSeeds.slice(0,+limit)) for (const region of trialRegions) {
  for (const evolved of [false,true]) {
   if (weapon !== 'both' && evolved !== (weapon === 'evolved')) continue;
   for (const scene of ['crowd','boss'] as const) for (const skill of skills) {
    const sample = skillTrial(hero,skill,region,seed,scene,evolved);
    if (raw) console.log(JSON.stringify(sample));
    else results.push(sample);
   }
  }
 }
 if (raw) continue;
 function mean(skill: TrialSkill, scene: Scene, field: 'dps'|'kills'|'received'|'shots') {
  const rows = results.filter(row => row.skill === skill && row.scene === scene);
  return rows.reduce((sum,row) => sum + row[field],0) / rows.length;
 }
 const kills = mean('none','crowd','kills'), incoming = mean('none','crowd','received');
 const dps = mean('none','boss','dps'), shots = mean('none','crowd','shots');
 console.log(HEROES[hero].name, weapon, results.length,'건 / 기본무기 평균 처치',kills.toFixed(1),
  '받은 피해',incoming.toFixed(1),'보스 DPS',dps.toFixed(1));
 console.table(HEROES[hero].skills.map(skill => ({
  기술: SKILLS[skill].name,
  '추가 처치': (mean(skill,'crowd','kills') - kills).toFixed(1),
  '받은 피해 감소율(%)': incoming ? (100*(1-mean(skill,'crowd','received')/incoming)).toFixed(1) : '—',
  '적 탄환 피해 감소량': (shots - mean(skill,'crowd','shots')).toFixed(1),
  '단독 보스전 DPS 차이': (mean(skill,'boss','dps') - dps).toFixed(1),
 })));
}
