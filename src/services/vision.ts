import { z } from 'zod';
import demoFixture from '../demo/fixtures/vision.json';
import {
  MAX_IMAGE_BYTES,
  apiErrorSchema,
  sanitizeCandidates,
  type FoodCandidate,
} from './contracts';
import { ServiceError } from './errors';
import { isDemoMode } from './mode';

export interface ServiceOptions {
  demo?: boolean;
  fetch?: typeof fetch;
}

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

const MIME = z.enum(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Ask /api/vision for food candidates. In Demo Mode returns the bundled fixture and does not
 * call fetch. Throws ServiceError, whose `fallbacks` tell the UI to offer Demo Mode or manual entry.
 */
export async function analyzeMeal(
  image: Blob,
  opts: ServiceOptions = {},
): Promise<FoodCandidate[]> {
  if (opts.demo ?? isDemoMode()) {
    const items = sanitizeCandidates(demoFixture);
    if (!items) throw new ServiceError('VISION_SCHEMA');
    return items;
  }
  if (image.size > MAX_IMAGE_BYTES) throw new ServiceError('TOO_LARGE');
  const mime = MIME.safeParse(image.type);
  const doFetch = opts.fetch ?? fetch;

  let res: Response;
  try {
    res = await doFetch('/api/vision', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        image: await toBase64(image),
        mimeType: mime.success ? mime.data : 'image/jpeg',
      }),
    });
  } catch {
    throw new ServiceError('NETWORK');
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    // Not JSON: no function is serving /api/vision (for example a plain static dev server).
    throw new ServiceError('UNAVAILABLE');
  }
  if (!res.ok) {
    const err = apiErrorSchema.safeParse(body);
    if (err.success) throw new ServiceError(err.data.error.code, err.data.error.retryAfter);
    throw new ServiceError('UNAVAILABLE');
  }
  const items = sanitizeCandidates(body);
  if (!items) throw new ServiceError('VISION_SCHEMA');
  if (items.length === 0) throw new ServiceError('NO_FOOD');
  return items;
}
