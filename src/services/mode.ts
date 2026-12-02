/** Demo Mode is on when the URL has `?demo=1`. It must never reach /api/vision or /api/fdc. */
export function isDemoMode(search: string = globalThis.location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('demo') === '1';
}
