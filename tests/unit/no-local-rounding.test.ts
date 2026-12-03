import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : [];
  });
}

/** Files allowed to round for reasons other than printing a protein or gap interval. */
const ALLOWED = new Set([
  join('src', 'domain', 'interval.ts'), // the shared helper (float-noise check in displayHigh)
  join('src', 'ui', 'retry-hint.ts'), // retry hours
  join('src', 'ui', 'Review.tsx'), // portion midpoint
  join('src', 'ui', 'Settings.tsx'), // target display
]);

describe('R-K: one rounding path for printed grams', () => {
  it('no Math.round, and no toFixed printed as grams, under src/domain and src/ui outside the allowed files', () => {
    const offenders = [...files('src/domain'), ...files('src/ui')]
      .filter((f) => !ALLOWED.has(f))
      .filter((f) => /Math\.round\(|\.toFixed\([^`\n]*\}\s*g\b/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
