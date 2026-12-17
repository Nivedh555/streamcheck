import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { Readable } from 'node:stream';
import test from 'node:test';
import handler from '../api/index.mjs';
import { answer, catalog } from '../src/market.mjs';
import { defaultCases } from '../src/cases.mjs';
import { reports, rememberReport } from '../web/reports.mjs';
import old from 'ai-old/package.json' with { type: 'json' };
import current from 'ai-new/package.json' with { type: 'json' };

async function request(url, body, headers = {}, stream = false) {
  const req = Object.assign(stream ? Readable.from([body]) : { body }, {
    url, method: body === undefined ? 'GET' : 'POST',
    headers: { host: 'shop.test', 'content-type': 'application/json', ...headers },
  });
  const response = { setHeader(name, value) { this[name.toLowerCase()] = value; },
    end(text) { this.data = JSON.parse(text); } };
  await handler(req, response);
  assert.equal(response['cache-control'], 'no-store');
  assert.equal(response['access-control-allow-origin'], undefined);
  return { status: response.statusCode, data: response.data };
}

test('hosted routes expose only the catalog and reject private paths and foreign origins', async () => {
  const products = await request('/api/index?route=products');
  assert.deepEqual(products, { status: 200, data: catalog });
  for (const path of ['/api/history', '/api/runs/previous', '/api/runs/../../.env', '/.env', '/api/chat']) {
    assert.equal((await request(path)).status, 404);
  }
  assert.equal((await request('/api/runs', {}, { origin: 'https://other.test' })).status, 403);
  assert.equal((await request('/api/import', { traces: [] })).status, 403);
});

test('live requests stay deterministic and each mode uses the installed SDK', async () => {
  const query = { message: 'Headphones under ₹10,000', live: true };
  const result = await request('/api/index?route=chat', JSON.stringify(query), { origin: 'https://shop.test' }, true);
  assert.deepEqual(result, { status: 200, data: answer(query) });
  for (const [mode, state, next, executions] of [
    ['interrupted', 'input-available', 'AI_MissingToolResultsError', 0],
    ['repaired', 'output-error', 'accepted', 0],
    ['normal', 'output-available', 'accepted', 1],
  ]) {
    const { data } = await request('/api/chat', { message: 'Save Arc Headphones', mode, live: true });
    assert.deepEqual(data.ids, ['arc']);
    assert.deepEqual(data.trace, { version: current.version, state, next, executions });
  }
});

test('bounded JSON, context and fixed suite; errors never echo inputs', async () => {
  for (const body of ['{secret', null, [], { message: ' '.repeat(351) + 'secret' },
    { message: 'secret', context: Array(11).fill('arc') }, { message: 'secret', context: ['x'.repeat(51)] },
    { message: 'secret', mode: 'unknown' }, { message: 'secret', path: '../' }]) {
    assert.deepEqual(await request('/api/chat', body), { status: 400, data: { error: 'Invalid request.' } });
  }
  assert.equal((await request('/api/runs', ' '.repeat(4096) + '{}', {}, true)).status, 400);
  assert.equal((await request('/api/runs', {}, { 'content-length': '5000' })).status, 400);
  assert.equal((await request('/api/runs', {}, { 'content-type': 'text/plain' })).status, 415);
  for (const body of [{ id: '../' }, { review: true }, { cases: defaultCases }]) {
    assert.equal((await request('/api/runs', body)).status, 400);
  }
});

test('parallel shifts return measured evidence, hold the gate and remove private scratch dirs', async () => {
  const scratch = () => readdirSync(tmpdir()).filter(name => name.startsWith('streamcheck-hosted-'));
  const before = scratch();
  const results = await Promise.all([request('/api/runs', {}), request('/api/index?route=runs', '{}')]);
  assert.deepEqual(scratch(), before);
  const [a, b] = results.map(({ status, data }) => {
    assert.equal(status, 200);
    assert.equal(data.gate.passed, false);
    assert.equal(data.gate.status, 'Not run');
    assert.equal(data.summary.total, defaultCases.length);
    assert.ok(data.events.some(e => e.kind === 'workflow.step.finished' && e.nodeId === 'investigator'));
    const row = data.rows.find(r => r.reason === 'length');
    assert.equal(row.old.version, old.version);
    assert.equal(row.new.version, current.version);
    assert.equal(row.new.next, 'AI_MissingToolResultsError');
    assert.equal(row.fixedNew.next, 'accepted');
    assert.equal(row.verified, true);
    return data;
  });
  assert.notEqual(a.id, b.id);
  assert.notEqual(a.events[0].workflowRunId, b.events[0].workflowRunId);
  assert.equal((await request('/api/runs/' + a.id)).status, 404);
  assert.equal(reports.length, 0);
  for (let i = 0; i < 5; i++) rememberReport(a);
  rememberReport(b);
  assert.equal(reports.length, 5);
  assert.equal(reports[0], b);
});
