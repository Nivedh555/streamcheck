import { randomUUID } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { omegaDurableTaskScheduleDueState } from '@future-agi/omega-core';

const minute = 60_000;
const cadence = 15 * minute;
const duration = 6 * 60 * minute;
const requiredBatches = 1 + duration / cadence;
const systemClock = { now: () => ({ utc: Date.now(), up: performance.now() }), sleep };
const iso = milliseconds => new Date(milliseconds).toISOString();

function readOptional(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function writeCursor(path, state) {
  writeFileSync(path + '.tmp', JSON.stringify(state), { flush: true });
  renameSync(path + '.tmp', path);
}

// SQLite releases the writer lock even if the process is killed. No PID checks or lock stealing.
function acquire(dir) {
  mkdirSync(dir, { recursive: true });
  const lock = new DatabaseSync(join(dir, 'night.lock.sqlite'));
  try {
    lock.exec('BEGIN IMMEDIATE');
    return lock;
  } catch (error) {
    lock.close();
    if (error.errcode === 5) throw new Error('A night shift is already running', { cause: error });
    throw error;
  }
}

function openShift(root, clock) {
  const path = join(root, '.state', 'night.json');
  const previous = readOptional(path);
  const mode = clock === systemClock ? 'live' : 'test';
  const state = previous?.complete === true || previous === undefined
    ? { shift: 'night-' + randomUUID(), sequence: 1, mode }
    : previous;
  if (!/^night-[a-f0-9-]{36}$/.test(state?.shift) || state.mode !== mode ||
      !Number.isSafeInteger(state.sequence) || state.sequence < 1) {
    throw new Error('Invalid night shift cursor');
  }
  const dir = join(root, 'runs', state.shift);
  mkdirSync(dir, { recursive: true });
  const save = () => writeCursor(path, state);
  const log = (kind, details = {}) => {
    const record = { timestamp: iso(clock.now().utc), mode, kind, ...details };
    appendFileSync(join(dir, 'shift.jsonl'), JSON.stringify(record) + '\n', { flush: true });
    if (mode === 'live' && kind !== 'shift.heartbeat') {
      console.log(record.timestamp, state.shift, kind, details.batch ?? details.reason ?? '');
    }
  };
  if (previous === state) log('shift.break', { reason: 'process-restart', lastRunAt: state.lastRunAt });
  save();
  return { state, log, save };
}

async function batch(ctx, scheduledAt) {
  const { state, log, save, execute, root } = ctx;
  const id = 'batch-' + state.shift.slice(6) + '-' + state.sequence;
  const resuming = state.pending === true;
  state.pending = true;
  state.pendingAt = scheduledAt;
  save();
  log(resuming ? 'batch.resumed' : 'batch.started', { batch: id, scheduledAt });
  try {
    const cases = readOptional(join(root, 'data', 'night-cases.json'));
    if (cases !== undefined && (!Array.isArray(cases) || cases.length === 0)) {
      throw new Error('Expected a non-empty case list');
    }
    const report = await execute(cases === undefined ? { id } : { id, cases });
    state.pending = false;
    delete state.pendingAt;
    state.sequence++;
    state.lastRunAt = scheduledAt;
    save();
    const total = report?.summary?.total;
    log('batch.finished', { batch: id, cases: Number.isSafeInteger(total) ? total : undefined });
  } catch (error) {
    log('batch.failed', { batch: id });
    throw error;
  }
}

// UTC handles daylight saving transitions. A monotonic clock prevents a wall-clock jump
// from manufacturing elapsed time. Missing a full heartbeat also breaks the streak.
function gap(previous, current) {
  const wall = current.utc - previous.utc;
  const elapsed = current.up - previous.up;
  if (wall < 0 || elapsed < 0 || Math.abs(wall - elapsed) > 5000) return 'clock-change';
  if (wall > 2 * minute) return 'missed-heartbeat';
}

function nextSlot(ctx, start, current, lastRunAt) {
  const slot = omegaDurableTaskScheduleDueState({
    scheduleId: ctx.state.shift, taskId: 'streamcheck', cadence: 'interval',
    intervalMs: cadence, lastRunAt,
  }, iso(current.utc));
  let wait = slot.due ? 0 : Date.parse(slot.nextRunAt) - current.utc;
  if (Date.parse(slot.nextRunAt) >= start.utc + duration) {
    wait = Math.max(wait, Math.ceil(duration - (current.up - start.up)));
  }
  return { scheduledAt: slot.nextRunAt, wait: Math.min(wait, minute) };
}

async function continuousSegment(ctx) {
  const { clock, log } = ctx;
  const start = clock.now();
  log('shift.started', { intervalMs: cadence, requiredMs: duration });
  let current = start;
  let lastRunAt;
  let completed = 0;
  for (;;) {
    const { scheduledAt, wait } = nextSlot(ctx, start, current, lastRunAt);
    if (wait > 0) {
      await clock.sleep(wait);
    } else {
      await batch(ctx, scheduledAt);
      lastRunAt = scheduledAt;
      completed++;
    }
    const next = clock.now();
    const reason = gap(current, next);
    if (reason) {
      log('shift.break', { reason, previous: iso(current.utc) });
      return false;
    }
    if (wait > 0) log('shift.heartbeat', { completed });
    if (!wait && completed >= requiredBatches && current.utc - start.utc >= duration && current.up - start.up >= duration) {
      log('shift.finished', { completed, elapsedMs: next.utc - start.utc });
      return true;
    }
    current = next;
  }
}

export async function runNight({ root, execute, clock = systemClock }) {
  const lock = acquire(join(root, '.state'));
  try {
    const ctx = { ...openShift(root, clock), root, execute, clock };
    // A resumed job may already have a report. Keep its id, and exclude it from new evidence.
    if (ctx.state.pending) await batch(ctx, ctx.state.pendingAt);
    // Delayed wakeups start a fresh segment. Never backfill a missed slot.
    do {
      ctx.state.complete = await continuousSegment(ctx);
    } while (!ctx.state.complete);
    ctx.save();
    return ctx.state.shift;
  } finally {
    lock.close();
  }
}

if (import.meta.main) {
  try {
    const { execute } = await import('./run.mjs');
    await runNight({ root: resolve(import.meta.dirname, '..'), execute });
  } catch (error) {
    console.error(error.cause?.errcode === 5 ? 'A night shift is already running.'
      : 'Night shift stopped. Check setup and local cases, then rerun to resume.');
    process.exitCode = 1;
  }
}
