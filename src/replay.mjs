import { repairSkippedNote } from './adapter.mjs';

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};

async function loadSdk(version) {
  if (version !== 'old' && version !== 'new') throw new RangeError('Expected old or new');
  const alias = `ai-${version}`;
  const [sdk, mocks, metadata] = await Promise.all([
    import(alias), import(`${alias}/test`),
    import(`${alias}/package.json`, { with: { type: 'json' } }),
  ]);
  return { sdk, mocks, version: metadata.default.version };
}

function noteModel({ MockLanguageModelV4, simulateReadableStream }, toolName, note, reason) {
  return new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({
        initialDelayInMs: null, chunkDelayInMs: null,
        chunks: [
          { type: 'stream-start', warnings: [] },
          { type: 'tool-call', toolCallId: 'note-1', toolName, input: JSON.stringify({ text: note }) },
          { type: 'finish', finishReason: { unified: reason, raw: reason }, usage },
        ],
      }),
    }),
    doGenerate: async () => ({
      content: [{ type: 'text', text: 'accepted' }],
      finishReason: { unified: 'stop', raw: 'stop' }, usage, warnings: [],
    }),
  });
}

async function nextTurn(sdk, model, messages) {
  try {
    const result = await sdk.generateText({
      model, messages: [...messages, { role: 'user', content: 'Continue.' }], maxRetries: 0,
    });
    return { next: result.text, error: null };
  } catch (error) {
    return { next: error.name, error: error.message };
  }
}

export async function replay({
  version = 'new', reason = 'length', repaired = false, note = 'Pick up coffee', client = false,
} = {}) {
  const { sdk, mocks, version: actual } = await loadSdk(version);
  const notes = [];
  const events = [];
  const toolName = client ? 'confirmNote' : 'saveNote';
  const model = noteModel(mocks, toolName, note, reason);
  const inputSchema = sdk.jsonSchema({
    type: 'object', properties: { text: { type: 'string' } }, required: ['text'],
  });
  const execute = async ({ text }) => {
    notes.push(text);
    return 'saved';
  };
  const result = sdk.streamText({
    model, prompt: 'Save my note.', maxRetries: 0,
    tools: { [toolName]: sdk.tool(client ? { inputSchema } : { inputSchema, execute }) },
  });
  const stream = result.toUIMessageStream().pipeThrough(new TransformStream({
    transform(chunk, controller) {
      events.push(chunk.type);
      controller.enqueue(chunk);
    },
  }));
  let ui;
  for await (const message of sdk.readUIMessageStream({ stream })) ui = message;
  const part = ui.parts.find(item => item.type === `tool-${toolName}`);
  const { messages } = await result.response;
  const executions = notes.length;
  if (repaired) repairSkippedNote({ reason, executions, part, messages });
  const turn = client ? { next: 'deferred', error: null } : await nextTurn(sdk, model, messages);
  return {
    version: actual, reason, client, repaired, executions, notes, state: part.state,
    ...turn, events, roles: messages.map(message => message.role),
  };
}
