/** Demo Mode is on when the URL has `?demo=1`. It must never reach /api/vision or /api/fdc. */
export function isDemoMode(search: string = globalThis.location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('demo') === '1';
}

/** Demo-only seed variation: `?demo=1&week=banished` seeds a week where every logged day clears the target. */
export function demoWeekVariant(
  search: string = globalThis.location?.search ?? '',
): 'banished' | 'default' {
  const q = new URLSearchParams(search);
  return q.get('demo') === '1' && q.get('week') === 'banished' ? 'banished' : 'default';
}
