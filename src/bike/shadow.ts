import type { Cutout } from '~/catalog/schema';

interface Pool {
  rx: string;
  ry: string;
  opacity: number;
  transform: string;
}

/** Sombra ancha y suave bajo la moto y otra oscura donde apoya cada rueda, en píxeles de la foto. */
export function shadowOf([, height, x1, y1, x2, y2]: Cutout): Pool[] {
  const slope = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const length = Math.hypot(x2 - x1, y2 - y1);
  const pool = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    opacity: number,
  ) => ({
    rx: rx.toFixed(1),
    ry: ry.toFixed(1),
    opacity,
    transform: `translate(${x} ${y}) rotate(${slope.toFixed(1)})`,
  });
  return [
    pool((x1 + x2) / 2, (y1 + y2) / 2, length * 0.66, height * 0.07, 0.4),
    pool(x1, y1, length * 0.17, height * 0.025, 0.8),
    pool(x2, y2, length * 0.17, height * 0.025, 0.8),
  ];
}
