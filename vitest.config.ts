import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['{src,pipeline,scripts}/**/*.test.{ts,tsx}'],
    setupFiles: './vitest.setup.ts',
    // `combinations.test.ts` hace casi 200 búsquedas en cada prueba. En una máquina con carga se
    // acerca a los 5 s que se conceden por defecto.
    testTimeout: 20_000,
    coverage: {
      include: ['{src,pipeline}/**/*.{ts,tsx}', 'scripts/next-version.ts'],
      // Los puntos de entrada solo encadenan módulos que ya tienen tests.
      exclude: [
        'src/pages/**',
        // Componentes copiados de shadcn/ui y ReUI.
        'src/components/{ui,reui}/**',
        'pipeline/{fetch,fetch-photos,fetch-seats,build}.ts',
        'pipeline/names/report.ts',
      ],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
