import { appendFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { agent } from '@future-agi/omega-sdk';
import { InMemoryMemoryStore } from '@future-agi/omega-memory';
import { functionModel } from '@future-agi/omega-core/testing';
import {
  AgentWorkflowRunner, OmegaRuntime, ProviderRegistry, agentStep, defineWorkflow,
  inputStep, outputStep,
} from '@future-agi/omega-core';

function load(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function object(text) {
  const value = JSON.parse(text);
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('Expected a JSON object');
  }
  return value;
}

export async function runShift({ dir, job, inspect, investigate, onSaved }) {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, 'checkpoint.json');
  const saved = load(path);
  const input = { job: JSON.stringify(job) };
  const identity = object(input.job);
  const memory = new InMemoryMemoryStore();
  if (saved !== undefined) {
    if (!isDeepStrictEqual(saved.job, identity)) throw new Error('Checkpoint job mismatch');
    if (saved.checkpoint.phase === 'finished') return object(saved.checkpoint.state.nodes.final);
    await memory.restoreSnapshot(saved.snapshot);
  }

  const providers = new ProviderRegistry();
  function localAgent(name, instructions, callback) {
    const model = functionModel({ id: `${name.toLowerCase()}-model`, async respond(req) {
      const prompt = req.messages.findLast(message => message.role === 'user').content;
      const content = JSON.stringify(await callback(object(prompt)));
      object(content);
      await memory.put({ scope: 'global', content, tags: ['streamcheck', name], importance: 1 });
      return content;
    } });
    providers.register(model);
    return agent({ name, instructions, model: model.id, tools: [] }).spec;
  }

  const tester = localAgent('Tester', 'Inspect the job and return a JSON report.', inspect);
  const investigator = localAgent('Investigator', 'Investigate the report and return JSON.', investigate);
  const workflow = defineWorkflow({ id: 'streamcheck', name: 'StreamCheck', steps: [
    inputStep(),
    agentStep('tester', tester, { input: '{{input.job}}' }),
    agentStep('investigator', investigator, { input: '{{nodes.tester.content}}' }),
    outputStep('final', { inputFrom: 'nodes.investigator.content' }),
  ] }).workflow;

  const runner = new AgentWorkflowRunner({
    runtime: new OmegaRuntime({ providers, memory }), agents: [tester, investigator],
    async onEvent({ kind, nodeId, workflowRunId, timestamp, checkpoint }) {
      if (saved && kind === 'workflow.started') kind = 'workflow.resumed';
      const event = { kind, nodeId, workflowRunId, timestamp: timestamp ?? new Date().toISOString() };
      appendFileSync(join(dir, 'events.jsonl'), JSON.stringify(event) + '\n');
      if (kind !== 'workflow.checkpointed') return;
      const state = { job: identity, checkpoint, snapshot: await memory.exportSnapshot() };
      writeFileSync(path + '.tmp', JSON.stringify(state), { flush: true });
      renameSync(path + '.tmp', path);
      await onSaved?.([...checkpoint.nextNodeIds]);
    },
  });
  const result = saved
    ? await runner.resume(workflow, { input: saved.checkpoint.state.input }, { checkpoint: saved.checkpoint })
    : await runner.run(workflow, { input });
  if (result.status !== 'succeeded') throw new Error(result.output?.error ?? `Shift ${result.status}`);
  return object(result.output);
}
