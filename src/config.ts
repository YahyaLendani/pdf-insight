/**
 * VITE_API_URL is public build-time configuration (the deployed Worker URL), not a secret.
 * A production build fails without it (see vite.config.ts); a dev build without it shows an
 * explicit configuration error instead of switching to fake results.
 */
export function getApiUrl(): string | null {
  const value: unknown = import.meta.env.VITE_API_URL;
  if (typeof value !== 'string' || value.trim() === '') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null;
  } catch {
    return null;
  }
}
