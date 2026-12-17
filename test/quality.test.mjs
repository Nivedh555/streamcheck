import assert from 'node:assert/strict';
import test from 'node:test';
import { qualityGate } from '../src/quality.mjs';

const revision = 'a'.repeat(40);
const env = { SONAR_PROJECT_KEY: 'org&app', SONAR_TOKEN: 'private-token' };
const analysis = { revision, key: 'id&1' };

async function check(status, { git = async cmd => cmd === 'status' ? '' : revision,
  config = env, replies = [], head = revision } = {}) {
  const calls = [];
  const result = await qualityGate({ git, env: config, fetch: async (url, options) => {
    const reply = replies[calls.length];
    calls.push({ url, options });
    if (reply instanceof Error) throw reply;
    return reply instanceof Response ? reply : Response.json(reply);
  } });
  assert.equal(calls.length, replies.length);
  assert.equal(result.status, status);
  assert.equal(result.passed, status === 'passed');
  assert.equal(result.revision, head);
  assert.match(result.detail, /\S/);
  assert.ok(!JSON.stringify(result).includes(env.SONAR_TOKEN));
  return calls;
}

test('checks only the matching main analysis with authenticated, bounded requests', async () => {
  const calls = await check('passed', { replies: [{ analyses: [analysis] }, { projectStatus: { status: 'OK' } }] });
  assert.deepEqual(calls.map(call => call.url), [
    'https://sonarcloud.io/api/project_analyses/search?project=org%26app&branch=main&ps=1',
    'https://sonarcloud.io/api/qualitygates/project_status?analysisId=id%261',
  ]);
  for (const { options } of calls) {
    assert.equal(options.headers.Authorization, `Bearer ${env.SONAR_TOKEN}`);
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal instanceof AbortSignal);
  }
});

test('local holds never contact SonarCloud', async () => {
  await check('unconfigured', { config: { SONAR_TOKEN: env.SONAR_TOKEN } });
  await check('unconfigured', { config: { ...env, SONAR_TOKEN: ' ' } });
  await check('dirty', { git: async cmd => cmd === 'status' ? '?? file' : revision });
  await check('no-commit', { head: null, git: async () => { throw Object.assign(new Error(), { code: 1 }); } });
  await check('unavailable', { head: null, git: async () => { throw new Error(env.SONAR_TOKEN); } });
});

test('missing, abbreviated or different revisions cannot reach the gate', async () => {
  for (const analyses of [[], [{ ...analysis, revision: 'aaaaaaa' }], [{ ...analysis, revision: 'b'.repeat(40) }]]) {
    await check('stale', { replies: [{ analyses }] });
  }
});

test('non-OK, malformed and failed requests hold without leaking errors', async () => {
  const latest = { analyses: [analysis] };
  await check('failed', { replies: [latest, { projectStatus: { status: 'ERROR' } }] });
  await check('unavailable', { replies: [new Response(env.SONAR_TOKEN, { status: 403 })] });
  for (const reply of [{}, new Response('not JSON'), new Error(env.SONAR_TOKEN)]) {
    await check('unavailable', { replies: [latest, reply] });
  }
});
