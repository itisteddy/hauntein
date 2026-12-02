import { describe, expect, it } from 'vitest';
import { MAX_IMAGE_BYTES } from '../../src/services/contracts';
import { fitWithin, prepareImage, type ImageCodec } from '../../src/services/image';

/** Fake codec: encoded size is a function of pixels and quality, so we can drive the size checks. */
function fakeCodec(width: number, height: number, bytesPerPixel = 0.2) {
  const encoded: { w: number; h: number; q: number }[] = [];
  const codec: ImageCodec = {
    async decode() {
      return {
        width,
        height,
        async encodeJpeg(w, h, q) {
          encoded.push({ w, h, q });
          return new Blob([new Uint8Array(Math.round(w * h * bytesPerPixel * q))], {
            type: 'image/jpeg',
          });
        },
      };
    },
  };
  return { codec, encoded };
}

describe('fitWithin', () => {
  it('scales the longest side down to 1024 and keeps the aspect ratio', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1024, height: 768 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 768, height: 1024 });
  });
  it('never upscales', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(1024, 1024)).toEqual({ width: 1024, height: 1024 });
  });
  it('keeps at least one pixel on a thin image', () => {
    expect(fitWithin(100_000, 10)).toEqual({ width: 1024, height: 1 });
  });
});

describe('prepareImage', () => {
  it('re-encodes as JPEG (which drops EXIF) at ≤1024 px, not the original bytes', async () => {
    const { codec, encoded } = fakeCodec(4032, 3024);
    const original = new Blob(['original with exif'], { type: 'image/png' });
    const out = await prepareImage(original, codec);
    expect(out).not.toBe(original);
    expect(out.type).toBe('image/jpeg');
    expect(encoded[0]).toEqual({ w: 1024, h: 768, q: 0.8 });
    expect(out.size).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
  });

  it('lowers quality when the first encode is over 2 MB', async () => {
    // 1024x1024 px at 3.2 bytes/px/quality: q0.8 = 2.7 MB and q0.65 = 2.2 MB (too big), q0.5 = 1.7 MB.
    const { codec, encoded } = fakeCodec(1024, 1024, 3.2);
    const out = await prepareImage(new Blob(['x']), codec);
    expect(encoded.map((e) => e.q)).toEqual([0.8, 0.65, 0.5]);
    expect(out.size).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
  });

  it('throws TOO_LARGE when no quality step fits', async () => {
    const { codec } = fakeCodec(1024, 1024, 10);
    await expect(prepareImage(new Blob(['x']), codec)).rejects.toMatchObject({ code: 'TOO_LARGE' });
  });

  it('throws BAD_REQUEST when the file cannot be decoded', async () => {
    const codec: ImageCodec = {
      decode: async () => {
        throw new Error('not an image');
      },
    };
    await expect(prepareImage(new Blob(['x']), codec)).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });
});
