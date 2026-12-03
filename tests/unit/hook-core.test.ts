import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  LOG_KEYS,
  buildLogLine,
  exitCodeFor,
  extractPath,
  formatSummary,
  parseLog,
  plannedChecks,
  serializeLine,
  shouldTypecheck,
  summarize,
  type LogLine,
} from '../../scripts/hook-core.mjs';

const NOW = Date.UTC(2026, 11, 2, 10, 0, 0);
const writeEvent = {
  session_id: 's1',
  hook_event_name: 'postToolUse',
  cwd: '/repo',
  tool_name: 'fs_write',
  tool_input: { path: '/repo/src/a.ts', text: 'BODY' },
};

describe('extractPath', () => {
  it('reads path, file_path and filePath in that order', () => {
    expect(extractPath({ path: 'a.ts', file_path: 'b.ts' })).toBe('a.ts');
    expect(extractPath({ file_path: 'b.ts' })).toBe('b.ts');
    expect(extractPath({ filePath: 'c.ts' })).toBe('c.ts');
  });
  it('makes the path repo-relative when cwd is given', () => {
    expect(extractPath({ path: '/repo/src/a.ts' }, '/repo')).toBe('src/a.ts');
    expect(extractPath({ path: '/other/a.ts' }, '/repo')).toBe('/other/a.ts');
  });
  it('returns undefined for missing or non-string paths', () => {
    expect(extractPath(undefined)).toBeUndefined();
    expect(extractPath({ path: 3 })).toBeUndefined();
    expect(extractPath({ text: 'x' })).toBeUndefined();
  });
});

describe('typecheck rule', () => {
  it('is true only for .ts and .tsx, case-sensitive', () => {
    expect(shouldTypecheck('a.ts')).toBe(true);
    expect(shouldTypecheck('a.tsx')).toBe(true);
    expect(shouldTypecheck('a.TS')).toBe(false);
    expect(shouldTypecheck('a.md')).toBe(false);
    expect(shouldTypecheck(undefined)).toBe(false);
  });
  it('plans typecheck only for a TypeScript path', () => {
    const argv = ['claims-lint', 'typecheck?'];
    expect(plannedChecks(writeEvent, argv)).toEqual(['claims-lint', 'typecheck']);
    const md = { ...writeEvent, tool_input: { path: 'README.md' } };
    expect(plannedChecks(md, argv)).toEqual(['claims-lint']);
    expect(plannedChecks({}, argv)).toEqual(['claims-lint']);
    expect(plannedChecks({}, ['session-start'])).toEqual(['session-start']);
  });
});

describe('buildLogLine', () => {
  it('keeps allow-listed fields and a relative path', () => {
    expect(buildLogLine({ event: writeEvent, check: 'claims-lint', ok: true, ms: 12.4, now: NOW })).toEqual({
      ts: '2026-12-02T10:00:00.000Z',
      event: 'postToolUse',
      check: 'claims-lint',
      ok: true,
      ms: 12,
      session: 's1',
      tool: 'fs_write',
      path: 'src/a.ts',
    });
  });
  it('drops bodies, commands and key-shaped strings', () => {
    const fake = 'FAKE' + 'X'.repeat(30);
    const e = {
      session_id: 's2',
      hook_event_name: 'preToolUse',
      tool_name: 'execute_bash',
      tool_input: { content: 'SECRETBODY', command: 'echo CMDTEXT', note: fake },
      tool_response: { out: 'RESPBODY' },
      env: { K: fake },
    };
    const s = serializeLine(buildLogLine({ event: e, check: 'secret-scan', ok: true, ms: 1, now: NOW }));
    for (const bad of ['SECRETBODY', 'CMDTEXT', fake, 'RESPBODY']) expect(s).not.toContain(bad);
    expect(JSON.parse(s)).not.toHaveProperty('path');
  });
  it('clamps ms to a non-negative integer and defaults missing ids', () => {
    const l = buildLogLine({ event: undefined, check: 'x', ok: false, ms: -5, now: NOW });
    expect(l.ms).toBe(0);
    expect(l.session).toBe('unknown');
    expect(l.ok).toBe(false);
  });
});

describe('serializeLine and properties', () => {
  it('ends with one newline', () => {
    const s = serializeLine(buildLogLine({ event: {}, check: 'a', ok: true, ms: 1, now: NOW }));
    expect(s.endsWith('}\n')).toBe(true);
    expect(s.trim().split('\n')).toHaveLength(1);
  });
  it('round-trips to allow-listed keys only for arbitrary strings', () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), fc.string(), fc.string(), (a, b, c, d) => {
        const e = { session_id: a, hook_event_name: b, tool_name: c, tool_input: { path: d, text: a + b } };
        const s = serializeLine(buildLogLine({ event: e, check: c, ok: true, ms: 1, now: NOW }));
        const keys = Object.keys(JSON.parse(s));
        expect(keys.every((k) => LOG_KEYS.includes(k))).toBe(true);
        expect(keys).not.toContain('text');
      }),
    );
  });
});

describe('exitCodeFor', () => {
  it('is 2 only for a failed secret-scan', () => {
    expect(exitCodeFor('secret-scan', false)).toBe(2);
    expect(exitCodeFor('secret-scan', true)).toBe(0);
    expect(exitCodeFor('typecheck', false)).toBe(0);
    expect(exitCodeFor('claims-lint', false)).toBe(0);
  });
});

describe('parseLog and summarize', () => {
  const mk = (event: string, check: string, ok: boolean, session: string): LogLine => ({
    ts: 't',
    event,
    check,
    ok,
    ms: 1,
    session,
  });
  it('skips blank, malformed and wrong-shape lines', () => {
    const good = JSON.stringify(mk('stop', 'session-end', true, 's1'));
    const r = parseLog(`${good}\n\n   \nnot json\n[1]\n{"event":"x"}\n${good}\n`);
    expect(r.lines).toHaveLength(2);
    expect(r.skipped).toBe(5);
  });
  it('summarizes a fixed list exactly', () => {
    const lines = [
      mk('agentSpawn', 'session-start', true, 's1'),
      mk('preToolUse', 'secret-scan', true, 's1'),
      mk('preToolUse', 'secret-scan', false, 's2'),
      mk('postToolUse', 'claims-lint', true, 's2'),
      mk('postToolUse', 'typecheck', false, 's2'),
      mk('stop', 'session-end', true, 's2'),
    ];
    const s = summarize(lines, 1);
    expect(s).toEqual({
      total: 6,
      pass: 4,
      fail: 2,
      sessions: 2,
      skipped: 1,
      byEvent: { agentSpawn: 1, preToolUse: 2, postToolUse: 2, stop: 1 },
      byCheck: {
        'session-start': { pass: 1, fail: 0 },
        'secret-scan': { pass: 1, fail: 1 },
        'claims-lint': { pass: 1, fail: 0 },
        typecheck: { pass: 0, fail: 1 },
        'session-end': { pass: 1, fail: 0 },
      },
    });
    expect(formatSummary(s)).toContain('secret-scan: pass 1, fail 1');
  });
  it('prints zeros for empty input', () => {
    const s = summarize(parseLog('').lines, parseLog('').skipped);
    expect(s).toEqual({ total: 0, pass: 0, fail: 0, sessions: 0, skipped: 0, byEvent: {}, byCheck: {} });
    expect(formatSummary(s)).toContain('lines: 0');
  });
});
