/** Fog layer around Boo, driven by `fogLevel` (0 = exact values, 1 = widest uncertainty). */
export interface FogLook {
  /** CSS opacity of the fog layer. 0 when there is no uncertainty. */
  opacity: number;
  /** Scale of the fog layer relative to Boo's box. */
  scale: number;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

export function fogLook(fog: number): FogLook {
  const f = clamp01(fog);
  if (f === 0) return { opacity: 0, scale: 0.8 };
  return { opacity: 0.2 + 0.6 * f, scale: 0.85 + 0.45 * f };
}
