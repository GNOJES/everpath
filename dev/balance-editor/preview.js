import { balanceSchemas } from '../../scripts/balance-schema.mjs';
import { weaponRanks } from '../../src/game/combat-scaling.ts';
import { previewRows } from './preview-stats.js';

const $ = id => document.getElementById(id);
const textNode = (tag, text) => Object.assign(document.createElement(tag),{textContent:text});
const format = value => value === null ? '상시' : new Intl.NumberFormat('ko',{maximumFractionDigits:3}).format(value);
function metric(saved, draft) {
 const cell = document.createElement('td');
 cell.append(textNode('span',format(saved)));
 if (saved !== draft) {
  cell.className='metric-changed';
  cell.append(textNode('small',' → '),textNode('strong',format(draft)));
  cell.title = `저장값 ${saved} → 편집값 ${draft}`;
 }
 return cell;
}

function comparisonTable(firstColumn) {
 const table=document.createElement('table'), header=table.createTHead().insertRow();
 for (const title of [firstColumn,'발동 피해','쿨타임(초)','DPS']) header.append(textNode('th',title));
 table.createTBody();
 return table;
}

function addMetrics(row, saved, draft) {
 for (const key of ['damage','cooldown','dps']) row.append(metric(saved[key],draft[key]));
}

function classTable(doc, growth, attacks, rank, scenario) {
 const table=comparisonTable('공격');
 table.className='class-table';
 for (const [id,name] of attacks) {
  const tr=table.tBodies[0].insertRow(), heading=textNode('th',name);
  heading.scope='row';
  if (id==='weapon') heading.append(textNode('small','기본무기'));
  tr.append(heading);
  const rows=previewRows(doc.draft,growth.draft,id,scenario);
  const draft=rows[rank-1];
  if (!draft) {
   const cell=textNode('td',`최대 ${rows.length}단계`);
   cell.colSpan=3; cell.className='rank-limit'; tr.append(cell);
   continue;
  }
  const saved=previewRows(doc.base,growth.base,id,scenario)[rank-1];
  addMetrics(tr,saved,draft);
 }
 return table;
}

export function setupPreview(documents, selectEditorHero) {
 let hero='warrior', ability='weapon', location='', overview=true;
 const heroPicker=$('preview-hero'), attackPicker=$('preview-ability');
 const rankPicker=$('preview-rank');
 for (let i=1;i<=weaponRanks;i++) rankPicker.add(new Option(i+'단계',String(i)));
 for (const key of ['power','haste']) for (let i=0;i<=5;i++) $('preview-'+key).add(new Option(i+'단계',String(i)));
 function draw() {
  $('compare-class').setAttribute('aria-pressed',String(overview));
  $('compare-attack').setAttribute('aria-pressed',String(!overview));
  $('preview-rank-label').hidden=!overview;
  $('preview-attack-label').hidden=overview;
  $('preview-class').hidden=!overview && !location.startsWith('growth/');
  const doc=documents[hero], growth=documents.growth;
  const attacks=[['weapon',doc.draft.hero.weapon],...Object.entries(doc.draft.skills).map(([id,s])=>[id,s.name])];
  if (!Object.hasOwn(doc.draft.skills,ability) && ability!=='weapon') ability='weapon';
  // Reuse the controls so typing in a form or changing comparison settings keeps focus.
  if (attacks.some(([id,name],i)=>attackPicker.options[i]?.text!==name || attackPicker.options[i]?.value!==id)) {
   attackPicker.replaceChildren(...attacks.map(([id,name])=>new Option(name,id)));
  }
  attackPicker.value=ability;
  const output=$('preview-output'), targets=$('preview-targets').valueAsNumber;
  $('preview-bow').parentElement.hidden=$('preview-distance').parentElement.hidden=!doc.draft.skills.pierce;
  const scenario={targets,bow:Number($('preview-bow').value),distance:Number($('preview-distance').value),power:Number($('preview-power').value),haste:Number($('preview-haste').value),fullVolley:$('preview-volley').checked};
  const invalid = [hero,'growth'].find(key=>!balanceSchemas[key].safeParse(documents[key].draft).success);
  if (invalid || !Number.isInteger(targets) || targets<1 || targets>100) {
   output.replaceChildren(textNode('p',invalid?`${invalid}.json의 입력 오류를 수정하면 비교가 다시 표시됩니다.`:'명중 가능한 적 수를 1~100 사이의 정수로 입력하세요.'));
   return;
  }
  const assumptions=textNode('p',`적 ${targets}명 · 공격/가속 패시브 ${scenario.power}/${scenario.haste} · 이론 DPS`);
  assumptions.className='preview-key';
  if (overview) {
   output.replaceChildren(classTable(doc,growth,attacks,Number(rankPicker.value),scenario),assumptions);
   return;
  }
  const before=previewRows(doc.base,growth.base,ability,scenario);
  const after=previewRows(doc.draft,growth.draft,ability,scenario);
  const table=comparisonTable('단계');
  const body=table.tBodies[0], details=$('preview-detail');
  const detail=document.createElement('details');detail.id='preview-detail';detail.open=details?.open??false;
  detail.append(textNode('summary','단계별 명중 내역'));
  const list=document.createElement('ul');
  for(const [i,row] of after.entries()){
   const saved=before[i], tr=body.insertRow();tr.append(textNode('th',row.label));
   addMetrics(tr,saved,row);
   list.append(textNode('li',row.label+' · '+(saved.detail===row.detail?row.detail:saved.detail+' → '+row.detail)));
  }
  detail.append(list);
  output.replaceChildren(table,assumptions,detail);
 }
 $('compare-class').onclick=()=>{overview=true;draw();};
 $('compare-attack').onclick=()=>{overview=false;draw();};
 rankPicker.onchange=draw;
 heroPicker.onchange=()=>{
  hero=heroPicker.value; ability='weapon';
  if (overview && !location.startsWith('growth/')) selectEditorHero(hero);
  else draw();
 };
 attackPicker.onchange=()=>{ability=attackPicker.value;draw();};
 $('scenario').addEventListener('input',draw);
 return (book,section)=>{
  $('preview').hidden = book === 'enemies';
  if (book === 'enemies') return;
  $('preview').inert=false;
  const next=book+'/'+section;
  if(next!==location){
   if(book!=='growth'){
    hero=book;
    ability=section.startsWith('skills.')?section.slice(7):'weapon';
   }
   location=next;
  }
  heroPicker.value=hero;
  draw();
 };
}
