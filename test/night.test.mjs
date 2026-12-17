import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { runNight } from '../src/night.mjs';

const minute = 60_000;
const interval = 15 * minute;
const sixHours = 6 * 60 * minute;

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'streamcheck-night-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  let utc = Date.parse('2026-03-08T01:30:00-05:00');
  let up = 0;
  const clock = {
    now: () => ({ utc, up }),
    advance(ms, wall = ms) { up += ms; utc += wall; },
    async sleep(ms) { clock.advance(ms); },
  };
  const jobs = [];
  const execute = async job => {
    jobs.push({ ...job, started: utc });
    clock.advance(1234);
    return { summary: { total: job.cases?.length ?? 6 } };
  };
  return { root, execute, clock, jobs };
}

function events(root, shift) {
  return readFileSync(join(root, 'runs', shift, 'shift.jsonl'), 'utf8').trim()
    .split('\n').map(line => JSON.parse(line));
}

test('25 launches span six hours across daylight saving without cadence drift', async t => {
  const options = fixture(t);
  const shift = await runNight(options);
  const { jobs, root } = options;
  assert.equal(jobs.length, 25);
  assert.equal(new Set(jobs.map(job => job.id)).size, jobs.length);
  jobs.forEach((job, index) => {
    assert.equal(job.started - jobs[0].started, index * interval);
    assert.match(job.id, /^[a-z0-9-]{1,64}$/);
    assert.equal('cases' in job, false);
  });
  const log = events(root, shift);
  assert.equal(log.at(-1).kind, 'shift.finished');
  assert.ok(log.at(-1).elapsedMs >= sixHours);
  assert.equal(log.filter(event => event.kind === 'batch.finished').length, 25);
  assert.ok(log.every(event => event.mode === 'test' && Number.isFinite(Date.parse(event.timestamp))));
  assert.notEqual(await runNight(options), shift);
});

test('restart resumes pending id, retains completed batches and resets the timer', async t => {
  const options = fixture(t);
  const { root, clock, jobs, execute } = options;
  const cases = [{ id: 'private-input', label: 'local', reason: 'stop' }];
  mkdirSync(join(root, 'data'));
  writeFileSync(join(root, 'data', 'night-cases.json'), JSON.stringify(cases));
  let interrupted;
  await assert.rejects(runNight({ ...options, execute: async job => {
    if (jobs.length === 1) {
      interrupted = job.id;
      throw new Error('private-failure');
    }
    return execute(job);
  } }), /private-failure/);
  clock.advance(sixHours);
  const shift = await runNight(options);
  assert.equal(jobs[1].id, interrupted);
  assert.equal(jobs.length, 27);
  assert.equal(new Set(jobs.map(job => job.id)).size, jobs.length);
  assert.ok(jobs.at(-1).started - jobs[2].started >= sixHours);
  assert.deepEqual(jobs[1].cases, cases);
  const log = events(root, shift);
  assert.ok(log.some(event => event.kind === 'batch.resumed' && event.batch === interrupted));
  assert.ok(log.some(event => event.reason === 'process-restart'));
  assert.doesNotMatch(JSON.stringify(log), /private-/);
});

for (const reason of ['missed-heartbeat', 'clock-change']) {
  test('restart the evidence timer on ' + reason + ' without backfilling', async t => {
    const options = fixture(t);
    const { root, jobs, clock } = options;
    const sleep = clock.sleep;
    clock.sleep = async ms => {
      clock.sleep = sleep;
      if (reason === 'missed-heartbeat') clock.advance(sixHours);
      else clock.advance(ms, -interval);
    };
    const shift = await runNight(options);
    const log = events(root, shift);
    assert.equal(log.filter(event => event.reason === reason).length, 1);
    assert.equal(jobs.length, 26);
    assert.equal(jobs.at(-1).started - jobs[1].started, sixHours);
    assert.equal(new Set(jobs.map(job => job.id)).size, jobs.length);
  });
}

test('lock excludes a competing process and releases on a hard crash', async t => {
  const options = fixture(t);
  const source = `
    import { runNight } from ${JSON.stringify(new URL('../src/night.mjs', import.meta.url))};
    await runNight({
      root: process.argv[1],
      clock: { now: () => ({ utc: Date.now(), up: performance.now() }) },
      async execute({ id }) {
        process.send(id);
        await new Promise(() => setInterval(() => {}, 1000));
      },
    });`;
  const worker = spawn(process.execPath, ['--input-type=module', '-e', source, options.root], {
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'], timeout: 30000,
  });
  const exited = once(worker, 'exit');
  let interrupted;
  try {
    [interrupted] = await Promise.race([once(worker, 'message'), exited]);
    assert.match(interrupted, /^batch-/);
    await assert.rejects(runNight(options), /already running/);
    assert.equal(options.jobs.length, 0);
  } finally {
    worker.kill('SIGKILL');
    await exited;
  }
  await runNight(options);
  assert.equal(options.jobs[0].id, interrupted);
  assert.equal(options.jobs.length, 26);
});

test('bad local cases fail closed and do not run the default suite', async t => {
  const options = fixture(t);
  mkdirSync(join(options.root, 'data'));
  writeFileSync(join(options.root, 'data', 'night-cases.json'), '[]');
  await assert.rejects(runNight(options), /non-empty/);
  assert.equal(options.jobs.length, 0);
});
