import sources from '../data/evidence.json' with { type: 'json' };
import { replay } from './replay.mjs';

const interrupted = new Set(['length', 'error', 'content-filter', 'other']);

async function snapshot(version, { reason, client }, repaired) {
  const { notes, ...result } = await replay({ version, reason, client, repaired });
  return result;
}

function valid({ reason, client, executions, state, next, error, roles }) {
  if (error !== null) return false;
  if (client) {
    return executions === 0 && state === 'input-available' && next === 'deferred' && !roles.includes('tool');
  }
  if (next !== 'accepted' || !roles.includes('tool')) return false;
  return interrupted.has(reason)
    ? executions === 0 && state === 'output-error'
    : executions === 1 && state === 'output-available';
}

function classify(old, current) {
  if (!valid(current)) return valid(old) ? 'regression' : 'persistent';
  if (!valid(old)) return 'resolved';
  return current.client ? 'deferred' : 'pass';
}

export async function inspect(job) {
  const rows = [];
  for (const { id, label, reason, client = false } of job.cases) {
    const old = await snapshot('old', { reason, client }, false);
    const current = await snapshot('new', { reason, client }, false);
    rows.push({ id, label, reason, client, old, new: current, verdict: classify(old, current) });
  }
  return { id: job.id, rows };
}

function evidenceFor(row, fixedNew) {
  const query = new Set(row.client ? ['client', 'confirmation', row.new.next]
    : [row.reason, 'next-turn', row.old.next, row.new.next, fixedNew.state]);
  if (!row.client && interrupted.has(row.reason)) {
    query.add('interruption');
    if (row.new.executions === 0) query.add('skipped');
  }
  return sources.map(({ terms, ...citation }) => ({
    citation, score: terms.filter(term => query.has(term)).length,
  })).filter(hit => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2).map(hit => hit.citation);
}

function explain(row, verified) {
  if (!verified) return 'At least one repaired replay failed the execution, UI or next-turn checks.';
  if (row.client) return 'Both SDKs leave confirmation pending for the user without saving or starting another turn.';
  if (!interrupted.has(row.reason)) return 'Both SDKs save exactly once and accept the next turn with the result.';
  return `Before repair, ${row.reason} produced ${row.old.next} (old) and ${row.new.next} (new). ` +
    'With the adapter, both SDKs report output-error without saving and accept the next turn.';
}

async function investigateRow(row) {
  const fixedOld = await snapshot('old', row, true);
  const fixedNew = await snapshot('new', row, true);
  const verified = valid(fixedOld) && valid(fixedNew);
  return {
    ...row, fixedOld, fixedNew, verified,
    explanation: explain(row, verified), evidence: evidenceFor(row, fixedNew),
  };
}

export async function investigate(report) {
  const rows = [];
  for (const row of report.rows) rows.push(await investigateRow(row));
  const failures = rows.filter(row => ['persistent', 'regression'].includes(row.verdict));
  const summary = {
    total: rows.length, failures: failures.length,
    verified: failures.filter(row => row.verified).length,
    regressions: failures.filter(row => row.verdict === 'regression').length,
  };
  return { id: report.id, rows, summary };
}
