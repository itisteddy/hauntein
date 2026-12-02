import type { ErrorCode } from '../../../src/services/contracts';

const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

export function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } });
}

export function errorResponse(
  status: number,
  code: ErrorCode,
  message: string,
  retryAfter?: number,
): Response {
  const extra: Record<string, string> =
    retryAfter === undefined ? {} : { 'retry-after': String(retryAfter) };
  return json(
    { error: { code, message, ...(retryAfter === undefined ? {} : { retryAfter }) } },
    status,
    extra,
  );
}

/** Best-effort client IP. Netlify sets x-nf-client-connection-ip. */
export function clientIp(req: Request): string {
  return (
    req.headers.get('x-nf-client-connection-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  );
}
