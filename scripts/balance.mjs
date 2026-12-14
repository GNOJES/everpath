import { readFile, rename, writeFile, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { balanceSchemas } from './balance-schema.mjs';

const directory = new URL('../src/data/balance/', import.meta.url);
const [command = 'check', book, path, value, ...extra] = process.argv.slice(2);
const usage = 'balance check | show <직업 또는 growth> [필드.경로] | set <직업 또는 growth> <필드.경로> <값>';
function validate(name, data) {
 const result = balanceSchemas[name].safeParse(data);
 if (!result.success) throw new Error(result.error.issues.map(issue => `${name}.json · ${issue.path.join('.')}: ${issue.message}`).join('\n'));
}
async function read(name) {
 if (!Object.hasOwn(balanceSchemas, name)) throw new Error(`파일 이름: ${Object.keys(balanceSchemas).join(', ')}`);
 const file = new URL(name + '.json', directory);
 const raw = await readFile(file, 'utf8');
 try { return {file, data: JSON.parse(raw)}; }
 catch (error) { throw new Error(`${name}.json: ${error.message}`); }
}
async function main() {
 if (command === 'check' && !book) {
  let skillCount = 0;
  for (const name of Object.keys(balanceSchemas)) {
   const {data} = await read(name);
   validate(name, data);
   skillCount += Object.keys(data.skills ?? {}).length;
  }
  console.log(`밸런스 데이터 정상 · 영웅 3명, 고유 스킬 ${skillCount}개, 공통 성장`);
  return;
 }
 if (!['show','set'].includes(command) || !book || extra.length || (command === 'show' && value !== undefined) || (command === 'set' && (!path || value === undefined))) throw new Error(usage);
 const {file, data} = await read(book);
 let field = data, parent, key;
 for (const part of path ? path.split('.') : []) {
  if (!field || typeof field !== 'object' || !Object.hasOwn(field, part) || (Array.isArray(field) && !/^\d+$/.test(part))) throw new Error(`알 수 없는 필드: ${path}`);
  parent = field; key = part; field = parent[key];
 }
 if (command === 'show') { console.log(JSON.stringify(field, null, 2)); return; }
 if (typeof field !== 'string' && typeof field !== 'number') throw new Error('숫자 또는 설명 필드를 지정하세요. 단계별 배열은 .0부터 시작합니다.');
 if (typeof field === 'number' && !value.trim()) throw new Error('숫자를 입력하세요.');
 parent[key] = typeof field === 'number' ? Number(value) : value;
 validate(book, data);
 const temp = new URL(`.${book}-${randomUUID()}.tmp`, directory);
 try {
  await writeFile(temp, JSON.stringify(data, null, 2) + '\n', {flag:'wx'});
  await rename(temp, file);
 } finally { await rm(temp, {force:true}); }
 console.log(`${book}.${path}: ${JSON.stringify(field)} → ${JSON.stringify(parent[key])}`);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
