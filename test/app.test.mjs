import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chat } from '../src/api.mjs';
import { localServer } from '../src/server.mjs';
import { enqueue, recover } from '../src/queue.mjs';
import { execute, history, readReport } from '../src/run.mjs';
import { parseUpload } from '../src/import.mjs';
import sample from '../public/sample.json' with {type:'json'};

test('shop chat blocks on interrupted save, recovers and persists exactly one explicit retry',async()=>{
  const turn={message:'Save Arc Headphones'};
  const stuck=await chat({...turn,mode:'interrupted'});
  assert.equal(stuck.trace.executions,0);
  assert.equal(stuck.trace.next,'AI_MissingToolResultsError');
  const fixed=await chat({...turn,mode:'repaired'});
  assert.equal(fixed.trace.executions,0);
  assert.equal(fixed.trace.next,'accepted');
  const retry=await chat(turn);
  assert.equal(retry.trace.executions,1);
  assert.deepEqual(retry.ids,['arc']);
  const ask=await chat({message:'What is its price?',context:retry.context});
  assert.match(ask.text,/8,990/);
  assert.equal(ask.action,'answer');
});

test('local server validates origin and reads full catalog',async t=>{
  const server=localServer().listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port;
  const data=await (await fetch(url+'/api/products')).json();
  assert.equal(data.length,52);
  assert.equal((await fetch(url+'/api/history',{headers:{Origin:'https://example.org'}})).status,403);
  assert.equal((await fetch(url+'/.env')).status,404);
  assert.equal((await fetch(url+'/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,400);
});

test('a queued import survives interruption and generates a report without raw tool input',async t=>{
  const base=mkdtempSync(join(tmpdir(),'sc-check-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const dir=join(base,'queue');
  const data=structuredClone(sample);
  data.traces[0].events[1].input={text:'sensitive-test-value'};
  const job=parseUpload(data);
  await assert.rejects(enqueue(job,dir,async()=>{throw new Error('interrupted');}),/interrupted/);
  const [file]=readdirSync(dir);
  assert.ok(!readFileSync(join(dir,file),'utf8').includes('sensitive-test-value'));
  await recover(dir,item=>execute({...item,base}));
  assert.deepEqual(readdirSync(dir),[]);
  const [{id}]=history(base);
  const result=readReport(id,base);
  assert.equal(result.summary.verified,1);
  assert.equal(result.observations['cut-short'].finding,'unresolved');
  assert.equal(result.events.filter(e=>e.kind==='workflow.step.finished'&&e.nodeId==='tester').length,1);
  assert.match(readFileSync(join(base,id,'morning.md'),'utf8'),/StreamCheck/);
  assert.equal(readReport('../secret',base),null);
});
