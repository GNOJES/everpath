import { growthTrial } from './helpers/growth-trial';

const [role,level,aid='none',build='attack',start='0',size='24']=process.argv.slice(2);
const tier=Number(level);
if(!Number.isInteger(tier)||tier<0||tier>20||!Number.isInteger(+start)||+start<0||!Number.isInteger(+size)||+size<1) throw Error('tier, start or size');
if(!['none','revive','heal1','heal2'].includes(aid)||!['attack','alt','light','vitality'].includes(build)) throw Error('aid or build');
if(role!=='warrior' && role!=='archer' && role!=='mage') throw Error('hero');
for(let i=+start;i<+start + +size;i++) console.log(JSON.stringify(growthTrial(role,i,tier,aid,build)));
