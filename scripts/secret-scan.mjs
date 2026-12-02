#!/usr/bin/env node
// Fails if files look like they contain API keys. Never prints the matched value.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  '.git',
  '.netlify',
  'coverage',
  'playwright-report',
  'test-results',
]);
const SKIP_FILES = new Set(['package-lock.json']);
const PATTERNS = [
  ['Google API key', /AIza[0-9A-Za-z_-]{35}/],
  ['key assignment', /\b(FDC_API_KEY|GEMINI_API_KEY)\b\s*[=:]\s*['"]?[A-Za-z0-9_-]{16,}/],
  ['generic secret token', /\b(sk|ghp|gho|xox[bp])[-_][A-Za-z0-9_-]{20,}/],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];

function walk(dir, out) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    const s = statSync(p);
    if (s.isDirectory()) {
      if (!SKIP_DIRS.has(e)) walk(p, out);
    } else if (s.size < 2_000_000 && !SKIP_FILES.has(e) && !/^\.env(\.(?!example$).*)?$/.test(e)) {
      out.push(p);
    }
  }
  return out;
}

const root = process.argv[2] ?? '.';
let bad = 0;
for (const f of walk(root, [])) {
  let text;
  try {
    text = readFileSync(f, 'utf8');
  } catch {
    continue;
  }
  if (text.includes('\u0000')) continue;
  text.split('\n').forEach((line, i) => {
    for (const [name, re] of PATTERNS) {
      if (re.test(line)) {
        bad++;
        console.error(`${f}:${i + 1}: possible secret (${name})`);
      }
    }
  });
}
if (bad) {
  console.error(`secret-scan: ${bad} possible secret(s)`);
  process.exit(1);
}
console.log('secret-scan: ok');
