import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['{src,pipeline}/**/*.test.{ts,tsx}'],
    setupFiles: './vitest.setup.ts',
    coverage: {
      include: ['{src,pipeline}/**/*.{ts,tsx}'],
      // Los puntos de entrada solo encadenan módulos que sí tienen tests.
      exclude: [
        'src/pages/**',
        'pipeline/{fetch,fetch-photos,fetch-seats,build}.ts',
        'pipeline/names/report.ts',
      ],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
