import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../src/ui/contrast';
import { TOKEN_PAIRS, tokens } from '../../src/ui/tokens';

describe('contrast helper', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
  });
});

describe('theme tokens (Requirement 11.1, WCAG 2.2 AA)', () => {
  it('uses the steering colors', () => {
    expect(tokens.base).toBe('#0B0A12');
    expect(tokens.surface).toBe('#16141F');
    expect(tokens.ink).toBe('#ECE8F4');
    expect(tokens.accent).toBe('#7CFFB2');
    expect(tokens.pumpkin).toBe('#FF9F43');
  });

  it.each(TOKEN_PAIRS)('%s on %s is at least %s:1 (%s)', (fg, bg, min) => {
    expect(contrastRatio(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(min);
  });

  it('keeps src/index.css in sync with the tokens', () => {
    const css = readFileSync('src/index.css', 'utf8').toLowerCase();
    for (const [name, hex] of Object.entries(tokens)) {
      expect(css, `--color-${name}`).toContain(`--color-${name}: ${hex.toLowerCase()}`);
    }
  });
});
