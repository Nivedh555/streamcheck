function text(value) {
  return String(value).replace(/[\s\p{Cc}]+/gu, ' ').trim()
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replace(/[\\|`*_~[\]!]/g, '\\$&');
}

function scenario({ label, verdict, new: before, fixedNew: after, verified }) {
  const writes = `${before.executions} → ${after.executions}`;
  const next = `${before.next} → ${after.next}`;
  return `| ${text(label)} | ${verdict} | ${writes} | ${next} | ${verified ? 'OK' : 'Check'} |`;
}

function sources(rows) {
  const links = new Map();
  for (const { evidence } of rows) {
    for (const { url, title } of evidence) {
      if (/^https:\/\/[^\s()<>\\|]+$/.test(url)) links.set(url, `[${text(title)}](${url})`);
    }
  }
  return [...links.values()].join(' · ') || 'No matched links';
}

function decision({ passed, status, revision, detail }) {
  const action = passed ? 'Review the adapter and replay against a real provider before rollout.'
    : 'Keep release on hold. Resolve the gate issue and rerun SonarCloud on a clean HEAD.';
  return `**SonarCloud gate: ${passed ? 'PASSED' : 'HELD'}** · ${text(status)} · revision ${revision ?? 'unknown'}\n\n` +
    `${text(detail)} **Next:** ${action}`;
}

export function morning({ id, createdAt, summary, rows, gate, review }) {
  const { total, failures, verified, regressions } = summary;
  return [
    '# StreamCheck · Morning handover',
    `Batch ${text(id)} · ${text(createdAt)} · Omega Tester → Investigator`,
    `**Scenarios: ${total}** · Regressions: ${regressions} · Persistent failures: ${failures - regressions}`,
    failures && `The same adapter passed both SDK checks in **${verified}/${failures} failing scenarios**. These are scenario counts, not independent fixes.`,
    '### Candidate SDK · before → after adapter',
    ['| Scenario | Verdict | Writes | Next turn | Both SDKs after |',
      '| --- | --- | --- | --- | --- |', ...rows.map(scenario)].join('\n'),
    `**Matched sources:** ${sources(rows)}`,
    review && `**Live Tirion review:** ${text(review).replace(/^(.{700}).+$/u, '$1…')}`,
    '**Limit:** Synthetic Vercel AI SDK UI replay measures local writes and next turns, not production provider behavior.',
    decision(gate),
  ].filter(Boolean).join('\n\n') + '\n';
}
