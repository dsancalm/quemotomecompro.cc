import { shadowOf } from '~/bike/shadow';
import { pictureOf, toneOf } from '~/catalog/drawings';
import { describeLicense, photoNotes } from '~/catalog/licenses';
import { fullName, photoAuthor, yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { formatNumber } from '~/catalog/specs';
import {
  choiceOf,
  type Filters,
  inOrder,
  writeFilters,
} from '~/explore/filters';
import {
  type Dot,
  isInside,
  LICENCE_LIMITS,
  MAX_KG,
  nearest,
  spread,
  step,
  toDots,
  toX,
  toY,
  type Zone,
  zoneAround,
  zoneBetween,
} from './points';

export interface MapHandle {
  /** Deja las demás de fondo. Sin motos, vuelven a verse todas igual. */
  light: (bikes: IndexedBike[] | undefined) => void;
  close: () => void;
}

/** Hueco para las cifras de los ejes, en rem. */
const RIGHT = 3.75;
const BOTTOM = 1.75;
const TOP = 0.5;
const KG_TICKS = [100, 200, 300, 400];
const CV_TICKS = [100, 150, 200];
/** Ancho por debajo del cual solo caben los rótulos cortos, en rem. */
const NARROW = 40;
const HERE = 'Estás aquí';
const limitOf = (name: string, note: string) =>
  `Hasta aquí, carnet ${name}${note}`;
/** Un movimiento más corto es una pulsación, en píxeles. */
const SLACK = 6;
/** Distancia hasta la que se pulsa un punto, en píxeles. */
const REACH = 28;
/** Radio en el que los puntos crecen alrededor del cursor, en píxeles. */
const LENS = 70;
/** Tiempo sobre motos de un mismo tipo hasta que se destacan. Sin él, parpadearían al cruzar el mapa. */
const DWELL = 90;
const ARROWS: Record<string, readonly [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
};

/** Opacidad de un punto. De 0 a 1, su brillo va de quedar de fondo a destacar. */
const opacity = (glow: number) =>
  glow < 0.5 ? 0.08 + glow * 0.52 : 0.34 + (glow - 0.5) * 0.9;

const count = (length: number) =>
  `${formatNumber(length)} ${length === 1 ? 'moto' : 'motos'}`;

/** Dibuja el mapa en el HTML de `BikeMap.tsx` y responde al ratón, al dedo y al teclado. */
export function openMap(
  root: HTMLElement,
  bikes: IndexedBike[],
  onZone?: (filters: Filters) => void,
): MapHandle {
  const find = <T extends Element = HTMLElement>(selector: string) =>
    root.querySelector(selector) as T;
  const { base = '/', here = '', near = '' } = root.dataset;
  const controller = new AbortController();
  const { signal } = controller;
  const plot = find('.dots');
  const canvas = find<HTMLCanvasElement>('.dots canvas');
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  const tile = find('.seen .tile');
  const image = find<HTMLImageElement>('.seen img');
  const shadow = find<SVGSVGElement>('.seen .shadow-cast');
  const link = find<HTMLAnchorElement>('.seen .who');
  const form = find<HTMLFormElement>('.zone');
  const go = find<HTMLAnchorElement>('.zone .btn');
  const status = find('[role=status]');
  const families = [
    ...root.querySelectorAll<HTMLButtonElement>('[data-family]'),
  ];
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const dots = toDots(bikes);
  const own = dots.find(({ bike }) => bike.id === here);
  const named = near
    .split(' ')
    .flatMap((id) => dots.find(({ bike }) => bike.id === id) ?? [])
    .sort((a, b) => a.y - b.y);
  /** Brillo sin nada elegido. En una ficha, las demás solo hacen de fondo. */
  const calm = own ? 0.28 : 0.5;
  const glow = new Float32Array(dots.length).fill(calm);
  let lit: Set<string> | undefined;
  let family: string | undefined;
  let hovered: string | undefined;
  let zone: Zone | undefined;
  let seen: Dot | undefined;
  let pointer: { x: number; y: number } | undefined;
  let lens = 0;
  let width = 0;
  let height = 0;
  let rem = 16;
  /** Colores y letra de la página. Leerlos en cada cuadro es lento. */
  let look = { ink: '', paper: '', rule: '', muted: '', font: '' };
  let frame = 0;
  /** Sitio de los nombres, que solo cambia con el tamaño del mapa. */
  let labels = {
    here: { x: 0, y: 0, align: 'right' as CanvasTextAlign, isAway: false },
    x: 0,
    align: 'left' as CanvasTextAlign,
    rows: [] as number[],
  };

  const isChosen = (dot: Dot) =>
    (!lit || lit.has(dot.bike.id)) && (!family || dot.type === family);
  const chosen = () => (lit || family ? dots.filter(isChosen) : dots);
  const isCounted = (dot: Dot) =>
    isChosen(dot) && (!zone || isInside(dot, zone));

  const draw = () => {
    const { ink, paper, rule, muted, font } = look;
    const letter = 0.8125 * rem;
    const left = (dot: Pick<Dot, 'x'>) => dot.x * width;
    const top = (dot: Pick<Dot, 'y'>) => dot.y * height;
    const line = (points: [number, number][], color: string, size: number) => {
      context.strokeStyle = color;
      context.lineWidth = size;
      context.beginPath();
      for (const [x, y] of points) context.lineTo(x, y);
      context.stroke();
    };
    /** Con un borde del color del papel, para que se lea encima de los puntos. */
    const write = (
      text: string,
      x: number,
      y: number,
      {
        color = muted,
        weight = 400,
        align = 'left' as CanvasTextAlign,
        over = false,
      } = {},
    ) => {
      context.font = `${weight} ${letter}px ${font}`;
      context.textAlign = align;
      if (over) {
        context.strokeStyle = paper;
        context.lineWidth = 4;
        context.lineJoin = 'round';
        context.strokeText(text, x, y);
      }
      context.fillStyle = color;
      context.fillText(text, x, y);
    };

    const ratio = canvas.width / (canvas.clientWidth || 1);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.translate(0, TOP * rem);
    context.textBaseline = 'middle';

    const isNarrow = width < NARROW * rem;
    /** Las cifras del eje dejan sitio a la de la moto que se mira. */
    const isFree = (cv: number) =>
      !seen || Math.abs(toY(cv) - seen.y) * height > 1.3 * rem;
    for (const cv of CV_TICKS) {
      const y = Math.round(toY(cv) * height) + 0.5;
      line(
        [
          [0, y],
          [width, y],
        ],
        rule,
        1,
      );
      if (isFree(cv)) write(`${cv} CV`, width + 0.5 * rem, y);
    }
    const foot = height + BOTTOM * 0.6 * rem;
    line(
      [
        [0, height + 0.5],
        [width, height + 0.5],
      ],
      rule,
      1,
    );
    write('0', 0, foot);
    const end = isNarrow ? width : width - 7.5 * rem;
    for (const kg of KG_TICKS)
      if (
        toX(kg) * width < end &&
        (!seen || Math.abs(toX(kg) - seen.x) * width > 3.5 * rem)
      )
        write(`${kg} kg`, toX(kg) * width, foot, { align: 'center' });
    if (!isNarrow && (!seen || seen.x * width < end))
      write(`${MAX_KG} kg o más`, width, foot, { align: 'right' });

    const radius = Math.max(0.0075 * width, 0.36 * rem);
    const paintDots = (isFront: boolean) => {
      dots.forEach((dot, index) => {
        const shine = glow[index] as number;
        if (shine > 0.6 !== isFront) return;
        const x = left(dot);
        const y = top(dot);
        let size = 1.3 + dot.size * radius;
        if (lens > 0.01 && pointer) {
          const away = Math.hypot(x - pointer.x, y - pointer.y) / LENS;
          if (away < 1) size *= 1 + lens * 0.9 * (1 - away) ** 2;
        }
        context.globalAlpha = opacity(shine);
        context.beginPath();
        context.arc(x, y, size, 0, 7);
        context.fill();
      });
      context.globalAlpha = 1;
    };
    context.fillStyle = ink;
    paintDots(false);

    // Los límites de los carnets van entre las motos de fondo y las que se destacan.
    for (const { name, cv, kg, note } of LICENCE_LIMITS) {
      const y = toY(cv) * height;
      line(
        [
          [0, height],
          [toX(kg) * width, y],
          [width, y],
        ],
        ink,
        1.25,
      );
      if (isFree(cv))
        write(`${Math.round(cv)} CV`, width + 0.5 * rem, y, {
          color: ink,
          weight: 600,
        });
      write(
        isNarrow ? `Carnet ${name}` : limitOf(name, note),
        width,
        y - 0.65 * rem,
        { color: ink, weight: 600, align: 'right', over: true },
      );
    }
    const [limit] = LICENCE_LIMITS;
    // En una ficha, ahí van los nombres de las parecidas.
    if (limit && !isNarrow && !own) {
      const x = toX(limit.kg) * width;
      const y = height - toY(limit.cv) * height;
      context.save();
      context.translate(x * 0.4, height - y * 0.4);
      context.rotate(-Math.atan2(y, x));
      write(`${formatNumber(limit.perKg)} kW por kilo`, 0, -0.65 * rem, {
        color: ink,
        align: 'center',
        over: true,
      });
      context.restore();
    }
    context.fillStyle = ink;
    paintDots(true);

    const drawZone = () => {
      if (!zone) return;
      const [fromKg = 0, toKg] = zone.peso;
      const [fromCv = 0, toCv] = zone.potencia;
      const x = toX(fromKg) * width;
      const y = toCv === undefined ? 0 : toY(toCv) * height;
      const right = toKg === undefined ? width : toX(toKg) * width;
      context.strokeStyle = ink;
      context.lineWidth = 2;
      context.strokeRect(x, y, right - x, toY(fromCv) * height - y);
      write(count(dots.filter(isCounted).length), x, y - 0.75 * rem, {
        color: ink,
        weight: 600,
        over: true,
      });
    };

    const mark = (dot: Dot, size: number, color: string) => {
      context.beginPath();
      context.arc(left(dot), top(dot), size, 0, 7);
      context.fillStyle = color;
      context.strokeStyle = paper;
      context.lineWidth = 5;
      context.stroke();
      context.fill();
    };
    // Una moto de fuera de la zona no se señala, porque parecería que cuenta.
    if (seen && isCounted(seen)) {
      const x = left(seen);
      const y = top(seen);
      const paint = paintOf(seen.bike);
      line(
        [
          [x, height],
          [x, y],
          [width, y],
        ],
        paint,
        1.5,
      );
      if (seen !== own) mark(seen, 9, paint);
      /** Cifra de la moto en el eje, encima de las del eje. */
      const tag = (text: string, x: number, y: number, isCentred: boolean) => {
        context.font = `600 ${letter}px ${font}`;
        const wide = context.measureText(text).width + 0.75 * rem;
        const start = isCentred
          ? Math.min(width - wide, Math.max(0, x - wide / 2))
          : x;
        context.fillStyle = paint;
        context.fillRect(start, y - 0.75 * rem, wide, 1.5 * rem);
        write(text, start + 0.375 * rem, y, { color: paper, weight: 600 });
      };
      tag(`${formatNumber(seen.kg)} kg`, x, foot, true);
      tag(`${seen.cv} CV`, width, y, false);
    }

    if (own) mark(own, 9, paintOf(own.bike));
    named.forEach((dot, index) => {
      const y = labels.rows[index];
      if (y !== undefined) {
        const isRight = labels.align === 'left';
        line(
          [
            [left(dot), top(dot)],
            [labels.x + (isRight ? -0.375 : 0.375) * rem, y],
          ],
          ink,
          1,
        );
        write(fullName(dot.bike), labels.x, y, {
          color: ink,
          align: labels.align,
          over: true,
        });
      }
      mark(dot, 5, ink);
    });
    if (own && labels.here.isAway)
      line(
        [
          [left(own), top(own)],
          [labels.here.x, labels.here.y],
        ],
        ink,
        1,
      );
    // Encima de las líneas de los nombres, que pueden pasar por debajo.
    if (own)
      write(HERE, labels.here.x, labels.here.y, {
        color: ink,
        weight: 600,
        align: labels.here.align,
        over: true,
      });
    drawZone();
  };

  /** Acerca el brillo de cada punto al que le toca, hasta que todos llegan. */
  const advance = () => {
    const isQuiet = !lit && !family && !zone;
    let isMoving = false;
    const pull = still.matches ? 1 : 0.24;
    dots.forEach((dot, index) => {
      const goal = isQuiet
        ? hovered
          ? dot.type === hovered
            ? 0.95
            : 0.22
          : calm
        : isCounted(dot)
          ? 1
          : 0;
      const now = glow[index] as number;
      if (Math.abs(goal - now) < 0.01) return;
      glow[index] = now + (goal - now) * pull;
      isMoving = true;
    });
    const wide = pointer && !still.matches ? 1 : 0;
    if (Math.abs(wide - lens) > 0.01) {
      lens += (wide - lens) * pull;
      isMoving = true;
    }
    draw();
    frame = isMoving ? requestAnimationFrame(advance) : 0;
  };
  const refresh = () => {
    frame ||= requestAnimationFrame(advance);
  };

  const probe = document.createElement('i');
  probe.hidden = true;
  root.append(probe);
  /** Color de la carrocería, que depende de la clase. */
  const paintOf = (bike: IndexedBike) => {
    probe.className = `tone-${toneOf(bike)}`;
    return getComputedStyle(probe).getPropertyValue('--paint');
  };

  const drawFamilies = () => {
    for (const button of families) {
      const small = button.querySelector('canvas') as HTMLCanvasElement;
      const brush = small.getContext('2d') as CanvasRenderingContext2D;
      const scale = Math.min(3, devicePixelRatio);
      small.width = small.clientWidth * scale;
      small.height = small.clientHeight * scale;
      brush.fillStyle = getComputedStyle(root).color;
      for (const isOwn of [false, true]) {
        const size = (isOwn ? 1.6 : 1) * scale;
        brush.globalAlpha = isOwn ? 0.75 : 0.1;
        for (const { x, y, type } of dots)
          if ((type === button.dataset.family) === isOwn)
            brush.fillRect(
              x * (small.width - size),
              y * (small.height - size),
              size,
              size,
            );
      }
    }
  };
  /**
   * Las parecidas están muy juntas, y sus nombres van en una columna, cada uno unido a su punto. No
   * pisan la línea de esta moto ni las de los carnets.
   */
  const arrange = () => {
    if (!own) return;
    const x = own.x * width;
    const y = own.y * height;
    const points = named.map((dot) => [dot.x * width, dot.y * height] as const);
    const wide = (text: string, weight: number) => {
      context.font = `${weight} ${0.8125 * rem}px ${look.font}`;
      return context.measureText(text).width;
    };
    const cloud = dots.map((dot) => [dot.x * width, dot.y * height] as const);
    const half = 0.7 * rem;
    /** Tramo inclinado de cada carnet: hasta dónde llega y cuánto sube. */
    const slopes = LICENCE_LIMITS.map(({ kg, cv }) => {
      const bend = toX(kg) * width;
      return [bend, ((1 - toY(cv)) * height) / bend] as const;
    });
    /** Si un texto de esa anchura y altura pisa la parte inclinada de un carnet. */
    const meetsSlope = (from: number, to: number, row: number) =>
      slopes.some(
        ([bend, rise]) =>
          from < bend &&
          height - Math.min(to, bend) * rise < row + half &&
          height - from * rise > row - half,
      );
    const mine = wide(HERE, 600);
    const start = x - rem - mine;
    // A la izquierda no se escribe si no cabe o si tapa a una parecida, y entonces va encima.
    const isClear =
      start > 0 &&
      points.every(
        ([px, py]) =>
          px < start - 0.5 * rem || px > x || Math.abs(py - y) > rem,
      );
    const here = isClear
      ? { x: x - rem, y, align: 'right' as const }
      : {
          x: Math.min(width - mine / 2, Math.max(mine / 2, x)),
          y:
            Math.min(
              y,
              ...points.flatMap(([px, py]) =>
                Math.abs(px - x) < mine / 2 + 0.5 * rem ? py : [],
              ),
            ) -
            1.25 * rem,
          align: 'center' as const,
        };
    labels = { ...labels, here: { ...here, isAway: false }, rows: [] };
    if (width < NARROW * rem) {
      // En un móvil la nube llega casi a los lados. El rótulo busca el hueco más cercano y se une a su
      // punto. Las parecidas no se nombran, porque ya salen debajo del mapa.
      let least = Infinity;
      for (let row = half; row < height - half; row += 0.5 * rem)
        for (let from = 0; from + mine <= width; from += 0.5 * rem) {
          const to = from + mine;
          const isTaken =
            meetsSlope(from, to, row) ||
            (Math.abs(row - y) < half && to > x - 0.75 * rem) ||
            (row > y - rem && from < x + 3 && to > x - 3) ||
            LICENCE_LIMITS.some(({ name, kg, cv }) => {
              const line = toY(cv) * height;
              const isNamed = to > width - wide(`Carnet ${name}`, 600) - rem;
              return (
                to > toX(kg) * width &&
                row > line - half - (isNamed ? 1.3 * rem : 0) &&
                row < line + half
              );
            }) ||
            points.some(
              ([px, py]) =>
                px > from - half && px < to + half && Math.abs(py - row) < rem,
            );
          if (isTaken) continue;
          const reach = Math.hypot(
            x - Math.min(to, Math.max(from, x)),
            y - row,
          );
          let cost = reach / rem;
          // Contar los puntos es lo que más tarda, y a la mayoría de los sitios no les hace falta.
          if (cost >= least) continue;
          for (const [px, py] of cloud)
            if (px > from - 2 && px < to + 2 && Math.abs(py - row) < half)
              cost += 1;
          if (cost >= least) continue;
          least = cost;
          labels.here = {
            x: from + mine / 2,
            y: row,
            align: 'center',
            isAway: reach > 1.5 * rem,
          };
        }
      return;
    }
    if (!named.length) return;
    const longest = Math.max(
      ...named.map(({ bike }) => wide(fullName(bike), 400)),
    );
    const middle = isClear ? here.x - mine / 2 : here.x;
    /** Si la línea entre un nombre y su punto pasa por «Estás aquí». */
    const crossesHere = (
      [ax, ay]: readonly [number, number],
      [bx, by]: readonly [number, number],
    ) =>
      [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].some(
        (part) =>
          Math.abs(ax + (bx - ax) * part - middle) < mine / 2 + 3 &&
          Math.abs(ay + (by - ay) * part - here.y) < half,
      );
    let least = Infinity;
    // De todas las columnas y alturas posibles, se elige la que menos puntos tapa sin alejarse demasiado.
    for (let from = 0; from + longest <= width; from += 1.5 * rem) {
      const to = from + longest;
      const isRight = from > Math.max(...points.map(([px]) => px), x) + rem;
      if (!isRight && to > Math.min(...points.map(([px]) => px), x) - rem)
        continue;
      const taken: [number, number][] = [
        [y, y],
        [here.y, here.y],
        // Encima de cada línea, a la derecha, va el nombre del carnet.
        ...LICENCE_LIMITS.map(({ name, note, cv }): [number, number] => {
          const line = toY(cv) * height;
          const isUnder = to > width - wide(limitOf(name, note), 600) - rem;
          return [isUnder ? line - 1.25 * rem : line, line];
        }),
      ];
      const edge = isRight ? from : to;
      const under = cloud.filter(([px]) => px > from - 3 && px < to + 3);
      for (let lift = -4; lift <= 16; lift += 2) {
        const rows = spread(
          points.map(([, py]) => py - lift * rem),
          taken,
          2 * half,
          height,
        );
        let cost = 0;
        points.forEach(([px, py], index) => {
          const row = rows[index] as number;
          cost += (Math.abs(edge - px) + 1.5 * Math.abs(row - py)) / rem;
          if (crossesHere([px, py], [edge, row])) cost += 30;
          if (meetsSlope(from, to, row)) cost += 60;
          for (const [, dotY] of under)
            if (Math.abs(dotY - row) < half) cost += 1;
        });
        if (cost >= least) continue;
        least = cost;
        labels = {
          ...labels,
          x: edge,
          align: isRight ? 'left' : 'right',
          rows,
        };
      }
    }
  };
  const resize = () => {
    rem = Number.parseFloat(
      getComputedStyle(document.documentElement).fontSize,
    );
    const styles = getComputedStyle(root);
    look = {
      ink: styles.color,
      paper: getComputedStyle(document.body).backgroundColor,
      rule: styles.getPropertyValue('--color-border'),
      muted: styles.getPropertyValue('--color-muted-foreground'),
      font: styles.fontFamily,
    };
    const scale = Math.min(3, devicePixelRatio);
    canvas.width = Math.round(plot.clientWidth * scale);
    canvas.height = Math.round(plot.clientHeight * scale);
    width = plot.clientWidth - RIGHT * rem;
    height = plot.clientHeight - (BOTTOM + TOP) * rem;
    drawFamilies();
    arrange();
    // Al cambiar de tamaño el lienzo se borra, y esperar al siguiente cuadro lo haría parpadear.
    draw();
  };

  let photo = 0;
  const see = (dot: Dot | undefined, isSpoken = false) => {
    if (!dot || (dot === seen && !isSpoken)) return;
    seen = dot;
    // En una ficha, la moto de la página ya se ve arriba.
    root.toggleAttribute('data-own', dot === own);
    const { bike, kg, cv } = dot;
    const { cutout } = bike.photo ?? {};
    tile.className = `tile tone-${toneOf(bike)}`;
    find('.seen .bare').textContent = bike.photo ? '' : `${cv} CV`;
    // La foto anterior no se queda al lado del nombre nuevo. Al pasar deprisa no se descarga ninguna.
    image.hidden = true;
    clearTimeout(photo);
    if (bike.photo)
      photo = window.setTimeout(() => {
        image.toggleAttribute('width', false);
        image.toggleAttribute('height', false);
        if (cutout) {
          image.width = cutout[0];
          image.height = cutout[1];
          shadow.setAttribute('viewBox', `0 0 ${cutout[0]} ${cutout[1]}`);
          shadowOf(cutout).forEach((pool, index) => {
            for (const [name, value] of Object.entries(pool))
              shadow.children[index]?.setAttribute(name, String(value));
          });
        }
        image.src = `${base}${pictureOf(bike)}`;
        image.decode().then(
          () => {
            if (seen === dot) image.hidden = false;
          },
          () => {},
        );
      }, 50);
    const credit = find<HTMLDetailsElement>('.seen .credit');
    credit.hidden = !bike.photo;
    credit.open = false;
    if (bike.photo)
      find('.seen .credit p').textContent =
        `Foto: ${photoAuthor(bike.photo.author)}, ${describeLicense(bike.photo.license).name}. ${photoNotes(bike.photo)}`;
    link.href = `${base}motos/${bike.id}/`;
    link.textContent = fullName(bike);
    const kind = dot.type && choiceOf('tipo').name(dot.type);
    find('.seen .years').textContent = [kind, yearRange(bike)]
      .filter(Boolean)
      .join(', ');
    const same = dots.filter((one) => one.kg === kg && one.cv === cv).length;
    find('.seen .numbers').textContent =
      `${formatNumber(kg / cv)} kg por caballo${same > 1 ? `. Hay ${same - 1} más con las mismas cifras` : ''}.`;
    if (isSpoken)
      status.textContent = `${fullName(bike)}, ${yearRange(bike)}: ${formatNumber(kg)} kg y ${cv} CV`;
    refresh();
  };

  /** Filtros del catálogo que dejan las motos de la zona. */
  const filtersOf = ({ peso, potencia }: Zone): Filters => ({
    ...(family && { tipo: [family] }),
    ...(peso.some(Number) && { peso }),
    ...(potencia.some(Number) && { potencia }),
  });
  const inputs = [...form.querySelectorAll('input')];
  // Los campos vacíos dicen hasta dónde llega el mapa.
  const ends = [dots.map(({ kg }) => kg), dots.map(({ cv }) => cv)].flatMap(
    (values) => [Math.min(...values), Math.max(...values)],
  );
  inputs.forEach((input, index) => {
    input.placeholder = String(ends[index]);
  });
  const showZone = (next: Zone | undefined, isTyped = false) => {
    if (zone && !next) status.textContent = '';
    zone = next;
    const limits = zone ? [...zone.peso, ...zone.potencia] : [];
    if (!isTyped)
      inputs.forEach((input, index) => {
        input.value = String(limits[index] ?? '');
      });
    find('.zone .act').hidden = !zone;
    if (zone) {
      const found = dots.filter(isCounted).length;
      go.href = `${base}catalogo/?${writeFilters(filtersOf(zone))}`;
      go.textContent = found === 1 ? 'Ver la moto' : `Ver las ${count(found)}`;
      go.toggleAttribute('hidden', !found);
      status.textContent = `${count(found)} en la zona`;
    }
    refresh();
  };
  const choose = (type: string | undefined) => {
    family = type;
    hovered = undefined;
    for (const button of families)
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.family === family),
      );
    showZone(zone);
    if (seen && !isChosen(seen)) see(chosen()[0]);
  };

  const place = ({ clientX, clientY }: PointerEvent) => {
    const { left, top } = canvas.getBoundingClientRect();
    return { x: clientX - left, y: clientY - top - TOP * rem };
  };
  const share = ({ x, y }: { x: number; y: number }) => ({
    x: x / width,
    y: y / height,
  });
  const under = ({ x, y }: { x: number; y: number }) =>
    nearest(chosen(), x / width, y / height, width, height);
  const away = (dot: Dot | undefined, { x, y }: { x: number; y: number }) =>
    dot ? Math.hypot(dot.x * width - x, dot.y * height - y) : Infinity;
  let start: { x: number; y: number } | undefined;
  let isDragging = false;
  let dwell = 0;
  const listen = <K extends keyof HTMLElementEventMap>(
    target: HTMLElement,
    type: K,
    listener: (event: HTMLElementEventMap[K]) => void,
  ) => target.addEventListener(type, listener, { signal });

  listen(plot, 'pointermove', (event) => {
    const at = place(event);
    pointer = at;
    if (start && event.pointerType !== 'touch') {
      isDragging ||= Math.hypot(at.x - start.x, at.y - start.y) > SLACK;
      if (isDragging) return showZone(zoneBetween(share(start), share(at)));
    }
    const dot = under(at);
    const isClose = away(dot, at) < REACH;
    plot.style.cursor = isClose ? 'pointer' : 'crosshair';
    if (isClose || event.pointerType === 'touch') see(dot);
    const type = isClose ? dot?.type : undefined;
    clearTimeout(dwell);
    if (type !== hovered)
      dwell = window.setTimeout(() => {
        hovered = type;
        refresh();
      }, DWELL);
    refresh();
  });
  listen(plot, 'pointerdown', (event) => {
    if (event.button) return;
    start = place(event);
    if (event.pointerType === 'touch') return see(under(start));
    // Así se puede soltar fuera del mapa.
    plot.setPointerCapture(event.pointerId);
  });
  listen(plot, 'pointerup', (event) => {
    const at = place(event);
    const dot = under(at);
    if (start && !isDragging && event.pointerType !== 'touch') {
      if (away(dot, at) < REACH) {
        see(dot);
        link.click();
      } else if (zone) showZone(undefined);
    }
    if (isDragging) see(dots.find(isCounted));
    start = undefined;
    isDragging = false;
  });
  const leave = () => {
    clearTimeout(dwell);
    pointer = hovered = undefined;
    refresh();
  };
  listen(plot, 'pointerleave', leave);
  listen(plot, 'pointercancel', () => {
    start = undefined;
    isDragging = false;
    leave();
  });
  listen(plot, 'keydown', (event) => {
    // Alt con una flecha es volver atrás en el navegador.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const arrow = ARROWS[event.key];
    if (arrow && seen) {
      event.preventDefault();
      see(step(dots.filter(isCounted), seen, arrow, width, height), true);
    } else if (event.key === 'Enter') link.click();
    else if (event.key === 'Escape') {
      showZone(undefined);
      choose(undefined);
    }
  });
  listen(form, 'input', () => {
    const limit = (index: number) => Number(inputs[index]?.value) || undefined;
    const next: Zone = {
      peso: inOrder([limit(0), limit(1)]),
      potencia: inOrder([limit(2), limit(3)]),
    };
    showZone(
      [...next.peso, ...next.potencia].some(Boolean) ? next : undefined,
      true,
    );
  });
  listen(form, 'submit', (event) => {
    event.preventDefault();
    if (zone) go.click();
  });
  listen(form, 'reset', () => {
    showZone(undefined);
    // El botón desaparece, y sin esto el foco se perdería.
    plot.focus({ preventScroll: true });
  });
  listen(go, 'click', (event) => {
    if (!onZone || !zone) return;
    event.preventDefault();
    const picked = filtersOf(zone);
    showZone(undefined);
    onZone(picked);
  });
  listen(find('.around'), 'click', () => {
    if (seen) showZone(zoneAround(seen));
  });
  for (const button of families)
    listen(button, 'click', () =>
      choose(
        button.dataset.family === family ? undefined : button.dataset.family,
      ),
    );

  const watcher = new ResizeObserver(resize);
  watcher.observe(plot);
  resize();
  // Al abrir se enseña la moto de la página o, si no hay, la más matriculada con color en la carrocería.
  see(
    own ??
      dots.find(({ bike }) => typeof bike.photo?.cutout?.[6] === 'number') ??
      dots[0],
  );
  root.setAttribute('data-ready', '');
  // Los rótulos se colocan según lo que ocupan, que cambia con la letra.
  document.fonts?.ready.then(() => signal.aborted || resize());

  return {
    light: (next) => {
      lit = next && new Set(next.map(({ id }) => id));
      if (seen && !isChosen(seen)) see(chosen()[0]);
      showZone(zone);
    },
    close: () => {
      controller.abort();
      watcher.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(photo);
      clearTimeout(dwell);
      probe.remove();
      root.removeAttribute('data-ready');
    },
  };
}
