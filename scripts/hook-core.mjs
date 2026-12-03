// Pure functions for the hauntein-dev agent hooks. No I/O, no clock (now is injected).
// Only an allow-listed set of fields can reach the log; no field can hold a body.

export const LOG_KEYS = ['ts', 'event', 'check', 'ok', 'ms', 'session', 'tool', 'path'];
const PATH_KEYS = ['path', 'file_path', 'filePath'];
const MAX_LEN = 300;

const clip = (v) => (typeof v === 'string' ? v.slice(0, MAX_LEN) : undefined);
const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** First string among the path keys of tool_input. Reads no other key. */
export function extractPath(toolInput, cwd) {
  if (!isObj(toolInput)) return undefined;
  for (const k of PATH_KEYS) {
    const v = toolInput[k];
    if (typeof v === 'string' && v.length > 0) {
      if (typeof cwd === 'string' && cwd.length > 0) {
        const base = cwd.endsWith('/') ? cwd : `${cwd}/`;
        if (v.startsWith(base)) return v.slice(base.length);
      }
      return v;
    }
  }
  return undefined;
}

/** True for .ts and .tsx, case-sensitive. */
export function shouldTypecheck(path) {
  return typeof path === 'string' && (path.endsWith('.ts') || path.endsWith('.tsx'));
}

/** argv names ending in "?" are conditional; only "typecheck?" has a rule. */
export function plannedChecks(event, argvChecks) {
  const path = isObj(event) ? extractPath(event.tool_input, event.cwd) : undefined;
  const out = [];
  for (const raw of argvChecks) {
    const conditional = raw.endsWith('?');
    const name = conditional ? raw.slice(0, -1) : raw;
    if (name === 'typecheck' && conditional && !shouldTypecheck(path)) continue;
    out.push(name);
  }
  return out;
}

/** Builds a log line from allow-listed fields only. */
export function buildLogLine({ event, check, ok, ms, now }) {
  const e = isObj(event) ? event : {};
  const n = Number(ms);
  const line = {
    ts: new Date(now).toISOString(),
    event: clip(e.hook_event_name) ?? 'unknown',
    check: clip(check) ?? 'unknown',
    ok: ok === true,
    ms: Number.isFinite(n) && n > 0 ? Math.round(n) : 0,
    session: clip(e.session_id) ?? 'unknown',
  };
  const tool = clip(e.tool_name);
  if (tool) line.tool = tool;
  const path = clip(extractPath(e.tool_input, e.cwd));
  if (path) line.path = path;
  return line;
}

export function serializeLine(line) {
  const out = {};
  for (const k of LOG_KEYS) if (k in line) out[k] = line[k];
  return `${JSON.stringify(out)}\n`;
}

/** Exit 2 (block) only for a failed secret-scan. */
export function exitCodeFor(check, ok) {
  return check === 'secret-scan' && !ok ? 2 : 0;
}

export function parseLog(text) {
  const lines = [];
  let skipped = 0;
  const parts = String(text).split('\n');
  if (parts[parts.length - 1] === '') parts.pop(); // the newline that ends the last line
  for (const raw of parts) {
    if (raw.trim() === '') {
      skipped++;
      continue;
    }
    try {
      const v = JSON.parse(raw);
      if (
        isObj(v) &&
        typeof v.event === 'string' &&
        typeof v.check === 'string' &&
        typeof v.ok === 'boolean'
      ) {
        lines.push(v);
        continue;
      }
    } catch {
      // counted as skipped below
    }
    skipped++;
  }
  return { lines, skipped };
}

export function summarize(lines, skipped = 0) {
  const byEvent = {};
  const byCheck = {};
  const sessions = new Set();
  let pass = 0;
  let fail = 0;
  for (const l of lines) {
    byEvent[l.event] = (byEvent[l.event] ?? 0) + 1;
    const c = (byCheck[l.check] ??= { pass: 0, fail: 0 });
    if (l.ok) {
      c.pass++;
      pass++;
    } else {
      c.fail++;
      fail++;
    }
    if (typeof l.session === 'string') sessions.add(l.session);
  }
  return { total: lines.length, pass, fail, sessions: sessions.size, skipped, byEvent, byCheck };
}

export function formatSummary(s) {
  const out = [
    `lines: ${s.total}`,
    `pass: ${s.pass}`,
    `fail: ${s.fail}`,
    `sessions: ${s.sessions}`,
    `skipped: ${s.skipped}`,
    'by event:',
  ];
  const ev = Object.keys(s.byEvent).sort();
  if (ev.length === 0) out.push('  (none)');
  for (const k of ev) out.push(`  ${k}: ${s.byEvent[k]}`);
  out.push('by check:');
  const ck = Object.keys(s.byCheck).sort();
  if (ck.length === 0) out.push('  (none)');
  for (const k of ck) out.push(`  ${k}: pass ${s.byCheck[k].pass}, fail ${s.byCheck[k].fail}`);
  return out.join('\n');
}
