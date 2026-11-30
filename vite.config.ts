import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * GitHub Pages serves a project site from /<repo>/, so the base path must match the repository
 * name. CI passes VITE_BASE_PATH derived from the repository; locally it defaults to /pdf-insight/.
 */
export default defineConfig(({ command, mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env };
  const base = env.VITE_BASE_PATH ?? '/pdf-insight/';

  if (command === 'build' && mode === 'production') {
    assertProductionApiUrl(env.VITE_API_URL);
  }

  return {
    base,
    plugins: [react()],
    build: { sourcemap: false, target: 'es2022' },
    test: {
      environment: 'node',
      include: ['tests/**/*.test.{ts,tsx}', 'worker/test/**/*.test.ts'],
      setupFiles: ['tests/setup.ts'],
    },
  };
});

/** Fail the production build instead of silently shipping a bundle that points nowhere. */
function assertProductionApiUrl(value: string | undefined): void {
  if (!value) {
    throw new Error('VITE_API_URL is required for a production build (the deployed Worker URL).');
  }
  const url = new URL(value);
  const localHosts = ['localhost', '127.0.0.1', '[::1]'];
  if (url.protocol !== 'https:' || localHosts.includes(url.hostname)) {
    throw new Error(`VITE_API_URL must be a public https URL in production, got "${value}".`);
  }
}
