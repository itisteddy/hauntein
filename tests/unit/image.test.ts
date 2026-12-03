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
  it('scales the longest side down to 768 and keeps the aspect ratio', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 768, height: 576 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 576, height: 768 });
  });
  it('never upscales', () => {
    expect(fitWithin(700, 500)).toEqual({ width: 700, height: 500 });
    expect(fitWithin(768, 768)).toEqual({ width: 768, height: 768 });
  });
  it('keeps at least one pixel on a thin image', () => {
    expect(fitWithin(100_000, 10)).toEqual({ width: 768, height: 1 });
  });
});

describe('prepareImage', () => {
  it('re-encodes as JPEG (which drops EXIF) at ≤768 px, not the original bytes', async () => {
    const { codec, encoded } = fakeCodec(4032, 3024);
    const original = new Blob(['original with exif'], { type: 'image/png' });
    const out = await prepareImage(original, codec);
    expect(out).not.toBe(original);
    expect(out.type).toBe('image/jpeg');
    expect(encoded[0]).toEqual({ w: 768, h: 576, q: 0.8 });
    expect(out.size).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
  });

  it('lowers quality when the first encode is over 1.5 MiB', async () => {
    // 768x768 px at 5 bytes/px/quality: q0.8 = 2.36 MB and q0.65 = 1.92 MB (too big), q0.5 = 1.47 MB.
    const { codec, encoded } = fakeCodec(768, 768, 5);
    const out = await prepareImage(new Blob(['x']), codec);
    expect(encoded.map((e) => e.q)).toEqual([0.8, 0.65, 0.5]);
    expect(out.size).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
  });

  it('throws TOO_LARGE when no quality step fits', async () => {
    const { codec } = fakeCodec(768, 768, 10);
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
