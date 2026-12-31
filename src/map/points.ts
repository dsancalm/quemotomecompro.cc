import type { Category, IndexedBike } from '~/catalog/schema';
import { CV_PER_KW } from '~/catalog/specs';
import { type Limits, rangeOf } from '~/explore/filters';

/** Límites del mapa. Los dos ejes empiezan en cero, y las que pesan más van en el borde derecho. */
export const MAX_KG = 460;
export const MAX_CV = 236;

/** Zona del mapa, con los mismos nombres que los filtros del catálogo. */
export interface Zone {
  peso: Limits;
  potencia: Limits;
}

export interface Dot {
  bike: IndexedBike;
  type: Category | undefined;
  kg: number;
  cv: number;
  /** Lugar en el mapa, de 0 a 1, desde la esquina superior izquierda. */
  x: number;
  y: number;
  /** De 0 a 1, según sus matriculaciones. El área del punto es proporcional a ellas. */
  size: number;
}

export const toX = (kg: number) => Math.min(1, kg / MAX_KG);
export const toY = (cv: number) => 1 - Math.min(1, cv / MAX_CV);

/** Un punto por moto con peso y potencia. Primero van las más matriculadas, que son las mayores. */
export function toDots(bikes: IndexedBike[]): Dot[] {
  const most = Math.max(...bikes.map(({ registrations = 0 }) => registrations));
  return bikes
    .flatMap((bike): Dot[] => {
      const kg = rangeOf('peso').of(bike);
      const cv = rangeOf('potencia').of(bike);
      if (!kg || !cv) return [];
      return [
        {
          bike,
          type: bike.category,
          kg,
          cv,
          x: toX(kg),
          y: toY(cv),
          size: Math.sqrt((bike.registrations ?? 0) / (most || 1)),
        },
      ];
    })
    .sort((a, b) => b.size - a.size);
}

/** Punto más cercano a un lugar. Si varias motos tienen las mismas cifras, la más matriculada. */
export function nearest(
  dots: Dot[],
  x: number,
  y: number,
  width: number,
  height: number,
): Dot | undefined {
  let found: Dot | undefined;
  let least = Infinity;
  for (const dot of dots) {
    const distance = Math.hypot((dot.x - x) * width, (dot.y - y) * height);
    if (distance >= least) continue;
    least = distance;
    found = dot;
  }
  return found;
}

/** Siguiente punto en la dirección de una flecha. Lo que se desvía cuenta el doble. */
export function step(
  dots: Dot[],
  from: Dot,
  [right, down]: readonly [number, number],
  width: number,
  height: number,
): Dot | undefined {
  let found: Dot | undefined;
  let least = Infinity;
  for (const dot of dots) {
    const x = (dot.x - from.x) * width;
    const y = (dot.y - from.y) * height;
    const ahead = x * right + y * down;
    const aside = Math.abs(x * down) + Math.abs(y * right);
    if (ahead <= 0 || aside > ahead) continue;
    if (ahead + aside * 2 >= least) continue;
    least = ahead + aside * 2;
    found = dot;
  }
  return found;
}

const within = (value: number, [min = -Infinity, max = Infinity]: Limits) =>
  value >= min && value <= max;
export const isInside = ({ kg, cv }: Dot, { peso, potencia }: Zone) =>
  within(kg, peso) && within(cv, potencia);

/** Zona entre dos esquinas del mapa. Si llega al borde, no tiene límite por ese lado. */
export function zoneBetween(
  a: { x: number; y: number },
  b: { x: number; y: number },
): Zone {
  const limits = (one: number, other: number, max: number): Limits => {
    const [low, high] = [one, other]
      .map((share) => Math.round(Math.min(1, Math.max(0, share)) * max))
      .sort((c, d) => c - d) as [number, number];
    return [low || undefined, high >= max ? undefined : high];
  };
  return {
    peso: limits(a.x, b.x, MAX_KG),
    potencia: limits(1 - a.y, 1 - b.y, MAX_CV),
  };
}

/** Un 10 % por encima y por debajo del peso y de la potencia de una moto. */
export function zoneAround({ kg, cv }: Dot): Zone {
  const around = (value: number): Limits => [
    Math.floor(value * 0.9),
    Math.ceil(value * 1.1),
  ];
  return { peso: around(kg), potencia: around(cv) };
}

/**
 * Hasta dónde llega cada carnet: una potencia máxima y otra por kilo, que manda en las ligeras. Son las
 * dos partes de la misma línea (artículo 4 del Reglamento General de Conductores).
 */
export const LICENCE_LIMITS = [
  { name: 'A2', note: '', kw: 35, perKg: 0.2 },
  { name: 'A1', note: ' si no pasa de 125 cc', kw: 11, perKg: 0.1 },
].map(({ name, note, kw, perKg }) => ({
  name,
  note,
  perKg,
  cv: kw * CV_PER_KW,
  /** Peso a partir del cual manda la potencia. */
  kg: kw / perKg,
}));

/**
 * Alturas de unos nombres en columna, cada una lo más cerca que se pueda de la que le toca. Van de
 * arriba abajo, con `gap` entre dos seguidos, y no pisan las franjas ocupadas.
 */
export function spread(
  wanted: number[],
  taken: [from: number, to: number][],
  gap: number,
  height: number,
): number[] {
  const rows: number[] = [];
  for (let y = gap / 2; y <= height - gap / 2; y += 2)
    if (taken.every(([from, to]) => y <= from - gap / 2 || y >= to + gap / 2))
      rows.push(y);
  type Plan = { cost: number; places: number[] };
  // En la posición de cada fila, el mejor reparto de los nombres ya puestos que acaba en ella.
  let plans: (Plan | undefined)[] = [];
  wanted.forEach((want, index) => {
    let best: Plan | undefined = index ? undefined : { cost: 0, places: [] };
    let above = 0;
    plans = rows.map((y) => {
      for (; index && (rows[above] as number) <= y - gap; above += 1) {
        const plan = plans[above];
        if (plan && (!best || plan.cost < best.cost)) best = plan;
      }
      return (
        best && {
          cost: best.cost + Math.abs(y - want),
          places: [...best.places, y],
        }
      );
    });
  });
  const found = plans.flatMap((plan) => plan ?? []);
  return found.sort((a, b) => a.cost - b.cost)[0]?.places ?? wanted;
}
