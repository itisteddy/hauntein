import { describe, expect, it } from 'vitest';
import { display, displayLow, interval } from '../../src/domain/interval';
import { ghostState } from '../../src/domain/ghost';

describe('Banished uses the exact low end, not the display text', () => {
  it('exact low 33.8 g against 34 g is not Banished, and prints 33 g', () => {
    const eaten = interval(33.8, 40);
    expect(display(interval(33.8, 33.8))).toBe('33–34 g');
    expect(displayLow(33.8)).toBe(33);
    expect(ghostState(34, eaten)).not.toBe('BANISHED');
    expect(ghostState(34, eaten)).toBe('LINGERING');
  });

  it('exact low 34.0 against 34 g is Banished', () => {
    expect(ghostState(34, interval(34, 40))).toBe('BANISHED');
  });

  it('a printed low end of 33 g against 34 g is Lingering, and 34 g printed means Banished', () => {
    const eaten = interval(33.8, 34.2);
    expect(display(eaten)).toBe('33–35 g');
    expect(ghostState(34, eaten)).toBe('LINGERING');
    expect(display(interval(34, 34.2))).toBe('34–35 g');
    expect(ghostState(34, interval(34, 34.2))).toBe('BANISHED');
  });

  it('a large high end never makes the day Banished when the low end is short', () => {
    expect(ghostState(34, interval(33.99, 500))).toBe('LINGERING');
    expect(ghostState(34, interval(0, 500))).toBe('LINGERING');
  });

  it('changing only the high end does not change a Banished result', () => {
    expect(ghostState(34, interval(34, 34))).toBe('BANISHED');
    expect(ghostState(34, interval(34, 1000))).toBe('BANISHED');
  });
});
