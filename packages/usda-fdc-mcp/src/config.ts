/** The key must be in the environment at process start. The value is never logged. */
export function requireApiKey(env: Record<string, string | undefined>): string {
  const key = env.FDC_API_KEY?.trim();
  if (!key) {
    throw new Error(
      'FDC_API_KEY is not set. Get a free key at https://fdc.nal.usda.gov/api-key-signup and export it before starting usda-fdc-mcp.',
    );
  }
  return key;
}
