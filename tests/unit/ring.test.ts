import { describe, expect, it } from 'vitest';
import { RING_GAP_DEG, ringSegments } from '../../src/ui/ring';
import { fogLook } from '../../src/ui/fog';

describe('Ghost Week ring geometry', () => {
  const segs = ringSegments();

  it('has seven segments', () => {
    expect(segs).toHaveLength(7);
  });

  it('gives every segment the same sweep and every gap the same size', () => {
    const sweep = 360 / 7 - RING_GAP_DEG;
    for (const s of segs) expect(s.sweepDeg).toBeCloseTo(sweep, 9);
    for (let i = 0; i < segs.length; i++) {
      const next = segs[(i + 1) % segs.length];
      const gap = (next.startDeg - segs[i].endDeg + 360) % 360;
      expect(gap).toBeCloseTo(RING_GAP_DEG, 9);
    }
  });

  it('never overlaps: segments plus gaps add up to one turn', () => {
    const total = segs.reduce((a, s) => a + s.sweepDeg, 0) + segs.length * RING_GAP_DEG;
    expect(total).toBeCloseTo(360, 9);
    for (let i = 1; i < segs.length; i++)
      expect(segs[i].startDeg).toBeGreaterThan(segs[i - 1].endDeg);
  });

  it('draws each arc as one clockwise path with no dashes', () => {
    for (const s of segs) expect(s.d).toMatch(/^M [\d.]+ [\d.]+ A 76 76 0 0 1 [\d.]+ [\d.]+$/);
  });
});

describe('Boo fog look', () => {
  it('is invisible with no uncertainty and grows with fogLevel', () => {
    expect(fogLook(0).opacity).toBe(0);
    let prev = fogLook(0);
    for (const f of [0.1, 0.25, 0.5, 0.75, 1]) {
      const cur = fogLook(f);
      expect(cur.opacity).toBeGreaterThan(prev.opacity);
      expect(cur.scale).toBeGreaterThan(prev.scale);
      prev = cur;
    }
  });

  it('clamps out-of-range and non-finite input', () => {
    expect(fogLook(5)).toEqual(fogLook(1));
    expect(fogLook(-1)).toEqual(fogLook(0));
    expect(fogLook(NaN)).toEqual(fogLook(0));
  });
});
