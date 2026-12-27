import { minifySync } from 'vite';
import source from './travel.js?raw';

/** Va dentro de cada página, y Astro no minifica lo que se incrusta. */
export const travel = minifySync('travel.js', source, { module: false }).code;
