import { minifySync } from 'vite';
import source from './travel.js?raw';

/** Este código se incluye dentro de cada página, y Astro no minifica el código incrustado. */
export const travel = minifySync('travel.js', source, { module: false }).code;
