import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { defaultCases, suite } from '../src/cases.mjs';
import { parseUpload } from '../src/import.mjs';

const input = { type: 'tool-input-available', toolCallId: 'secret-id', toolName: 'custom', input: { key: 'secret' } };
const output = { type: 'tool-output-error', toolCallId: input.toolCallId, errorText: 'secret' };
const finish = { type: 'finish', finishReason: 'stop' };
const trace = { id: 'demo', label: ' Demo ', owner: 'client', events: [input, finish] };

test('suite imports use suite defaults and have no observations', () => {
  const cases = [{ id: 'demo', label: trace.label, reason: 'stop' }];
  assert.deepEqual(parseUpload(cases), { cases: suite.parse(cases), observations: {} });
  assert.throws(() => parseUpload([{ ...cases[0], events: [] }]));
});

test('download contains an interrupted and a completed server call', () => {
  const sample = JSON.parse(readFileSync(new URL('../public/sample.json', import.meta.url), 'utf8'));
  assert.deepEqual(parseUpload(sample), {
    cases: defaultCases.slice(0, 2), observations: {
      'cut-short': { state: 'input-available', finding: 'unresolved' },
      normal: { state: 'output-available', finding: 'settled' }
    }
  });
});

test('only case fields and observed states survive import', () => {
  const events = [{ type: 'start-step' }, { type: 'text-start', id: 't' },
    { type: 'text-delta', id: 't', delta: 'secret' }, { type: 'text-end', id: 't' },
    input, output, { type: 'finish-step' }, finish];
  assert.deepEqual(parseUpload({ traces: [trace, { ...trace, id: 'failed', owner: 'server', events }] }), {
    cases: [
      { id: 'demo', label: 'Demo', client: true, reason: 'stop' },
      { id: 'failed', label: 'Demo', client: false, reason: 'stop' }
    ], observations: {
      demo: { state: 'input-available', finding: 'awaiting-client' },
      failed: { state: 'output-error', finding: 'settled' }
    }
  });
});

test('rejects invalid envelopes, ambiguous ownership and invalid suites', () => {
  for (const payload of [null, [], {}, { cases: defaultCases }, { traces: [] }, { traces: [trace, trace] },
    { traces: Array.from({ length: 25 }, (_, i) => ({ ...trace, id: String(i) })) }]) {
    assert.throws(() => parseUpload(payload));
  }
  for (const fields of [{ owner: undefined }, { owner: 'both' }, { client: false }, { label: '<x>' }, { id: '!' }]) {
    assert.throws(() => parseUpload({ traces: [{ ...trace, ...fields }] }));
  }
});

test('rejects malformed, mixed, repeated and out-of-order chunks', () => {
  for (const events of [[], [input], [output, finish], [output, input, finish], [input, input, finish],
    [input, { ...output, toolCallId: 'b' }, finish], [input, output, output, finish],
    [input, finish, output], [input, finish, finish], [input, { type: 'start' }, finish],
    [input, { type: 'finish' }], [input, { ...finish, finishReason: 'unknown' }],
    [input, { type: 'unknown' }, finish], [{ ...input, providerExecuted: true }, finish],
    [{ ...input, input: null }, finish], [{ ...input, input: [] }, finish], [{ ...input, toolName: '' }, finish]]) {
    assert.throws(() => parseUpload({ traces: [{ ...trace, events }] }));
  }
});
