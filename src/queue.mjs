import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, mkdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { atomic, execute, root } from './run.mjs';

const queue=join(root,'.state','pending');
async function processJob(file,run){
  const job=JSON.parse(readFileSync(file,'utf8'));
  const report=await run(job);
  unlinkSync(file);
  return report;
}

// Store only normalized scenario metadata. Source traces and product conversations stay out of the queue.
export async function enqueue({cases,observations},dir=queue,run=execute){
  mkdirSync(dir,{recursive:true});
  const id=randomUUID();
  const file=join(dir,id+'.json');
  atomic(file,{id,cases,observations});
  return processJob(file,run);
}

export async function recover(dir=queue,run=execute){
  if(!existsSync(dir))return;
  for(const file of readdirSync(dir).filter(name=>/^[a-f0-9-]{36}\.json$/.test(name))){
    try { await processJob(join(dir,file),run); }
    catch { console.error('Unfinished replay needs review:',file); }
  }
}
