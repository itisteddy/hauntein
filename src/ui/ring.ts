/** Geometry of the Ghost Week ring: seven equal arcs with equal gaps. Pure, so a unit test can check it. */
export const RING_CENTER = 100;
export const RING_RADIUS = 76;
export const RING_SEGMENTS = 7;
/** Gap between neighbouring arcs, in degrees. */
export const RING_GAP_DEG = 6;

export interface RingSegment {
  index: number;
  /** Degrees clockwise from 12 o'clock. */
  startDeg: number;
  endDeg: number;
  sweepDeg: number;
  midDeg: number;
  /** SVG path for the arc. */
  d: string;
}

export function pointOnRing(deg: number, radius = RING_RADIUS): { x: number; y: number } {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: RING_CENTER + radius * Math.cos(a), y: RING_CENTER + radius * Math.sin(a) };
}

const fmt = (p: { x: number; y: number }) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;

export function ringSegments(count = RING_SEGMENTS, gapDeg = RING_GAP_DEG): RingSegment[] {
  const step = 360 / count;
  const sweepDeg = step - gapDeg;
  return Array.from({ length: count }, (_, index) => {
    // The first arc starts half a gap after 12 o'clock so the ring is symmetric about the top.
    const startDeg = index * step + gapDeg / 2;
    const endDeg = startDeg + sweepDeg;
    return {
      index,
      startDeg,
      endDeg,
      sweepDeg,
      midDeg: startDeg + sweepDeg / 2,
      d: `M ${fmt(pointOnRing(startDeg))} A ${RING_RADIUS} ${RING_RADIUS} 0 0 1 ${fmt(pointOnRing(endDeg))}`,
    };
  });
}
