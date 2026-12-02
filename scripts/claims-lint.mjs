#!/usr/bin/env node
// Fails on banned medical claims, shame language and medication brand names
// in src/ui and README.md (see .kiro/steering/medical-safety.md).
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

// Brand names are stored reversed so this file does not itself contain them.
const rev = (s) => [...s].reverse().join('');
const BRANDS = [
  'cipmezo',
  'ygowegw',
  'orujnuom',
  'itabpez',
  'adnexas',
  'atkotciv',
  'ytilcurlt',
  'sunylber',
  'attyeb',
  'noruedyb',
].map(rev);

const PHRASES = [
  /prevents? muscle loss/i,
  /preserves? muscle/i,
  /\bcheat day\b/i,
  /\byou failed\b/i,
  /\bbe good\b/i,
  /\beat less\b/i,
  /\bskip(ping)? meals?\b/i,
  /\bcalorie deficit\b/i,
  /\bcures?\b/i,
  /\btreats (your|the|a|an|any)\b/i,
  /\bGHOST\b/, // case-sensitive: the all-caps word is not used as a brand
  /\b(change|adjust|alter) (your )?(dose|dosing)\b/i,
];
const brandRe = new RegExp(`\\b(${BRANDS.join('|')})\\b`, 'i');
const EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.json', '.md', '.css', '.html']);

function walk(p, out) {
  if (!existsSync(p)) return out;
  if (statSync(p).isFile()) return (out.push(p), out);
  for (const e of readdirSync(p)) walk(join(p, e), out);
  return out;
}

const root = process.argv[2] ?? '.';
const files = [...walk(join(root, 'src/ui'), []), join(root, 'README.md')].filter(
  (f) => existsSync(f) && EXT.has(extname(f)),
);

let bad = 0;
for (const f of files) {
  readFileSync(f, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (/claims-lint:ignore/.test(line)) return;
      const hits = PHRASES.filter((r) => r.test(line)).map(String);
      if (brandRe.test(line)) hits.push('medication brand name');
      for (const h of hits) {
        bad++;
        console.error(`${f}:${i + 1}: banned copy (${h})`);
      }
    });
}
if (bad) {
  console.error(`claims-lint: ${bad} problem(s)`);
  process.exit(1);
}
console.log(`claims-lint: ok (${files.length} files)`);
