import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['{src,pipeline,scripts}/**/*.test.{ts,tsx}'],
    setupFiles: './vitest.setup.ts',
    // Hay búsquedas por todo el catálogo: en una máquina cargada pasan de los 5 s por defecto.
    testTimeout: 20_000,
    coverage: {
      include: ['{src,pipeline}/**/*.{ts,tsx}', 'scripts/next-version.ts'],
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
