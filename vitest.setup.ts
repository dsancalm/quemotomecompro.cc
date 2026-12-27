import { vi } from 'vitest';

// Las recomendaciones dependen de la antigüedad de cada moto. Sin una fecha fija, los tests
// caducan.
vi.setSystemTime('2026-12-01');
