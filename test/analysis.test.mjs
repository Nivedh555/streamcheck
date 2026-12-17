import assert from 'node:assert/strict';
import test from 'node:test';
import { inspect, investigate } from '../src/analysis.mjs';

function scenario(reason, client = false) {
  return { id: `${reason}-${client}`, label: `Finish: ${reason}`, reason, client };
}

async function analyze(cases) {
  const report = await inspect({ id: 'night', cases });
  const result = await investigate(JSON.parse(JSON.stringify(report)));
  assert.equal(result.id, 'night');
  assert.doesNotMatch(JSON.stringify(result), /"notes"|Pick up coffee/);
  for (const [i, row] of result.rows.entries()) {
    assert.equal(row.id, cases[i].id);
    assert.equal(row.label, cases[i].label);
    assert.equal(row.verified, true);
    assert.ok(row.explanation.length);
    assert.ok(row.evidence.length >= 1 && row.evidence.length <= 2);
    for (const citation of row.evidence) {
      assert.deepEqual(Object.keys(citation).sort(), ['detail', 'title', 'url']);
    }
    for (const [raw, fixed] of [[row.old, row.fixedOld], [row.new, row.fixedNew]]) {
      assert.equal(raw.repaired, false);
      assert.equal(fixed.repaired, true);
      assert.equal(fixed.version, raw.version);
    }
  }
  return result;
}

test('interrupted server calls fail on both SDKs and recover without saving', async () => {
  const cases = ['length', 'error', 'content-filter', 'other'].map(reason => scenario(reason));
  const { rows, summary } = await analyze(cases);
  assert.deepEqual(summary, { total: 4, failures: 4, verified: 4, regressions: 0 });
  for (const row of rows) {
    assert.equal(row.verdict, 'persistent');
    for (const raw of [row.old, row.new]) {
      assert.equal(raw.next, 'AI_MissingToolResultsError');
      assert.equal(raw.state, 'input-available');
    }
    for (const fixed of [row.fixedOld, row.fixedNew]) {
      assert.equal(fixed.executions, 0);
      assert.equal(fixed.state, 'output-error');
      assert.equal(fixed.next, 'accepted');
    }
    assert.match(row.evidence[0].url, /issues\/22912$/);
    assert.match(row.evidence[1].url, /missing-tool-results-error$/);
  }
});

test('successful server calls and pending confirmations do not inflate verified fixes', async () => {
  const { rows, summary } = await analyze([
    scenario('stop'), scenario('tool-calls'), scenario('length', true), scenario('stop', true),
  ]);
  assert.deepEqual(summary, { total: 4, failures: 0, verified: 0, regressions: 0 });
  for (const row of rows) {
    assert.equal(row.verdict, row.client ? 'deferred' : 'pass');
    assert.match(row.evidence[0].url, row.client ? /chatbot-tool-usage$/ : /missing-tool-results-error$/);
    for (const run of [row.old, row.new, row.fixedOld, row.fixedNew]) {
      assert.equal(run.executions, row.client ? 0 : 1);
      assert.equal(run.state, row.client ? 'input-available' : 'output-available');
      assert.equal(run.next, row.client ? 'deferred' : 'accepted');
    }
  }
});
