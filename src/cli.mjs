import { execute, root, atomic } from './run.mjs';
import { join } from 'node:path';
import { mkdirSync, existsSync, readFileSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const state=join(root,'.state');
mkdirSync(state,{recursive:true});
const pointer=join(state,'active.json');
const pending=existsSync(pointer);
const task=pending? JSON.parse(readFileSync(pointer,'utf8')) : {
  id:'demo-'+randomUUID(),review:process.argv.includes('--review')
};
if(!pending) atomic(pointer,task);
console.log(pending?'Resuming':'Starting',task.id);
const onSaved=async next=>{
  console.log('Checkpoint saved. Next:',next.join(', ') || 'complete');
  if(next.includes('investigator') && process.argv.includes('--pause')){
    console.log('Tester saved. Stop with Ctrl+C. Restart using npm run demo.');
    await new Promise(()=>setInterval(()=>{},60000));
  }
};
const result=await execute({...task,onSaved});
unlinkSync(pointer);
console.table(result.rows.map(r=>({case:r.label,verdict:r.verdict,before:r.new.next,after:r.fixedNew.next,saves:r.fixedNew.executions})));
console.log('SonarQube:',result.gate.detail);
if(result.review) console.log(result.review);
console.log('Report:',join('runs',result.id,'report.json'));
