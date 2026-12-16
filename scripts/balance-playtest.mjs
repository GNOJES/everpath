import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cp, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'vite';

const run = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
// Pinned to the disposable project. Never inherit a project from the working checkout.
const projectId = 'prj_QG3XDVamCihI5XnfhZatGy2AgnDd';
const orgId = 'team_29f6bgbXyErDYWCiaJ4j4S5f';
const projectName = 'everpath-balance-test';
export const testUrl = 'https://everpath-balance-test.vercel.app';

export async function preparePlaytest(directory, books) {
 const output = join(directory,'.vercel/output');
 await mkdir(join(output,'static'),{recursive:true});
 await writeFile(join(directory,'.vercel/project.json'),JSON.stringify({orgId,projectId,projectName}));
 const routes = books
  ? [{src:'/(.*)',headers:{'Cache-Control':'no-store'},continue:true},{src:'^/$',dest:'/index.html'},{handle:'filesystem'}]
  : [{src:'/(.*)',status:404}];
 await writeFile(join(output,'config.json'),JSON.stringify({version:3,routes}));
 if (!books) {
  await writeFile(join(output,'static/404.html'),'<!doctype html><meta charset=utf-8><title>EVERPATH</title>테스트판을 내렸습니다.');
  return;
 }
 const snapshot = join(directory,'game');
 await mkdir(snapshot);
 for (const path of ['src','public','index.html','tsconfig.json','package.json']) {
  await cp(join(root,path),join(snapshot,path),{recursive:true});
 }
 await symlink(join(root,'node_modules'),join(snapshot,'node_modules'),'dir');
 for (const [name,data] of Object.entries(books)) {
  await writeFile(join(snapshot,'src/data/balance',name+'.json'),JSON.stringify(data));
 }
 const version = 'TEST-'+randomUUID().slice(0,8);
 await build({root:snapshot,configFile:false,envFile:false,logLevel:'error',
  define:{'import.meta.env.VITE_BUILD_VERSION':JSON.stringify(version), 'import.meta.env.VITE_STAGE_PRACTICE':'true'},
  build:{outDir:join(output,'static'),emptyOutDir:true}});
 await writeFile(join(output,'static/version.json'),JSON.stringify({version}));
 await rm(snapshot,{recursive:true,force:true});
 return version;
}

async function cli(directory,args) {
 const env = {...process.env, VERCEL_TELEMETRY_DISABLED:'1',NO_COLOR:'1'};
 delete env.VERCEL_PROJECT_ID;
 delete env.VERCEL_ORG_ID;
 delete env.VERCEL_TEAM_ID;
 // No interactive linking, inherited repository settings or shell interpolation.
 const executable = env.EVERPATH_VERCEL_CLI || 'npx';
 const prefix = env.EVERPATH_VERCEL_CLI ? [] : ['--yes','vercel@59.17.0'];
 try {
  const {stdout} = await run(executable,[...prefix,...args,'--scope','gnojes1'],{
   cwd:directory,env,timeout:240000,maxBuffer:2*1024*1024});
  return stdout.trim();
 } catch (error) {
  if (/login|token|authenticat|credential/i.test(error.stderr ?? '')) throw new Error('Vercel CLI 인증을 확인하세요. 터미널에서 npx vercel@59.17.0 login 실행 후 다시 시도하세요.');
  throw new Error('Vercel 요청 실패 · '+(error.stderr?.split('\n').findLast(line=>/Error:/i.test(line)) ?? error.code ?? '연결을 확인하세요.'));
 }
}
async function observed(url) {
 return fetch(url+'?probe='+randomUUID(),{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(12000)});
}
async function verify(url, closed, version) {
 let consecutive=0;
 for (let i=0;i<15;i++) {
  const response = await observed(closed ? url+'/' : url+'/version.json');
  if (closed) {
   consecutive=[404,410].includes(response.status) ? consecutive+1 : 0;
   if(consecutive>=2) return;
  }
  if (!closed && response.ok && (await response.json().catch(()=>({}))).version === version) return;
  if(i<14) await delay(1000);
 }
 throw new Error('공개 주소 확인 실패 · '+url+' · 상태를 확인하고 다시 시도하세요.');
}

export async function testStatus() {
 const response = await observed(testUrl+'/version.json');
 if ([404,410].includes(response.status)) return {active:false,url:testUrl};
 if (response.ok) {
  const {version} = await response.json();
  if (/^TEST-[a-f0-9]{8}$/.test(version)) return {active:true,url:testUrl,version};
 }
 throw new Error('테스트판 상태를 확인할 수 없습니다.');
}

export async function changePlaytest(books) {
 const directory = await mkdtemp(join(await realpath(tmpdir()),'everpath-balance-test-'));
 try {
  const api = async (path,args=[]) => {
   const result = await cli(directory,['api',path,...args]);
   return result ? JSON.parse(result) : {};
  };
  const project = await api('/v9/projects/'+projectId);
  if (project.id!==projectId || project.accountId!==orgId || project.name!==projectName || project.link) {
   throw new Error('전용 테스트 프로젝트의 소유권 또는 Git 연결 상태를 확인하세요.');
  }
  const version = await preparePlaytest(directory,books);
  const kind = books ? 'game' : 'offline';
  const output = JSON.parse(await cli(directory,['deploy','--prod','--prebuilt','--yes','--json','--meta','balanceEditor='+kind]));
  const release = output.deployment ?? output;
  if (!/^dpl_\w+$/.test(release.id)) throw new Error('테스트 배포 ID 확인 실패');
  const deployment = await api('/v13/deployments/'+release.id);
  const published = 'https://'+deployment.url;
  if (deployment.projectId!==projectId || deployment.meta?.balanceEditor!==kind) throw new Error('테스트 배포 식별 실패');
  if (books) {
   await verify(testUrl,false,version);
   const home=await observed(testUrl+'/');
   if(!home.ok || !(await home.text()).includes('id="app"')) throw new Error('테스트판 첫 화면을 확인하지 못했습니다.');
   return {active:true,url:testUrl,version,deployment:published};
  }
  await verify(testUrl,true);
  // Enumerate server-side, including previous editor sessions and interrupted uploads.
  const old=[];
  let cursor;
  do {
   const query=new URLSearchParams({projectId,limit:'100'});
   if(cursor) query.set('until',String(cursor));
   const page=await api('/v7/deployments?'+query);
   for(const entry of page.deployments) {
    if(entry.uid===deployment.id) continue;
    if(entry.projectId!==projectId || !/^dpl_\w+$/.test(entry.uid) || !/^[a-z\d-]+\.vercel\.app$/.test(entry.url)) throw new Error('테스트 배포 목록 확인 실패');
    old.push(entry);
   }
   cursor=page.pagination?.next;
  } while(cursor);
  for(const entry of old) {
   await api('/v13/deployments/'+entry.uid,['-X','DELETE','--dangerously-skip-permissions']);
   await verify('https://'+entry.url,true);
  }
  return {active:false,url:testUrl,removed:old.length};
 } finally {await rm(directory,{recursive:true,force:true});}
}
