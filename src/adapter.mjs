const interrupted = new Set(['length', 'error', 'content-filter', 'other']);

// Reconcile the app's final UI snapshot and model history together, never retry.
export function repairSkippedNote({ reason, executions, part, messages }) {
  if (!interrupted.has(reason) || executions !== 0 ||
      part?.type !== 'tool-saveNote' || part.state !== 'input-available') return;

  const { toolCallId } = part;
  const matching = messages.flatMap(message => message.content)
    .filter(item => item.toolCallId === toolCallId);
  const call = matching.find(item => item.type === 'tool-call');
  if (call?.toolName !== 'saveNote' || call.providerExecuted ||
      matching.some(item => item.type === 'tool-result')) return;

  const errorText = `Note not saved: generation ended with ${reason} before execution.`;
  messages.push({
    role: 'tool',
    content: [{
      type: 'tool-result', toolCallId, toolName: call.toolName,
      output: { type: 'error-text', value: errorText },
    }],
  });
  Object.assign(part, { state: 'output-error', errorText });
}
