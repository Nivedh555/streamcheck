import { z } from 'zod';
import { reasons, suite } from './cases.mjs';

const name = z.string().regex(/\S/);
const metadata = { providerMetadata: z.unknown().optional() };
const tool = {
  toolCallId: name, providerExecuted: z.literal(false).optional(),
  dynamic: z.boolean().optional(), ...metadata
};
const event = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('start'), messageId: name.optional(), messageMetadata: z.unknown().optional() }),
  z.strictObject({ type: z.enum(['start-step', 'finish-step']) }),
  z.strictObject({ type: z.enum(['text-start', 'text-end']), id: name, ...metadata }),
  z.strictObject({ type: z.literal('text-delta'), id: name, delta: z.string(), ...metadata }),
  z.strictObject({ type: z.literal('tool-input-available'), ...tool, toolName: name,
    input: z.record(z.string(), z.unknown()), title: z.string().optional() }),
  z.strictObject({ type: z.literal('tool-output-available'), ...tool, output: z.unknown().optional(),
    preliminary: z.literal(false).optional() }),
  z.strictObject({ type: z.literal('tool-output-error'), ...tool, errorText: z.string().optional() }),
  z.strictObject({ type: z.literal('finish'), finishReason: z.enum(reasons), messageMetadata: z.unknown().optional() })
]);
const trace = z.strictObject({
  id: z.string(), label: z.string(), owner: z.enum(['server', 'client']), events: z.array(event).min(2)
});
const upload = z.strictObject({ traces: z.array(trace).min(1).max(24) });

function normalize({ id, label, owner, events }) {
  const finish = events.at(-1);
  if (finish.type !== 'finish') throw new Error('Expected terminal finish');
  let callId;
  let state;
  for (const [index, chunk] of events.entries()) {
    switch (chunk.type) {
      case 'start':
        if (index !== 0) throw new Error('Unexpected start');
        break;
      case 'finish':
        if (index !== events.length - 1) throw new Error('Unexpected finish');
        break;
      case 'tool-input-available':
        if (state) throw new Error('Expected only one tool call');
        callId = chunk.toolCallId;
        state = 'input-available';
        break;
      case 'tool-output-available':
      case 'tool-output-error':
        if (state !== 'input-available' || chunk.toolCallId !== callId) {
          throw new Error('Unexpected tool output');
        }
        state = chunk.type === 'tool-output-error' ? 'output-error' : 'output-available';
        break;
    }
  }
  if (!state) throw new Error('Missing tool input');
  const client = owner === 'client';
  const finding = state !== 'input-available' ? 'settled' : client ? 'awaiting-client' : 'unresolved';
  return { scenario: { id, label, reason: finish.finishReason, client }, observation: { state, finding } };
}

export function parseUpload(payload) {
  if (Array.isArray(payload)) return { cases: suite.parse(payload), observations: {} };
  const rows = upload.parse(payload).traces.map(normalize);
  const cases = suite.parse(rows.map(row => row.scenario));
  const observations = Object.fromEntries(rows.map(row => [row.scenario.id, row.observation]));
  return { cases, observations };
}
