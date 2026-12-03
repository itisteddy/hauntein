#!/usr/bin/env node
// Single hook entry point for the hauntein-dev agent.
// Usage: node scripts/hook-log.mjs <check> [<check>...]   (one JSON event on stdin)
// Appends one line per check to docs/hook-log.jsonl. Exits 2 only for a failed secret-scan.
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLogLine, exitCodeFor, plannedChecks, serializeLine } from './hook-core.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LOG = join(ROOT, 'docs', 'hook-log.jsonl');

const COMMANDS = {
  'secret-scan': { args: ['scripts/secret-scan.mjs'], bin: process.execPath, timeoutMs: 50_000 },
  'claims-lint': { args: ['run', '-s', 'claims-lint'], bin: 'npm', timeoutMs: 60_000 },
  typecheck: { args: ['run', '-s', 'typecheck'], bin: 'npm', timeoutMs: 200_000 },
};

function runCheck(name) {
  const c = COMMANDS[name];
  if (!c) return name === 'session-start' || name === 'session-end';
  const r = spawnSync(c.bin, c.args, {
    cwd: ROOT,
    shell: false,
    stdio: 'ignore',
    timeout: c.timeoutMs,
  });
  return r.status === 0 && !r.error;
}

function readEvent() {
  try {
    const text = readFileSync(0, 'utf8');
    const v = JSON.parse(text);
    return v !== null && typeof v === 'object' ? { event: v, valid: true } : { event: {}, valid: false };
  } catch {
    return { event: {}, valid: false };
  }
}

const checks = process.argv.slice(2);
let code = 0;
try {
  const { event, valid } = readEvent();
  mkdirSync(dirname(LOG), { recursive: true });
  for (const check of plannedChecks(event, checks)) {
    const t0 = Date.now();
    let ok = false;
    try {
      ok = valid && runCheck(check);
    } catch {
      ok = false;
    }
    const line = buildLogLine({ event, check, ok, ms: Date.now() - t0, now: Date.now() });
    try {
      appendFileSync(LOG, serializeLine(line));
    } catch {
      // logging must never break the agent
    }
    const c = exitCodeFor(check, ok);
    if (c === 2) {
      code = 2;
      process.stderr.write('secret-scan failed: possible secret in the repository. Remove it first.\n');
    }
  }
} catch {
  // fail closed for secret-scan only
  if (checks.includes('secret-scan')) code = 2;
}
process.exit(code);
