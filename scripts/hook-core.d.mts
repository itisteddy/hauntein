export interface LogLine {
  ts: string;
  event: string;
  check: string;
  ok: boolean;
  ms: number;
  session: string;
  tool?: string;
  path?: string;
}
export interface Summary {
  total: number;
  pass: number;
  fail: number;
  sessions: number;
  skipped: number;
  byEvent: Record<string, number>;
  byCheck: Record<string, { pass: number; fail: number }>;
}
export const LOG_KEYS: string[];
export function extractPath(toolInput: unknown, cwd?: string): string | undefined;
export function shouldTypecheck(path: unknown): boolean;
export function plannedChecks(event: unknown, argvChecks: string[]): string[];
export function buildLogLine(args: {
  event: unknown;
  check: string;
  ok: boolean;
  ms: number;
  now: number | Date;
}): LogLine;
export function serializeLine(line: LogLine): string;
export function exitCodeFor(check: string, ok: boolean): 0 | 2;
export function parseLog(text: string): { lines: LogLine[]; skipped: number };
export function summarize(lines: LogLine[], skipped?: number): Summary;
export function formatSummary(s: Summary): string;
