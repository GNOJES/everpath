import { creatureFrames, regionalArt } from '../../src/game/regional-art.ts';
import { z } from 'zod';
import { balanceSchemas } from '../../scripts/balance-schema.mjs';
import { setupPreview } from './preview.js';
import { labels } from './labels.js';
import warrior from '../../src/game/assets/preview-packs/mini/warrior.png';
import archer from '../../src/game/assets/preview-packs/mini/archer.png';
import mage from '../../src/game/assets/preview-packs/mini/mage.png';

import enemyAtlas from '../../src/game/assets/preview-packs/mini/enemy-motion.png';
import wolfAtlas from '../../src/game/assets/preview-packs/mini/grorm-wolf.png';
import entAtlas from '../../src/game/assets/preview-packs/mini/flower-ent.png';
import hydraAtlas from '../../src/game/assets/preview-packs/mini/warden-hydra.png';

const enemyRows = ['slime','goblin','bat','skeleton','brute','shaman'];
const bossAtlases = {boss:wolfAtlas,briar:entAtlas,warden:hydraAtlas};
const waveSections = {
 openingWolf:['boss','2분'],pairedWolf:['boss','4분'],loneEnt:['briar','6분'],
 lateWolf:['boss','8분'],lateEnt:['briar','8분'],
};
function enemyPortrait(kind, name) {
 const boss = bossAtlases[kind];
 const size = 64;
 const row = boss ? 1 : enemyRows.indexOf(kind) * 3 + 1;
 const sprite = el('div',undefined,'enemy-portrait');
 sprite.setAttribute('role','img');
 sprite.setAttribute('aria-label',name);
 sprite.style.backgroundImage = `url(${boss ?? enemyAtlas})`;
 sprite.style.backgroundSize = `${size * 7}px ${size * (boss ? 3 : 27)}px`;
 sprite.style.backgroundPosition = `0 -${row * size}px`;
 return sprite;
}

z.config(z.locales.ko());
const portraits = {warrior, archer, mage};
const names = {warrior:'전사', archer:'궁수', mage:'마법사', growth:'공통 성장', enemies:'몬스터'};
const utilitySkills = new Set(['shield','windWard','frost']);
const categoryNames = {weapon:'기본무기', evolution:'무기진화', attack:'공격스킬', utility:'보조스킬'};
const specs = Object.fromEntries(Object.entries(balanceSchemas).map(([key, schema]) => [key, z.toJSONSchema(schema,{io:'input'})]));
const $ = id => document.getElementById(id);
const el = (tag, text, css) => {
 const node = document.createElement(tag);
 if (text !== undefined) node.textContent = text;
 if (css) node.className = css;
 return node;
};
const documents = {};
const updatePreview = setupPreview(documents, hero => {
 if (book !== 'growth') { book=hero; section='hero'; render(); }
});
let book = 'warrior', section = 'hero', busy = false;
const doc = () => documents[book];
const at = (object, path) => path.reduce((value, key) => value?.[key], object);
const keyLabel = key => labels[key] ?? key;
const controlId = path => path.join('.');
const isDescription = key => /description|approach/i.test(key);
function diff(old, current, path = []) {
 if (old === current) return [];
 if (old && current && typeof old === 'object' && typeof current === 'object') {
  return [...new Set([...Object.keys(old), ...Object.keys(current)])].flatMap(k => diff(old[k], current[k], [...path,k]));
 }
 return [{path, old, current}];
}
async function load(key) {
 const res = await fetch('/api/balance/' + key);
 const reply = await res.json();
 if (!res.ok) throw new Error(reply.message);
 documents[key] = {base:reply.data, draft:structuredClone(reply.data), revision:reply.revision, note:'', conflict:false};
}
function sections() {
 const d = doc().draft;
 if (book === 'enemies') return [
  ...Object.entries(d.units).map(([id,unit])=>['units.'+id,unit.name]),
  ...Object.entries(waveSections).map(([id,[kind,minute]])=>['waves.'+id,minute+' '+d.units[kind].name]),
 ];
 if (book === 'growth') return [['','성장 계수'], ...Object.entries(d.passives).map(([id,x])=>['passives.'+id,x.name])];
 const skills = Object.entries(d.skills);
 return [
  ['hero','영웅 능력치'], ['weapon',d.hero.weapon,'weapon'], ['evolution',d.evolution.name,'evolution'],
  ...skills.filter(([id])=>!utilitySkills.has(id)).map(([id,skill])=>['skills.'+id,skill.name,'attack']),
  ...skills.filter(([id])=>utilitySkills.has(id)).map(([id,skill])=>['skills.'+id,skill.name,'utility']),
 ];
}
function sectionCategory(category) {
 const tag = el('span','['+categoryNames[category]+']','section-category');
 tag.dataset.category = category;
 return tag;
}
function tabs() {
 $('books').replaceChildren(...Object.entries(names).map(([id,name]) => {
  const button = el('button'), thumb = el('span',undefined,'thumb');
  thumb.setAttribute('aria-hidden','true');
  if (portraits[id]) { const image = new Image(); image.src = portraits[id]; image.alt = ''; thumb.append(image); }
  else thumb.textContent = '✦';
  button.append(thumb,el('span',name));
  const mark = el('span','●','dirty'); mark.hidden = true; mark.id = 'dirty-'+id; mark.setAttribute('aria-label','미저장 변경'); button.append(mark);
  button.setAttribute('aria-current',String(id === book));
  button.onclick = () => { book=id; section = id === 'growth' ? '' : id === 'enemies' ? 'units.slime' : 'hero'; render(); };
  return button;
 }));
}
function group(title, parent) {
 const box = el('section',undefined,'group'), grid = el('div',undefined,'grid');
 box.append(el('h3',title),grid); parent.append(box); return grid;
}
function field(grid, path, spec, required, displayName) {
 const key = path.at(-1), id = controlId(path), value = at(doc().draft,path);
 const label = el('label',undefined,'field'), caption = el('span',displayName ?? keyLabel(key));
 if (spec.type === 'array') {
  const wrap=el('div',undefined,'array'), ranks=el('div',undefined,'ranks');
  wrap.append(el('strong',keyLabel(key)),ranks);grid.append(wrap);
  value.forEach((_,i) => {
   const title=key.startsWith('permanent') ? `${i*5+1}~${(i+1)*5}단계` : key==='bars' ? '표시 '+(i+1) : (i+1)+'단계';
   field(ranks,[...path,String(i)],spec.items,true,title);
  });
  return;
 }
 const numeric = ['integer','number'].includes(spec.type);
 let input;
 if (spec.enum) {
  input = el('select');
  for (const choice of spec.enum) { const option=el('option',documents.growth?.draft.passives?.[choice]?.name ?? choice); option.value=choice; input.append(option); }
 } else if (isDescription(key)) { input = el('textarea'); label.classList.add('wide'); }
 else { input=el('input'); input.type=numeric?'number':'text'; if(numeric) input.step=spec.type==='integer'?'1':'any'; }
 input.id=id; input.value=value ?? '';
 if (!required) {
  const defaults = {damagePerLevel:'skillDamageStep',hastePerLevel:'skillHasteStep',radiusPerLevel:'skillRadiusStep'};
  const fallback = documents.growth?.base[defaults[key]] ?? 1;
  input.placeholder = '기본값 '+fallback; caption.append(el('small',' · 선택'));
 }
 input.title = id;
 label.append(caption,input);
 const err=el('small','','error'); err.id=id+'-error'; input.setAttribute('aria-describedby',err.id); label.append(err); grid.append(label);
 input.oninput = () => {
  const row=at(doc().draft,path.slice(0,-1));
  if (!required && input.value === '' && !input.validity.badInput) delete row[key];
  else row[key] = numeric ? (Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null) : input.value;
  doc().note=''; refresh();
 };
}
function fields(path, spec) {
 const parent=$('fields'); parent.replaceChildren();
 const buckets=new Map();
 const get = title => { if (!buckets.has(title)) buckets.set(title,group(title,parent)); return buckets.get(title); };
 for (const [key, child] of Object.entries(spec.properties)) {
  if (key==='passives') continue;
  if (child.type==='object') {
   const grid=get(keyLabel(key));
   for (const [sub, entry] of Object.entries(child.properties)) field(grid,[...path,key,sub],entry,child.required?.includes(sub));
   continue;
  }
  const title = child.type==='string' ? '이름과 설명' : spec.required?.includes(key) ? '기본 수치' : '개별 성장 설정';
  field(get(title),[...path,key],child,spec.required?.includes(key));
 }
 // Put the numbers designers tune most often first.
 for (const title of ['기본 수치','고유 효과','개별 성장 설정','이름과 설명']) {
  const grid=buckets.get(title); if (grid) parent.append(grid.parentNode);
 }
}
function render() {
 tabs();
 const items=sections();
 $('sections').replaceChildren(...items.map(([id,name,category])=>{
  const b=el('button',name); b.setAttribute('aria-current',String(id===section));
  if (category) {
   const tag=sectionCategory(category);
   tag.setAttribute('aria-hidden','true');
   b.prepend(tag);
  }
  b.onclick=()=>{section=id;render();};return b;
 }));
 const picker=$('section-picker');
 picker.replaceChildren(...items.map(([id,name,category])=>{
  const option=el('option',category ? '['+categoryNames[category]+'] '+name : name);
  option.value=id;
  if (category) option.dataset.category=category;
  return option;
 }));
 picker.value=section;
 picker.onchange=()=>{section=picker.value;render();};
 const [,name,category] = items.find(([id])=>id===section) ?? [];
 const heading=$('heading');
 heading.textContent=name ?? '';
 picker.dataset.category=category ?? '';
 if (category) heading.prepend(sectionCategory(category));
 $('filename').textContent=book+'.json'+(section?' / '+section:'');
 $('portrait').replaceChildren();
 if(portraits[book]) {const image=new Image();image.src=portraits[book];image.alt='';$('portrait').append(image);}
 const path=section?section.split('.'):[];
 const spec=path.reduce((s,k)=>s.properties[k],specs[book]);
 fields(path,spec);
 if (book === 'enemies') {
  const [group,id] = path;
  const kind = group === 'waves' ? waveSections[id][0] : id;
  $('portrait').append(enemyPortrait(kind,doc().draft.units[kind].name));
  if (group === 'units' && regionalArt.swamp[kind]) {
   const note = el('p','2·3막 기본 수치 공유','monster-note');
   const labels = {swamp:'안개 늪지',canyon:'가시 협곡',ruins:'달빛 유적',citadel:'심연 뿌리 성채',caldera:'잿빛 화염 제단'};
   for (const [theme, roster] of Object.entries(regionalArt)) {
    const label = labels[theme];
    const model = roster[kind];
    if (!model) continue;
    const icon = el('canvas');
    icon.width = icon.height = 40;
    const ctx = icon.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(creatureFrames(model),0,0,20,20,0,0,40,40);
    icon.style.verticalAlign = 'middle';
    const entry = el('span');
    entry.style.display = 'inline-block';
    entry.append(icon, label+' · '+model.name);
    note.append(entry);
   }
   $('fields').prepend(note);
  }
  if (group === 'units' && (kind === 'boss' || kind === 'briar')) {
   $('fields').prepend(el('p','원정 중간보스의 체력·피해·상자 보상은 등장 회차별 항목에서 조정합니다. 처치 경험치는 이곳의 기본값과 회차별 계산값 중 큰 값을 적용합니다.','monster-note'));
   for (const key of ['hp','damage']) $(`units.${kind}.${key}`).closest('label').hidden = true;
  }
 }
 refresh();
}
function refresh() {
 updatePreview(book,section);
 const d=doc(), changes=diff(d.base,d.draft), result=balanceSchemas[book].safeParse(d.draft);
 const issues=result.success?[]:result.error.issues;
 const invalid=new Map(issues.map(issue=>[issue.path.join('.'),issue.message]));
 const changed=new Set(changes.map(c=>controlId(c.path)));
 for (const input of $('fields').querySelectorAll('input,textarea,select')) {
  const error=invalid.get(input.id);
  input.setAttribute('aria-invalid',String(Boolean(error)));
  input.parentNode.classList.toggle('changed',changed.has(input.id));
  $(input.id+'-error').textContent=error??'';
 }
 const display=v=> v===undefined?'기본값 사용':v===null?'빈 값':String(v);
 $('changes').replaceChildren(...changes.map(({path,old,current})=>el('li',path.join('.')+' · '+display(old)+' → '+display(current))));
 $('review').hidden=!changes.length;
 $('change-count').textContent='변경 전후 비교 · '+changes.length+'개';
 $('save').disabled=busy||!changes.length||!!issues.length||d.conflict;
 $('publish-test').disabled=busy||Object.entries(documents).some(([name,d])=>d.conflict||!balanceSchemas[name].safeParse(d.draft).success);
 $('remove-test').disabled=busy;
 $('undo').disabled=busy||!changes.length;
 $('reload').hidden=!d.conflict;
 $('status').textContent = d.conflict ? '파일이 변경되었습니다. 최신 파일을 불러오세요.' : issues.length ? '입력 확인 · '+issues[0].path.join('.')+' · '+issues[0].message : (d.note || (changes.length?'저장 전 변경 '+changes.length+'개':'저장된 상태'));
 for (const [key,item] of Object.entries(documents)) $('dirty-'+key).hidden=!diff(item.base,item.draft).length;
}
$('undo').onclick=()=>{
 if (!confirm(names[book]+'의 미저장 변경을 취소할까요?')) return;
 doc().draft=structuredClone(doc().base); doc().note='변경을 취소했습니다.';render();
};
async function operation(work) {
 busy=true; document.querySelector('main').inert=true;
 try { await work(); }
 catch (error) {doc().note=error.message;}
 finally {busy=false;document.querySelector('main').inert=false;render();}
}
$('save').onclick=()=>operation(async()=>{
 const d=doc();
 const response=await fetch('/api/balance/'+book,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:d.draft,revision:d.revision})});
 const reply=await response.json();
 if(response.status===409) d.conflict=true;
 if(!response.ok) throw new Error(reply.message);
 d.base=structuredClone(d.draft);d.revision=reply.revision;d.note=book+'.json 저장 완료';
});
$('reload').onclick=()=>{
 if (!diff(doc().base,doc().draft).length || confirm('현재 파일의 미저장 변경을 버리고 최신 내용을 불러올까요?')) operation(()=>load(book));
};
window.addEventListener('beforeunload',event=>{
 if(Object.values(documents).some(d=>diff(d.base,d.draft).length)){event.preventDefault();event.returnValue='';}
});
try {await Promise.all(Object.keys(names).map(load));render();}
catch(error){$('heading').textContent='파일을 불러오지 못했습니다';$('status').textContent=error.message;$('save').disabled=$('undo').disabled=true;}

function showTest(state) {
 $('test-url').hidden=!state.active;
 $('test-state').textContent=state.active ? '게시 중 · '+state.version : '내려간 상태'+(state.removed!==undefined?' · 이전 배포 '+state.removed+'개 정리':'');
}
let testAction=0;
async function checkTest(){
 const action=testAction;
 try {
  const result=await fetch('/api/playtest');
  const state=await result.json();
  if(!result.ok) throw new Error(state.message);
  if(action===testAction) showTest(state);
 } catch(error){if(action===testAction) $('test-state').textContent=error.message;}
}
async function editTest(publish) {
 const changed=Object.entries(documents).filter(([,d])=>diff(d.base,d.draft).length).map(([key])=>names[key]);
 const prompt=publish ? '현재 게임 코드와 다섯 파일의 수치로 테스트판을 올릴까요? 미저장 변경: '+(changed.join(', ')||'없음') : '테스트판을 내리고 이 프로젝트의 이전 배포 링크도 모두 닫을까요?';
 if(!confirm(prompt)) return;
 testAction++;
 await operation(async()=>{
  $('test-state').textContent=publish?'테스트판 빌드·배포 중…':'테스트판을 내리고 이전 링크 확인 중…';
  try {
   const books=Object.fromEntries(Object.entries(documents).map(([name,d])=>[name,{data:d.draft,revision:d.revision}]));
   const res=await fetch('/api/playtest',{method:publish?'POST':'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify(publish?{books}:{})});
   const state=await res.json();
   if(!res.ok) throw new Error(state.message);
   showTest(state);
  } catch(error){$('test-state').textContent=error.message;}
 });
}
$('publish-test').onclick=()=>editTest(true);
$('remove-test').onclick=()=>editTest(false);
void checkTest();
