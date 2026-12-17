import { z } from 'zod';
import { replay } from './replay.mjs';

export const chatSchema=z.object({message:z.string().trim().min(1).max(350),context:z.array(z.string().max(50)).max(10).default([]),
  mode:z.enum(['normal','interrupted','repaired']).default('normal'),live:z.boolean().default(false)}).strict();

export async function save(result,mode){
  const {state,executions,next,version}=await replay({reason:mode==='normal'?'stop':'length',repaired:mode!=='interrupted',note:result.ids[0]});
  const trace={state,executions,next,version};
  if (state==='output-available' && executions===1) return {...result,trace};
  const text=state==='output-error'?'The save was interrupted. Nothing was added. You can retry.':'Saving…';
  return {...result,text,trace};
}
