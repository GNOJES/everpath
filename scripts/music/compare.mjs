// Local A/B only. The production build must contain only the replacement masters.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const base = '69058dfec97c028fea02a7fe01306198cd502e05';
const tracks = [
 ['mini-battle', '미니 월드', '1막 · BGM 1'],
 ['battle', '예전 원곡', '1막 · BGM 3'], ['mini-warden', '모르바', '막 보스'],
 ['mini-swamp', '물안개 속 등불', '2막 · 안개 늪지'], ['mini-canyon', '붉은 바람길', '2막 · 가시 협곡'],
 ['mini-ruins', '달의 회랑', '3막 · 달빛 유적'], ['mini-citadel', '심연의 맥박', '3막 · 뿌리 성채'],
 ['mini-caldera', '재를 가르는 나팔', '3막 · 화염 제단'], ['warden', '모르바 원곡', '기존 보스곡'],
].map(([id, title, area]) => {
 const file = 'public/audio/everpath-' + id + '.m4a';
 const a = execFileSync('git', ['show', base + ':' + file], {cwd:root, maxBuffer:8*1024*1024});
 const b = readFileSync(resolve(root, file));
 if (a.equals(b)) throw new Error('Same recording: ' + id);
 return {title,area, audio:[a.toString('base64'),b.toString('base64')]};
});
const html = readFileSync(new URL('./compare.html', import.meta.url), 'utf8')
 .replace(/__ART_(\w+)__/g, (_,id) => 'data:image/png;base64,' +
  readFileSync(resolve(root,'src/game/assets/preview-packs/mini',id+'.png')).toString('base64'))
 .replace('__TRACKS__', () => JSON.stringify(tracks));
const directory = resolve(root,'artifacts/music-review');
mkdirSync(directory, {recursive:true});
const file = resolve(directory, 'compare.html');
writeFileSync(file,html);
console.log(file);
