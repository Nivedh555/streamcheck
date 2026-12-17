import assert from 'node:assert/strict';
import test from 'node:test';
import { repairSkippedNote } from '../src/adapter.mjs';
import { replay } from '../src/replay.mjs';

for (const [version, actual] of Object.entries({ old: '7.0.137', new: '7.1.10' })) {
  for (const reason of ['length', 'error', 'content-filter', 'other']) {
    test(`${actual} ${reason}: only repaired history accepts the next turn`, async () => {
      const raw = await replay({ version, reason });
      assert.equal(raw.version, actual);
      assert.equal(raw.executions, 0);
      assert.deepEqual(raw.notes, []);
      assert.equal(raw.state, 'input-available');
      assert.ok(raw.events.includes('tool-input-available'));
      assert.ok(!raw.events.includes('tool-output-available'));
      assert.deepEqual(raw.roles, ['assistant']);
      assert.equal(raw.next, 'AI_MissingToolResultsError');
      assert.match(raw.error, /note-1/);

      const fixed = await replay({ version, reason, repaired: true });
      assert.equal(fixed.executions, 0);
      assert.deepEqual(fixed.notes, []);
      assert.equal(fixed.state, 'output-error');
      assert.deepEqual(fixed.roles, ['assistant', 'tool']);
      assert.equal(fixed.next, 'accepted');
      assert.equal(fixed.error, null);
    });
  }

  for (const reason of ['stop', 'tool-calls']) {
    test(`${actual} ${reason}: saves exactly once with or without repair`, async () => {
      const note = 'Bring "coffee" ☕';
      const raw = await replay({ version, reason, note });
      assert.equal(raw.executions, 1);
      assert.deepEqual(raw.notes, [note]);
      assert.equal(raw.state, 'output-available');
      assert.ok(raw.events.includes('tool-output-available'));
      assert.deepEqual(raw.roles, ['assistant', 'tool']);
      assert.equal(raw.next, 'accepted');
      assert.equal(raw.error, null);
      assert.deepEqual(await replay({ version, reason, note, repaired: true }), { ...raw, repaired: true });
    });
  }

  test(`${actual}: client confirmation stays pending`, async () => {
    for (const reason of ['length', 'stop']) {
      const raw = await replay({ version, reason, client: true });
      assert.equal(raw.state, 'input-available');
      assert.equal(raw.executions, 0);
      assert.deepEqual(raw.notes, []);
      assert.deepEqual(raw.roles, ['assistant']);
      assert.equal(raw.next, 'deferred');
      assert.equal(raw.error, null);
      assert.deepEqual(await replay({ version, reason, client: true, repaired: true }),
        { ...raw, repaired: true });
    }
  });
}

function pendingNote() {
  return {
    reason: 'length', executions: 0,
    part: { type: 'tool-saveNote', toolCallId: 'abc', state: 'input-available' },
    messages: [{ role: 'assistant', content: [
      { type: 'tool-call', toolCallId: 'abc', toolName: 'saveNote', input: { text: 'coffee' } },
    ] }],
  };
}

test('repair pairs one explicit failure and is idempotent even with a stale UI', () => {
  const pending = pendingNote();
  repairSkippedNote(pending);
  assert.equal(pending.part.state, 'output-error');
  assert.match(pending.part.errorText, /length/);
  assert.deepEqual(pending.messages[1], {
    role: 'tool', content: [{
      type: 'tool-result', toolCallId: 'abc', toolName: 'saveNote',
      output: { type: 'error-text', value: pending.part.errorText },
    }],
  });
  const once = structuredClone(pending);
  repairSkippedNote(pending);
  repairSkippedNote({ ...pending, part: pendingNote().part });
  assert.deepEqual(pending, once);
});

test('repair requires an interrupted, unexecuted, matching server call', () => {
  for (const change of [
    item => { item.executions = 1; },
    item => { item.reason = 'stop'; },
    item => { item.part.toolCallId = 'different'; },
    item => { item.messages[0].content[0].toolName = 'unknown'; },
    item => { item.messages[0].content[0].providerExecuted = true; },
  ]) {
    const pending = pendingNote();
    change(pending);
    const before = structuredClone(pending);
    repairSkippedNote(pending);
    assert.deepEqual(pending, before);
  }
});
