import { describe, expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import {
  choiceOf,
  describeLimits,
  describeUnknown,
  type Filters,
  RANGES,
  readFilters,
  select,
  writeFilters,
} from './filters';

const bike = (id: string, rest: Partial<IndexedBike> = {}): IndexedBike => ({
  id,
  brand: 'Yamaha',
  model: id,
  yearFrom: 2014,
  yearTo: 2020,
  fuel: 'gasoline',
  specs: {},
  ...rest,
});
const ids = (catalog: IndexedBike[], filters: Filters) =>
  select(catalog, filters).bikes.map(({ id }) => id);
const read = (search: string) => readFilters(new URLSearchParams(search));

it('descarta lo que no es un filtro, aunque sea un nombre propio de los objetos', () => {
  expect(read('constructor=1&valueOf=5-6&toString=1&nada=2')).toEqual({});
});

// Si se leyera la propiedad heredada, el nombre sería una función y la página se quedaría en blanco.
it('una opción que se llama como una propiedad de los objetos se escribe tal cual', () => {
  expect(choiceOf('tipo').name('constructor')).toBe('Constructor');
  expect(choiceOf('energia').name('toString')).toBe('ToString');
  expect(choiceOf('carnet').name('valueOf')).toBe('valueOf');
});

describe('seleccionar motos', () => {
  const catalog = [
    bike('naked-73', { category: 'naked', specs: { powerKw: 54 } }),
    bike('naked-125', { category: 'naked', specs: { powerKw: 92 } }),
    bike('trail-73', { category: 'adventure', specs: { powerKw: 54 } }),
    bike('naked-sin-dato', { category: 'naked' }),
  ];

  it('exige todos los filtros, y dentro de uno basta con una opción', () => {
    expect(
      ids(catalog, { tipo: ['naked'], potencia: [undefined, 100] }),
    ).toEqual(['naked-73']);
    expect(ids(catalog, { tipo: ['naked', 'adventure'] })).toHaveLength(4);
  });

  // El usuario piensa en caballos. Si se comparasen los kilovatios, saldrían otras motos.
  it('el límite incluye la moto que tiene justo esa potencia en CV', () => {
    expect(ids(catalog, { potencia: [73, 73] })).toEqual([
      'naked-73',
      'trail-73',
    ]);
  });

  it('descarta la que no tiene el dato, pero la cuenta aparte', () => {
    const { bikes, unknown } = select(catalog, { potencia: [50, undefined] });
    expect(bikes).toHaveLength(3);
    expect(unknown).toBe(1);
  });

  // Sin saber qué dato falta no se puede decidir si merece la pena quitar ese filtro.
  it('nombra el dato que falta en más motos', () => {
    const catalog = [
      bike('a', { specs: { powerKw: 54 } }),
      bike('b', { specs: { powerKw: 54 } }),
      bike('c'),
      // Esta no encajaría aunque se conociera su asiento.
      bike('d', { specs: { powerKw: 200 } }),
    ];
    const potencia: Filters = { potencia: [undefined, 100] };
    expect(describeUnknown(select(catalog, potencia))).toBe(
      'A otra le falta el dato de potencia.',
    );
    expect(
      describeUnknown(
        select(catalog, { ...potencia, asiento: [undefined, 800] }),
      ),
    ).toBe(
      'A otras 3 les falta algún dato, sobre todo el de altura del asiento.',
    );
  });

  // Si se contase, el aviso prometería motos que no saldrían ni con el dato.
  it('no cuenta entre las que les falta el dato la que ya incumple otro filtro', () => {
    const bikes = [
      bike('scooter-sin-dato', { category: 'scooter' }),
      bike('naked-sin-dato', { category: 'naked' }),
    ];
    const filters: Filters = { tipo: ['naked'], potencia: [50, undefined] };
    expect(select(bikes, filters).unknown).toBe(1);
  });

  // Las eléctricas no tienen cilindrada, y el aviso no debe contarla como un dato que falta.
  it('a una eléctrica no le falta lo que solo tienen las de gasolina', () => {
    const bikes = [bike('electrica', { fuel: 'electric' }), bike('gasolina')];
    const asked: Filters[] = [
      { cilindrada: [125, undefined] },
      { consumo: [undefined, 4] },
      { cilindros: ['2'] },
      { disposicion: ['v'] },
    ];
    for (const filters of asked) expect(select(bikes, filters).unknown).toBe(1);
    expect(select(bikes, { peso: [undefined, 200] }).unknown).toBe(2);
  });

  // Sin esas motos no se vería cuántas hay al otro lado del límite que se está moviendo.
  it('el dibujo de un dato conserva las motos que descarta su propio filtro', () => {
    const { facets } = select(catalog, { potencia: [100, undefined] });
    expect(facets.ranges.potencia.reduce((sum, count) => sum + count)).toBe(3);
  });

  it('una moto a la venta de 2014 a 2020 aparece al buscar las de 2017', () => {
    expect(ids(catalog, { anos: [2017, 2017] })).toHaveLength(4);
    expect(ids(catalog, { anos: [2021, undefined] })).toEqual([]);
  });

  // El número que hay junto a cada opción debe coincidir con las motos que salen al marcarla.
  it('cada recuento es lo que quedaría al elegir esa opción', () => {
    const filters: Filters = { tipo: ['naked'], potencia: [undefined, 100] };
    const { facets } = select(catalog, filters);
    for (const [type, count] of Object.entries(facets.choices.tipo))
      expect(ids(catalog, { ...filters, tipo: [type] })).toHaveLength(count);
    expect(facets.choices.tipo).toEqual({ naked: 1, adventure: 1 });
  });

  // Si solo contase el primer año, al elegir 2017 saldrían motos que el dibujo no enseña.
  it('una moto se dibuja en todos los años en que estuvo a la venta', () => {
    const { min, max } = RANGES.anos;
    const { facets } = select([bike('mt-07')], {});
    const bars = facets.ranges.anos;
    const width = (max - min + 1) / bars.length;
    const drawn = bars.flatMap((count, index) =>
      count ? Math.floor(min + index * width) : [],
    );
    expect(drawn[0]).toBeGreaterThanOrEqual(2013);
    expect(drawn).toContain(2017);
    expect(drawn.at(-1)).toBeLessThanOrEqual(2020);
    expect(drawn.length).toBeGreaterThan(4);
    expect(new Set(bars)).toEqual(new Set([0, 1]));
  });

  it('lo que pasa del límite del control se dibuja en el último tramo', () => {
    const { facets } = select([bike('h2r', { specs: { powerKw: 240 } })], {});
    expect(facets.ranges.potencia.at(-1)).toBe(1);
  });
});

describe('filtros en la dirección', () => {
  it('lo escrito se vuelve a leer igual', () => {
    const filters: Filters = {
      marca: ['Harley-Davidson', 'SWM'],
      potencia: [50, undefined],
      peso: [undefined, 200],
      consumo: [2.5, 4],
    };
    expect(read(writeFilters(filters))).toEqual(filters);
  });

  // Un enlace escrito a mano puede llevarlos así, y sin intercambiarlos no saldría ninguna moto.
  it('unos límites al revés son el intervalo entre los dos', () => {
    expect(read('potencia=100-50&peso=0-200')).toEqual({
      potencia: [50, 100],
      peso: [0, 200],
    });
  });

  it('ignora lo que no es un filtro o no es un número', () => {
    expect(read('utm=x&potencia=abc&tipo=&peso=-')).toEqual({});
  });
});

it('describe los intervalos como se dicen', () => {
  expect(describeLimits('potencia', [50, undefined])).toBe('desde 50 CV');
  expect(describeLimits('precio', [undefined, 10_000])).toBe('hasta 10.000 €');
  expect(describeLimits('peso', [150, 200])).toBe('de 150 a 200 kg');
  // Un año no lleva punto de millar ni unidad.
  expect(describeLimits('anos', [2015, 2015])).toBe('2015');
});
