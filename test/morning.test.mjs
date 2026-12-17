import assert from 'node:assert/strict';
import test from 'node:test';
import { inspect, investigate } from '../src/analysis.mjs';
import { defaultCases } from '../src/cases.mjs';
import { morning } from '../src/morning.mjs';

async function batch(cases = defaultCases) {
  const report = await investigate(await inspect({ id: 'dawn', cases }));
  return { ...report, createdAt: '2026-04-01T07:00:00Z', events: [],
    gate: { passed: false, status: 'dirty', revision: 'a'.repeat(40), detail: 'Uncommitted changes.' } };
}

test('default batch reports measured transitions, matched links and the held revision', async () => {
  const report = await batch();
  const md = morning(report);
  assert.match(md, /Scenarios: 6.*Regressions: 0.*Persistent failures: 3/);
  assert.match(md, /3\/3 failing scenarios.*not independent fixes/);
  for (const row of report.rows) {
    assert.ok(md.includes(`| ${row.label} | ${row.verdict} |`));
    for (const { url } of row.evidence) assert.equal(md.split(url).length, 2);
  }
  assert.match(md, /persistent \| 0 → 0 \| AI_MissingToolResultsError → accepted/);
  assert.match(md, /pass \| 1 → 1 \| accepted → accepted/);
  assert.match(md, /deferred \| 0 → 0 \| deferred → deferred/);
  assert.match(md, /HELD.*dirty.*a{40}/);
  assert.match(md, /Next:.*rerun/);
  assert.match(md, /Synthetic Vercel/);
  assert.doesNotMatch(md, /Tirion|hours?|22932/i);
});

test('separates regressions and keeps labels and live review inside their blocks', async () => {
  const report = await batch(defaultCases.slice(0, 1));
  Object.assign(report.rows[0], { label: 'a|b\n[x](y) `*`', verdict: 'regression', verified: false });
  Object.assign(report.summary, { regressions: 1, verified: 0 });
  report.review = 'Check this.\n# <img>';
  report.gate = { passed: true, status: 'passed', revision: 'b'.repeat(40), detail: 'Passed.' };
  const md = morning(report);
  assert.match(md, /Regressions: 1.*Persistent failures: 0/);
  assert.match(md, /0\/1 failing scenarios/);
  assert.ok(md.includes('a\\|b \\[x\\](y) \\`\\*\\` | regression'));
  assert.match(md, /Live Tirion review:.*Check this. # &lt;img&gt;/);
  assert.match(md, /PASSED/);
  assert.doesNotMatch(md, /HELD|chatbot-tool-usage/);
});
