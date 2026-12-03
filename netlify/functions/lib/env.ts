/**
 * Reads a server-side API key from an env map. Returns null unless the value looks like a real
 * key: unset, empty, whitespace-only, the literal strings "undefined"/"null"/"false", obvious
 * template placeholders, or anything containing whitespace or shorter than 8 characters.
 * Never log the value.
 */
const PLACEHOLDER =
  /^(undefined|null|false|true|none|changeme|change[-_ ]?me|todo|xxx+|your[-_ ].*|<.*>|\$\{.*\})$/i;

export function readApiKey(env: Record<string, string | undefined>, name: string): string | null {
  const raw = env[name];
  if (typeof raw !== 'string') return null;
  const v = raw.trim();
  if (v.length < 8 || /\s/.test(v) || PLACEHOLDER.test(v)) return null;
  return v;
}

/** Live view of the runtime environment, read on every access (no build-time snapshot). */
export function runtimeEnv(): Record<string, string | undefined> {
  return new Proxy({} as Record<string, string | undefined>, {
    get: (_t, name) => (typeof name === 'string' ? process.env[name] : undefined),
  });
}
