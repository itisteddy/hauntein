#!/usr/bin/env node
// Prints exact counts from docs/hook-log.jsonl. An absent file prints zeros.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatSummary, parseLog, summarize } from './hook-core.mjs';

const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'hook-log.jsonl');
const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
const { lines, skipped } = parseLog(text);
console.log(formatSummary(summarize(lines, skipped)));
