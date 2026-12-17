import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Reachable from other devices on the same Wi-Fi (an iPad): `pnpm dev` and `pnpm preview`
  // listen on every network interface, not only on this computer.
  server: { host: true },
  preview: { host: true },
  // Module workers: the Alps worker loads the summits as a chunk of its own, which needs 'es'.
  worker: { format: 'es' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      include: ['src/core/**/*.ts'],
      exclude: ['src/core/**/*.test.ts', 'src/core/**/fixtures/**'],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
    },
  },
});
