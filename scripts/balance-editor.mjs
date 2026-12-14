import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { balanceSchemas } from './balance-schema.mjs';

import { changePlaytest, testStatus } from './balance-playtest.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const revision = raw => createHash('sha256').update(raw).digest('hex');
const maxBytes = 512 * 1024;

function balanceApi(directory, playtest) {
 let deploying=false;
 return async (req, res, next) => {
  const testing = req.url === '/api/playtest';
  if (!testing && !req.url?.startsWith('/api/balance/')) return next();
  const book = req.url.slice('/api/balance/'.length);
  const reply = (status, body) => {
   res.writeHead(status, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'});
   res.end(JSON.stringify(body));
  };
  if (!testing && !Object.hasOwn(balanceSchemas, book)) return reply(404, {message:'알 수 없는 데이터 파일입니다.'});
  if (!/^127\.0\.0\.1:\d+$|^localhost:\d+$/.test(req.headers.host ?? '')) return reply(403, {message:'로컬 주소로 접속하세요.'});
  const file = join(directory, book + '.json');
  try {
   if (req.method === 'GET') {
    if (testing) return reply(200,await playtest.status());
    const raw = readFileSync(file, 'utf8');
    return reply(200, {data:JSON.parse(raw), revision:revision(raw)});
   }
   if (testing ? !['POST','DELETE'].includes(req.method) : req.method !== 'PUT') return reply(405, {message:'지원하지 않는 요청입니다.'});
   if (req.headers.origin !== 'http://' + req.headers.host || req.headers['content-type'] !== 'application/json') return reply(403, {message:'편집기에서 저장하세요.'});
   let bytes = 0;
   const chunks = [];
   for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > maxBytes) return reply(413, {message:'파일이 너무 큽니다.'});
    chunks.push(chunk);
   }
   let payload;
   try { payload = JSON.parse(Buffer.concat(chunks).toString()); }
   catch { return reply(400, {message:'JSON 형식을 확인하세요.'}); }
   if (testing) {
    if (deploying) return reply(409,{message:'다른 테스트판 작업이 진행 중입니다.'});
    let books=null;
    if (req.method==='POST') {
     books={};
     for(const [name,schema] of Object.entries(balanceSchemas)) {
      const draft=payload?.books?.[name];
      if(!schema.safeParse(draft?.data).success) return reply(422,{message:name+'.json의 입력값을 확인하세요.'});
      if(draft.revision!==revision(readFileSync(join(directory,name+'.json')))) return reply(409,{message:name+'.json이 외부에서 변경됐습니다. 초안을 확인하고 편집기를 다시 여세요.'});
      books[name]=draft.data;
     }
    }
    deploying=true;
    try {return reply(200,await playtest.change(books));}
    finally {deploying=false;}
   }
   const result = balanceSchemas[book].safeParse(payload?.data);
   if (!result.success) return reply(422, {message:'입력값을 확인하세요.', issues:result.error.issues.map(({path,message})=>({path,message}))});
   // Keep the revision check and rename together across requests to this server.
   if (revision(readFileSync(file)) !== payload.revision) {
    return reply(409, {message:'다른 편집에서 파일이 변경되었습니다. 수정 내용을 확인한 뒤 최신 파일을 불러오세요.'});
   }
   // Preserve authored skill order (it also controls the roll pool).
   const raw = JSON.stringify(payload.data, null, 2) + '\n';
   const temp = join(directory, '.' + book + '-' + randomUUID() + '.tmp');
   try { writeFileSync(temp, raw, {flag:'wx'}); renameSync(temp, file); }
   finally { rmSync(temp, {force:true}); }
   return reply(200, {revision:revision(raw)});
  } catch (error) {
   if(testing) return reply(502,{message:error.message});
   console.error(book, error.message);
   return reply(500, {message:book + '.json 파일을 읽거나 저장하지 못했습니다. 파일 형식과 권한을 확인하세요.'});
  }
 };
}

export async function startBalanceEditor({directory = join(project,'src/data/balance'), port = 5190, playtest = {change:changePlaytest,status:testStatus}} = {}) {
 const server = await createServer({
  root:join(project,'dev/balance-editor'), configFile:false, publicDir:false,
  server:{host:'127.0.0.1',port,strictPort:true,fs:{allow:[project]}},
  plugins:[{name:'local-balance-files', configureServer(vite) { vite.middlewares.use(balanceApi(directory,playtest)); }}],
 });
 await server.listen();
 return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
 const server = await startBalanceEditor();
 server.printUrls();
}
