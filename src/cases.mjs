import { z } from 'zod';

export const reasons = ['length', 'error', 'content-filter', 'other', 'stop', 'tool-calls'];
const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
const scenario = z.object({
  id: slug, label: z.string().trim().min(1).max(64).regex(/^[^<>\p{Cc}]+$/u),
  reason: z.enum(reasons), client: z.boolean().default(false)
}).strict();
export const suite = z.array(scenario).min(1).max(24)
  .refine(items => new Set(items.map(item => item.id)).size === items.length, 'IDs must be unique');
export const defaultCases = [
  ['cut-short', 'Save cut short', 'length'],
  ['normal', 'Successful save', 'stop'],
  ['client', 'Awaiting confirmation', 'stop', true],
  ['failed', 'Provider error', 'error'],
  ['filtered', 'Content filter', 'content-filter'],
  ['handoff', 'Tool handoff', 'tool-calls']
].map(([id,label,reason,client=false]) => ({id,label,reason,client}));
export const jobSchema = z.object({ id:slug, cases:suite.default(defaultCases), review:z.boolean().default(false) }).strict();
export const requestSchema = z.object({ cases:suite.optional() }).strict();
