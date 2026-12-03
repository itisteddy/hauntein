import { MAX_IMAGE_BYTES } from './contracts';
import { ServiceError } from './errors';

export const MAX_SIDE_PX = 768;
const QUALITY_STEPS = [0.8, 0.65, 0.5] as const;

export interface DecodedImage {
  width: number;
  height: number;
  /** Draw at the given size and re-encode as JPEG. Re-encoding drops EXIF and other metadata. */
  encodeJpeg(width: number, height: number, quality: number): Promise<Blob>;
}

export interface ImageCodec {
  decode(file: Blob): Promise<DecodedImage>;
}

/** Scale so the longest side is at most `max`. Never upscales. */
export function fitWithin(
  width: number,
  height: number,
  max: number = MAX_SIDE_PX,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const k = max / longest;
  return {
    width: Math.max(1, Math.round(width * k)),
    height: Math.max(1, Math.round(height * k)),
  };
}

/** Browser codec: createImageBitmap (applies EXIF orientation) plus a canvas. */
export const browserCodec: ImageCodec = {
  async decode(file) {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return {
      width: bitmap.width,
      height: bitmap.height,
      encodeJpeg(width, height, quality) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return Promise.reject(new Error('canvas unavailable'));
        ctx.drawImage(bitmap, 0, 0, width, height);
        return new Promise((resolve, reject) =>
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('encode failed'))),
            'image/jpeg',
            quality,
          ),
        );
      },
    };
  },
};

/**
 * Downscale to at most 768 px on the longest side and re-encode as JPEG (drops EXIF).
 * Lowers quality in steps if the result exceeds 1.5 MiB, then throws TOO_LARGE.
 */
export async function prepareImage(file: Blob, codec: ImageCodec = browserCodec): Promise<Blob> {
  let decoded: DecodedImage;
  try {
    decoded = await codec.decode(file);
  } catch {
    throw new ServiceError('BAD_REQUEST');
  }
  const { width, height } = fitWithin(decoded.width, decoded.height);
  for (const q of QUALITY_STEPS) {
    const out = await decoded.encodeJpeg(width, height, q);
    if (out.size <= MAX_IMAGE_BYTES) return out;
  }
  throw new ServiceError('TOO_LARGE');
}
