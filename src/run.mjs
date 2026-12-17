import { mkdirSync, readdirSync, readFileSync, writeFileSync, renameSync, existsSync, appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { runShift } from './workflow.mjs';
import { inspect, investigate } from './analysis.mjs';
import { jobSchema } from './cases.mjs';
import { qualityGate } from './quality.mjs';
import { review } from './review.mjs';
import { morning } from './morning.mjs';

export const root = resolve(import.meta.dirname, '..');
export const runRoot = join(root, 'runs');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const active = new Set();
export function readReport(id,base=runRoot) {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) return null;
  const file=join(base,id,'report.json');
  return existsSync(file) ? read(file) : null;
}

export function history(base=runRoot) {
  if (!existsSync(base)) return [];
  return readdirSync(base).map(id => readReport(id, base)).filter(Boolean)
    .map(({id,createdAt,summary})=>({id,createdAt,summary}))
    .sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,100);
}

export function atomic(file, obj) {
  const temp = file + '.' + randomUUID() + '.tmp';
  writeFileSync(temp,JSON.stringify(obj,null,2),{flush:true});
  renameSync(temp,file);
}

export async function execute({id=randomUUID(),cases,review:live=false,observations={},onSaved,base=runRoot}={}) {
  const job=jobSchema.parse({id,cases,review:live});
  const dir=join(base,job.id);
  if(active.has(dir)) throw new Error('Run already active');
  active.add(dir);
  try {
    mkdirSync(dir,{recursive:true});
    const log=join(dir,'events.jsonl');
    const event=(kind,fields={})=>appendFileSync(log,JSON.stringify({timestamp:new Date().toISOString(),kind,...fields})+'\n');
    const report=await runShift({dir,job,inspect,onSaved,investigate:async raw=>{
      const verified=await investigate(raw);
      if (live) {
        event('tirion.started');
        try {
          verified.review=await review(verified);
          event('tirion.finished');
        } catch {
          event('tirion.failed');
          verified.review='No model review available. Only the measured SDK checks completed.';
        }
      }
      return verified;
    }});
    const prior=readReport(id,base);
    if (prior) return prior;
    const gate=await qualityGate();
    event('sonar.checked',{status:gate.status});
    event('report.prepared');
    const events=readFileSync(log,'utf8').trim().split('\n').map(line=>JSON.parse(line));
    const output={...report,observations,gate,events,createdAt:new Date().toISOString()};
    const md = join(dir, 'morning.md');
    writeFileSync(md+'.tmp',morning(output),{flush:true});
    renameSync(md+'.tmp',md);
    atomic(join(dir,'report.json'),output);
    return output;
  } finally { active.delete(dir); }
}
