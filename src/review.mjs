import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {existsSync, mkdtempSync, rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const invoke=promisify(execFile);
const installed=join(process.env.LOCALAPPDATA || '', 'Programs', 'tirion', 'tirion.exe');
const bin= process.platform==='win32' && existsSync(installed) ? installed : 'tirion';
export async function consult(prompt) {
  const cwd=mkdtempSync(join(tmpdir(),'streamcheck-ask-'));
  const args=['--mode','ask','--access','manual','--deny-tool','*','--no-subagents','--no-memory-auto-save',
    '--ephemeral','--reasoning-effort','low','--prompt-permission-mode','fail-on-ask','--timeout','70','--format','result-json','--prompt',prompt];
  try {
    const {stdout}=await invoke(bin,args,{cwd,windowsHide:true,timeout:80000,maxBuffer:2000000});
    const result=JSON.parse(stdout);
    if(result.outcome?.status!=='completed' || !result.final_text) throw new Error('Model unavailable');
    return result.final_text.slice(0,2500);
  } finally {
    try { rmdirSync(cwd); } catch { /* Never remove files created by the provider. */ }
  }
}

export async function review({rows}) {
  const context=rows.map(({reason,client,verdict,verified,evidence,new:raw,fixedNew:fixed})=>({
    reason,client,verdict,verified,evidence,raw:raw.next,after:fixed.next
  }));
  return consult('As the StreamCheck Investigator, explain the measured shopping chat issue in 80 words. Cite the retrieved links. Separate observed behavior from hypotheses. No claims of merge readiness. ' + JSON.stringify(context));
}
