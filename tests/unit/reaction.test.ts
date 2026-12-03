import { describe, expect, it } from 'vitest';
import { gapCopy } from '../../src/domain/gapCopy';
import { interval } from '../../src/domain/interval';
import { mealEffect, reactionLine } from '../../src/domain/reaction';

const iv = interval;

describe('mealEffect', () => {
  it('banished by the meal only when the low end crosses the target', () => {
    const e = mealEffect(iv(60, 110), iv(100, 140), 100);
    expect(e.kind).toBe('BANISHED_BY_MEAL');
    expect(e.stateBefore).toBe('LINGERING');
    expect(e.stateAfter).toBe('BANISHED');
    expect(e.share).toBe(1);
    // High end past the target is not enough.
    const l = mealEffect(iv(0, 0), iv(80, 130), 100);
    expect(l.stateAfter).toBe('LINGERING');
    expect(l.kind).not.toBe('BANISHED_BY_MEAL');
  });
  it('measures the gain on the low end and the share of the prior low gap', () => {
    const e = mealEffect(iv(20, 30), iv(52, 78), 100);
    expect(e.lowGain).toBe(32);
    expect(e.highGain).toBe(48);
    expect(e.share).toBeCloseTo(0.4);
    expect(e.kind).toBe('SOME');
  });
  it('is BIG at half the gap or more and CALM under 15% or at 0 g', () => {
    expect(mealEffect(iv(0, 0), iv(50, 60), 100).kind).toBe('BIG');
    expect(mealEffect(iv(0, 0), iv(14, 30), 100).kind).toBe('CALM');
    expect(mealEffect(iv(10, 20), iv(10, 20), 100).kind).toBe('CALM');
    expect(mealEffect(iv(0, 0), iv(15, 20), 100).kind).toBe('SOME');
  });
  it('is calm when the day was already banished', () => {
    const e = mealEffect(iv(100, 120), iv(110, 140), 100);
    expect(e.kind).toBe('CALM');
    expect(e.share).toBe(1);
  });
});

describe('reactionLine', () => {
  it('shows the low gain and the "up to" high gain', () => {
    expect(reactionLine({ lowGain: 32, highGain: 48 })).toBe(
      'Counted the low end: +32 g. Could be up to +48 g.',
    );
  });
  it('floors the low gain and ceils the high gain; one figure only within one gram', () => {
    expect(reactionLine({ lowGain: 20.2, highGain: 20.4 })).toBe(
      'Counted the low end: +20 g. Could be up to +21 g.',
    );
    expect(reactionLine({ lowGain: 20.9, highGain: 32.1 })).toBe(
      'Counted the low end: +20 g. Could be up to +33 g.',
    );
    expect(reactionLine({ lowGain: 12, highGain: 12 })).toBe('Counted the low end: +12 g.');
  });
});

describe('gapCopy', () => {
  it('banished: no gap', () => {
    const c = gapCopy(100, iv(100, 120));
    expect(c.state).toBe('BANISHED');
    expect(c.headline).toBe('Banished');
    expect(c.detail).not.toMatch(/to go/);
  });
  it('lingering: names the low shortfall and that the high end is past the target', () => {
    const c = gapCopy(100, iv(88, 130));
    expect(c.headline).toBe('Your target is inside the range');
    expect(c.detail).toContain('low estimate is 12 g short');
    expect(c.detail).toContain('the high estimate is already past it');
  });
  it('haunting: "About N–M g to go" from gap.lo and gap.hi', () => {
    expect(gapCopy(100, iv(40, 70)).headline).toBe('About 30–60 g to go');
    expect(gapCopy(100, iv(0, 0)).headline).toBe('About 100 g to go');
    expect(gapCopy(100, iv(40, 40.4)).headline).toBe('About 59–60 g to go');
  });
  it('never starts a range at 0', () => {
    expect(gapCopy(100, iv(99.8, 99.9)).headline).toBe('Up to 1 g to go');
    expect(gapCopy(100, iv(50, 99.7)).headline).toBe('Up to 50 g to go');
    expect(gapCopy(100, iv(0.1, 0.2)).headline).toBe('About 99–100 g to go');
  });
});
