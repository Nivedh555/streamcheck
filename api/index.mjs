import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { answer, catalog } from '../src/market.mjs';
import { chatSchema, save } from '../src/catalog-chat.mjs';
import { defaultCases } from '../src/cases.mjs';
import { runShift } from '../src/workflow.mjs';
import { inspect, investigate } from '../src/analysis.mjs';

// Give the function tracer literal edges for replay's computed imports, including transitive dependencies.
import 'ai-old';
import 'ai-old/test';
import 'ai-old/package.json' with { type: 'json' };
import 'ai-new';
import 'ai-new/test';
import 'ai-new/package.json' with { type: 'json' };

async function runChecks() {
  const job = { id: randomUUID(), cases: defaultCases.slice(0, 6) };
  const dir = await mkdtemp(join(tmpdir(), 'streamcheck-hosted-'));
  try {
    const report = await runShift({ dir, job, inspect, investigate });
    const log = await readFile(join(dir, 'events.jsonl'), 'utf8');
    const events = log.trim().split('\n').map(line => JSON.parse(line));
    const gate = { passed: false, status: 'Not run', detail: 'Sonar checks are disabled in the hosted demo.' };
    return { ...report, events, gate, createdAt: new Date().toISOString() };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const maxBytes = 4096;
async function readBody(req) {
  if (Number(req.headers['content-length']) > maxBytes) return null;
  // Accept both a Node request stream and a body already parsed by the runtime.
  let text = '';
  if (req.readable && !req.readableEnded) {
    const chunks = [];
    let length = 0;
    for await (const chunk of req) {
      length += Buffer.byteLength(chunk);
      if (length > maxBytes) return null;
      chunks.push(Buffer.from(chunk));
    }
    text = Buffer.concat(chunks).toString('utf8');
  } else {
    const body = req.body;
    text = Buffer.isBuffer(body) || typeof body === 'string' ? body.toString() : JSON.stringify(body);
  }
  if (!text || Buffer.byteLength(text) > maxBytes) return null;
  return JSON.parse(text);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const send = (code, data) => {
    res.statusCode = code;
    res.end(JSON.stringify(data));
  };
  const invalid = () => send(400, { error: 'Invalid request.' });
  try {
    const { origin, host } = req.headers;
    if (origin && origin !== `https://${host}`) return send(403, { error: 'Same origin only.' });
    const [path, query] = req.url.split('?');
    const route = path === '/api/index' || path === '/api'
      ? new URLSearchParams(query).get('route') : path.match(/^\/api\/(\w+)$/)?.[1];
    if (route === 'products' && req.method === 'GET') return send(200, catalog);
    if (route === 'import') return send(403, { error: 'Import is local only.' });
    if (req.method !== 'POST' || !['chat', 'runs'].includes(route)) return send(404, { error: 'Not found.' });
    if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return send(415, { error: 'Expected JSON.' });
    }
    const body = await readBody(req).catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return invalid();
    if (route === 'runs') {
      if (Object.keys(body).length) return invalid();
      return send(200, await runChecks());
    }
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success || body.message.length > 350) return invalid();
    const { message, context, mode } = parsed.data;
    const result = answer({ message, context });
    return send(200, result.action === 'save' ? await save(result, mode) : result);
  } catch {
    return send(500, { error: 'Unable to complete the request.' });
  }
}
