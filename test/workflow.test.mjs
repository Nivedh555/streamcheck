import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { InMemoryMemoryStore } from '@future-agi/omega-memory';
import { runShift } from '../src/workflow.mjs';

const job = { id: 'night', cases: [{ name: 'private-case' }] };
const report = { failures: job.cases, passed: 0 };
const finding = { evidence: ['private-note'], confirmed: false };
const unexpected = async () => assert.fail('Repeated a completed agent');

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'streamcheck-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { dir, job, inspect: unexpected, investigate: unexpected };
}

function events(dir) {
  return readFileSync(join(dir, 'events.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
}

test('restart after killing Tester handoff, then reuse the finished result', async t => {
  const options = fixture(t);
  const { dir } = options;
  const source = `
    import { runShift } from ${JSON.stringify(new URL('../src/workflow.mjs', import.meta.url))};
    await runShift({
      dir: process.argv[1], job: ${JSON.stringify(job)},
      inspect: async job => ({ failures: job.cases, passed: 0 }),
      investigate: async () => { throw new Error('continued past hook'); },
      async onSaved(next) {
        if (!next.includes('investigator')) return;
        process.send('saved');
        await new Promise(() => setInterval(() => {}, 1000));
      },
    });`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', source, dir], {
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'], timeout: 30000,
  });
  const exit = once(child, 'exit');
  assert.equal((await Promise.race([once(child, 'message'), exit]))[0], 'saved');
  assert.ok(child.kill('SIGKILL'));
  await exit;

  const result = await runShift({ ...options, investigate: async input => {
    assert.deepEqual(input, report);
    return finding;
  } });
  assert.deepEqual(result, finding);
  assert.deepEqual(await runShift(options), finding);
  const { checkpoint, snapshot } = JSON.parse(readFileSync(join(dir, 'checkpoint.json'), 'utf8'));
  assert.equal(checkpoint.phase, 'finished');
  const memory = new InMemoryMemoryStore();
  await memory.restoreSnapshot(snapshot);
  const records = await memory.list('global');
  for (const value of [report, finding]) {
    assert.ok(records.some(record => record.content === JSON.stringify(value)));
  }
  const log = events(dir);
  assert.ok(log.some(event => event.kind === 'workflow.resumed'));
  assert.deepEqual(log.filter(e => e.kind === 'workflow.step.finished').map(e => e.nodeId),
    ['input', 'tester', 'investigator', 'final']);
  for (const event of log) {
    assert.ok(Number.isFinite(Date.parse(event.timestamp)));
    assert.ok(Object.keys(event).every(key => ['kind', 'nodeId', 'workflowRunId', 'timestamp'].includes(key)));
  }
  assert.doesNotMatch(JSON.stringify(log), /private-/);
});

test('resume after Investigator without repeating either agent', async t => {
  const options = fixture(t);
  await assert.rejects(runShift({
    ...options, inspect: async () => report, investigate: async () => finding,
    async onSaved(next) {
      if (next.includes('final')) throw new Error('interrupted before output');
    },
  }), /interrupted before output/);
  assert.deepEqual(await runShift(options), finding);
  await assert.rejects(runShift({ ...options, job: { ...job, cases: [] } }), /job mismatch/);
});

test('failed investigation can retry only for the same job', async t => {
  const options = fixture(t);
  await assert.rejects(runShift({ ...options, inspect: async () => report,
    investigate: async () => { throw new Error('private-error'); },
  }), /private-error/);
  const log = events(options.dir);
  assert.ok(log.some(event => event.kind === 'workflow.failed'));
  assert.doesNotMatch(JSON.stringify(log), /private-error/);
  for (const other of [{ ...job, id: 'other' }, { ...job, cases: [] }]) {
    await assert.rejects(runShift({ ...options, job: other }), /job mismatch/);
  }
  assert.deepEqual(await runShift({ ...options, investigate: async () => finding }), finding);
});
