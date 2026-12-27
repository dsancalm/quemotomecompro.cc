import { describe, expect, it } from 'vitest';
import { bikeSchema } from '../src/catalog/schema.ts';
import { toBikes } from './bikes.ts';
import { LAST_YEAR, type Observation } from './observations.ts';
import type { Article } from './sources/wikipedia.ts';

const row = (extra: Partial<Observation> = {}): Observation => ({
  brand: 'KAWASAKI',
  model: 'Z900',
  year: 2020,
  units: 100,
  displacementCc: 948,
  powerKw: 92.2,
  ...extra,
});
const article = (extra: Partial<Article> = {}): Article => ({
  language: 'en',
  title: 'Kawasaki Z900',
  brand: 'Kawasaki',
  names: ['Kawasaki Z900'],
  yearFrom: 2017,
  displacementCc: 948,
  specs: { seatHeightMm: 795, powerKw: 1 },
  ...extra,
});
const none = { dgt: [], rdw: [] };

describe('toBikes', () => {
  it('une los dos registros y completa con Wikipedia sin pisar el dato oficial', () => {
    const bikes = toBikes({ dgt: [row()], rdw: [row({ year: 2021 })] }, [
      article(),
    ]);
    expect(bikes).toHaveLength(1);
    expect(bikes[0]).toMatchObject({
      id: 'kawasaki-z900-2020',
      yearFrom: 2020,
      yearTo: 2021,
      registrations: 200,
      specs: { powerKw: 92.2, seatHeightMm: 795 },
    });
    expect(bikes[0]?.sources.map(({ license }) => license)).toEqual([
      'CC-BY-4.0',
      'PDM-1.0',
      'CC-BY-SA-4.0',
    ]);
  });

  it('cita solo las fuentes que aportan algo', () => {
    const [bike] = toBikes({ dgt: [row()], rdw: [] }, []);
    expect(bike?.sources).toHaveLength(1);
  });

  it('no toma datos de un artículo de otra época o de otro motor', () => {
    const others = [
      article({ yearFrom: 1972, yearTo: 1976 }),
      article({ displacementCc: 125 }),
    ];
    const [bike] = toBikes({ dgt: [row()], rdw: [] }, others);
    expect(bike?.specs).not.toHaveProperty('seatHeightMm');
  });

  it('omite un dato imposible y conserva la moto', () => {
    const [bike] = toBikes({ dgt: [row({ weightKg: 9999 })], rdw: [] }, []);
    expect(bike?.specs).toEqual({ displacementCc: 948, powerKw: 92.2 });
  });

  it('descarta marcas desconocidas y denominaciones casi únicas', () => {
    const rows = [
      row({ brand: 'EIGENBOUW' }),
      row({ model: 'PROTOTIPO RARO', units: 2 }),
    ];
    expect(toBikes({ dgt: rows, rdw: [] }, [])).toEqual([]);
  });

  // Dos matriculaciones pueden deberse a una errata. A partir de tres se acepta el modelo, aunque
  // sea raro.
  it('de un modelo conocido pide al menos tres matriculaciones', () => {
    const count = (units: number) =>
      toBikes({ dgt: [row({ units })], rdw: [] }, []).length;
    expect([count(2), count(3)]).toEqual([0, 1]);
  });

  // Hasta 2004, el registro neerlandés mezcla el peso en seco con el peso en orden de marcha.
  it('en las antiguas, el peso de Wikipedia manda sobre el del registro', () => {
    const weightIn = (year: number) =>
      toBikes({ dgt: [], rdw: [row({ year, weightKg: 200 })] }, [
        article({ yearFrom: year, specs: { weightKg: 215 } }),
      ])[0]?.specs.weightKg;
    expect([weightIn(2004), weightIn(2005)]).toEqual([215, 200]);
  });

  it('incluye motos que no llegaron a España ni a Países Bajos', () => {
    const indian = article({
      title: 'Bajaj Pulsar',
      brand: 'Bajaj',
      names: ['Bajaj Pulsar'],
      yearFrom: 2001,
      displacementCc: 149,
    });
    const [bike] = toBikes(none, [indian]);
    expect(bike).toMatchObject({
      brand: 'Bajaj',
      yearFrom: 2001,
      yearTo: LAST_YEAR,
    });
    expect(bike).not.toHaveProperty('registrations');
  });

  it('no repite como moto un artículo ya cubierto por un registro', () => {
    expect(toBikes({ dgt: [row()], rdw: [] }, [article()])).toHaveLength(1);
  });

  it('deja fuera una moto anunciada que aún no se fabrica', () => {
    const next = article({ yearFrom: LAST_YEAR + 1 });
    expect(toBikes(none, [next])).toEqual([]);
  });

  it('deja fuera lo que se dejó de fabricar antes de 1990', () => {
    expect(toBikes(none, [article({ yearFrom: 1972, yearTo: 1976 })])).toEqual(
      [],
    );
  });

  it('da páginas distintas al mismo nombre con otro motor', () => {
    const rows = [row({ displacementCc: 125 }), row({ displacementCc: 300 })];
    const ids = toBikes({ dgt: rows, rdw: [] }, []).map(({ id }) => id);
    expect(new Set(ids).size).toBe(2);
  });

  it('todo lo que genera cumple el esquema de la web', () => {
    const bikes = toBikes(
      { dgt: [row(), row({ electric: true })], rdw: [row()] },
      [article()],
    );
    expect(() => bikeSchema.array().parse(bikes)).not.toThrow();
  });

  it('calcula el consumo del CO2 homologado aunque un artículo dé otro', () => {
    const [bike] = toBikes({ dgt: [row({ co2GKm: 132 })], rdw: [] }, [
      article({ specs: { consumptionL100Km: 4 } }),
    ]);
    expect(bike?.specs).toMatchObject({ co2GKm: 132, consumptionL100Km: 5.7 });
  });

  it('quita las erratas que ganarían una comparación', () => {
    const typos = row({ powerKw: 300, topSpeedKmh: 400, priceEur: 501 });
    const [bike] = toBikes({ dgt: [typos], rdw: [] }, []);
    expect(bike?.specs).toEqual({ displacementCc: 948 });
  });

  it('de una eléctrica no publica la potencia continua ni la masa sin baterías ni datos de gasolina', () => {
    const electric = row({
      electric: true,
      cylinders: 1,
      co2GKm: 40,
      weightKg: 98,
    });
    const [bike] = toBikes({ dgt: [electric], rdw: [] }, [
      article({
        yearFrom: 2020,
        specs: { tankL: 10, engineLayout: 'inline', weightKg: 152 },
      }),
    ]);
    expect(bike?.specs).toEqual({ weightKg: 152 });
  });

  it('omite el peso en seco que contradice al oficial', () => {
    const [bike] = toBikes({ dgt: [row({ weightKg: 210 })], rdw: [] }, [
      article({ specs: { dryWeightKg: 230 } }),
    ]);
    expect(bike?.specs).not.toHaveProperty('dryWeightKg');
  });

  it('une el nombre sin cilindrada con el completo: 278 cc se vende como 300', () => {
    const vespa = { brand: 'PIAGGIO', displacementCc: 278 };
    const bikes = toBikes(
      {
        dgt: [
          row({ ...vespa, model: 'VESPA GTS 300' }),
          row({ ...vespa, model: 'VESPA GTS' }),
        ],
        rdw: [],
      },
      [],
    );
    expect(bikes).toMatchObject([
      { brand: 'Vespa', model: 'GTS 300', registrations: 200 },
    ]);
  });

  it('no une un nombre incompleto con una moto de otro motor', () => {
    const vespa = { brand: 'PIAGGIO', model: 'VESPA GTS' };
    const bikes = toBikes(
      {
        dgt: [
          row({ ...vespa, model: 'VESPA GTS 300', displacementCc: 278 }),
          row({ ...vespa, displacementCc: 200 }),
        ],
        rdw: [],
      },
      [],
    );
    expect(bikes.map(({ model }) => model)).toEqual(['GTS 300', 'GTS']);
  });

  it('no une un nombre incompleto con la moto de otra época', () => {
    const vespa = { brand: 'PIAGGIO', displacementCc: 278 };
    const bikes = toBikes(
      {
        dgt: [
          row({ ...vespa, model: 'VESPA GTS 300', year: 2018 }),
          row({ ...vespa, model: 'VESPA GTS', year: 2005 }),
        ],
        rdw: [],
      },
      [],
    );
    expect(bikes).toHaveLength(2);
  });

  it('une el nombre corto con el completo si coinciden año y cilindrada', () => {
    const hornet = { brand: 'HONDA', displacementCc: 599, year: 2005 };
    const bikes = toBikes(
      {
        dgt: [
          row({ ...hornet, model: 'CB600F HORNET' }),
          row({ ...hornet, model: 'HORNET' }),
        ],
        rdw: [],
      },
      [],
    );
    expect(bikes).toHaveLength(1);
    expect(bikes[0]).toMatchObject({ registrations: 200 });
  });

  it('no abre otra ficha para un motor que contradice el nombre', () => {
    const versys = { model: 'VERSYS 650', displacementCc: 649 };
    const bikes = toBikes(
      {
        dgt: [
          row(versys),
          row({ ...versys, displacementCc: 1043, units: 8 }),
          row({ ...versys, displacementCc: 325, units: 8 }),
        ],
        rdw: [],
      },
      [],
    );
    expect(bikes.map(({ specs }) => specs.displacementCc)).toEqual([649]);
  });

  it('una moto rara con la mitad de cilindrada sigue si su nombre no la desmiente', () => {
    const x9 = { brand: 'PIAGGIO', model: 'M23', year: 2001 };
    const bikes = toBikes(
      {
        dgt: [],
        rdw: [
          row({ ...x9, displacementCc: 249, units: 40 }),
          row({ ...x9, displacementCc: 124, units: 8 }),
        ],
      },
      [],
    );
    expect(bikes.map(({ specs }) => specs.displacementCc)).toEqual([249, 124]);
  });

  it('una sola fila mal escrita no arrastra las de otra moto', () => {
    const bob = { brand: 'HARLEY-DAVIDSON', year: 2020 };
    const bikes = toBikes(
      {
        dgt: [
          row({ ...bob, model: 'STREET BOB', displacementCc: 1745 }),
          row({ ...bob, model: 'STREET BOB 114', displacementCc: 1868 }),
          row({
            ...bob,
            model: 'STREET BOB 114',
            displacementCc: 1754,
            units: 1,
          }),
        ],
        rdw: [],
      },
      [],
    );
    const units = bikes.map((b) => [b.model, b.registrations]);
    expect(units).toEqual(
      expect.arrayContaining([
        ['Street Bob', 100],
        ['Street Bob 114', 101],
      ]),
    );
  });

  it('un nombre que junta dos motos no se queda con las de una de ellas', () => {
    const bmw = { brand: 'BMW', year: 1998, displacementCc: 848 };
    const bikes = toBikes(
      {
        dgt: [
          row({ ...bmw, model: 'R 850 R' }),
          row({ ...bmw, model: 'R 850 / R 1100' }),
        ],
        rdw: [],
      },
      [],
    );
    expect(bikes.map(({ model }) => model)).toContain('R 850 R');
  });

  it('deja vacío lo que dos idiomas contradicen', () => {
    const [bike] = toBikes({ dgt: [row()], rdw: [] }, [
      article({ specs: { cooling: 'oil', finalDrive: 'chain' } }),
      article({ language: 'de', specs: { cooling: 'liquid' } }),
    ]);
    expect(bike?.specs).not.toHaveProperty('cooling');
    expect(bike?.specs).toHaveProperty('finalDrive', 'chain');
  });

  it('ni la mayoría vale si otro idioma la contradice', () => {
    const inLanguage = (language: Article['language'], tankL: number) =>
      article({ language, yearFrom: 2020, specs: { tankL } });
    const tankOf = (articles: Article[]) =>
      toBikes({ dgt: [row()], rdw: [] }, articles)[0]?.specs.tankL;
    const two = [inLanguage('en', 17), inLanguage('de', 15)];
    expect(tankOf(two)).toBeUndefined();
    // La ER-5 cambió de asiento y dos de los artículos solo recogían la altura del primero.
    expect(tankOf([...two, inLanguage('fr', 15)])).toBeUndefined();
    // Una diferencia por redondeo no es una contradicción.
    expect(tankOf([inLanguage('en', 17), inLanguage('de', 16.8)])).toBe(17);
    // El dato japonés solo se usa si las demás fuentes no lo incluyen.
    expect(tankOf([inLanguage('en', 17), inLanguage('ja', 15)])).toBe(17);
    expect(tankOf([...two, inLanguage('ja', 15)])).toBeUndefined();
    expect(tankOf([inLanguage('ja', 15)])).toBe(15);
  });

  it('un asiento un centímetro más alto es una contradicción, y no un redondeo', () => {
    const seatOf = (seatHeightMm: number) =>
      toBikes({ dgt: [row()], rdw: [] }, [
        article({ yearFrom: 2020, specs: { seatHeightMm: 845 } }),
        article({ language: 'de', yearFrom: 2020, specs: { seatHeightMm } }),
      ])[0]?.specs.seatHeightMm;
    expect(seatOf(855)).toBeUndefined();
    expect(seatOf(850)).toBe(845);
  });

  it('una R 80 no se queda con el motor de la R 100', () => {
    const bmw = { brand: 'BMW', model: 'R 80 GS', year: 1991 };
    const bikes = toBikes(
      {
        dgt: [],
        rdw: [
          row({ ...bmw, displacementCc: 797 }),
          row({ ...bmw, displacementCc: 980, units: 3 }),
        ],
      },
      [],
    );
    expect(bikes.map(({ specs }) => specs.displacementCc)).toEqual([797]);
  });

  it('un artículo con dos motos da nombre a la de su cilindrada', () => {
    const yamaha = {
      title: 'Yamaha SR400 & SR500',
      brand: 'Yamaha',
      names: ['Yamaha SR400 & SR500'],
      yearFrom: 1990,
      specs: { cooling: 'air' as const },
    };
    const namesOf = (displacementCc: number) =>
      toBikes(none, [article({ ...yamaha, displacementCc })]).map(
        ({ model }) => model,
      );
    expect(namesOf(499)).toEqual(['SR500']);
    expect(namesOf(293)).toEqual([]);
  });

  it('no repite la moto que tiene dos artículos con la misma ficha', () => {
    const karizma = (title: string) =>
      article({ title, brand: 'Hero', names: [title], displacementCc: 223 });
    expect(
      toBikes(none, [
        karizma('Hero Karizma ZMR'),
        karizma('Hero Honda Karizma ZMR'),
      ]),
    ).toHaveLength(1);
    // La cilindrada por sí sola no permite saber si se trata de la misma moto.
    const unknown = (title: string) => ({ ...karizma(title), specs: {} });
    expect(
      toBikes(none, [unknown('Hero Alpha'), unknown('Hero Beta')]),
    ).toHaveLength(2);
  });

  it('no publica una moto sin nombre ni una ficha sin datos', () => {
    const rows = [row({ model: 'N/A' }), row({ model: '---' })];
    const empty = article({ names: ['Bajaj Kub'], brand: 'Bajaj', specs: {} });
    delete empty.displacementCc;
    expect(toBikes({ dgt: rows, rdw: [] }, [empty])).toEqual([]);
  });

  it('reconoce por la ficha técnica una fila sin nombre, salvo que encaje con dos motos', () => {
    const caballero = {
      brand: 'FANTIC MOTOR',
      displacementCc: 449,
      powerKw: 30,
      weightKg: 157,
      wheelbaseMm: 1432,
    };
    const named = row({ ...caballero, model: 'CA50' });
    const nameless = row({ ...caballero, model: '---', year: 2021 });
    const other = row({ ...caballero, model: 'FC 125', displacementCc: 450 });
    const published = (rows: Observation[]) =>
      toBikes({ dgt: rows, rdw: [] }, []).map((bike) => [
        bike.model,
        bike.registrations,
      ]);
    expect(published([named, nameless])).toEqual([['Caballero 500', 200]]);
    expect(published([named, row({ ...nameless, weightKg: 110 })])).toEqual([
      ['Caballero 500', 100],
    ]);
    expect(published([named, other, nameless])).toContainEqual([
      'Caballero 500',
      100,
    ]);
  });

  it('no cuenta dos veces una fila sin nombre que ya reconoce una regla', () => {
    const e300 = {
      brand: 'SEGWAY',
      model: '---',
      fuel: 'electric' as const,
      displacementCc: 0,
      powerKw: 5,
      weightKg: 130,
      wheelbaseMm: 1370,
      year: 2023,
    };
    const [bike] = toBikes({ dgt: [row(e300)], rdw: [] }, []);
    expect(bike).toMatchObject({ model: 'E300SE', registrations: 100 });
  });

  it('la Cota que Honda matricula a su nombre es una Montesa', () => {
    const cota = { model: 'COTA 4RT', displacementCc: 259 };
    const bikes = toBikes(
      {
        dgt: [
          row({ ...cota, brand: 'HONDA' }),
          row({ ...cota, brand: 'MONTESA' }),
        ],
        rdw: [],
      },
      [],
    );
    expect(bikes).toMatchObject([{ brand: 'Montesa', registrations: 200 }]);
  });

  it('no da por fabricada en 2016 una clásica que se rematricula', () => {
    const sherpa = { brand: 'BULTACO', model: 'SHERPA T 350', year: 2016 };
    expect(toBikes({ dgt: [row(sherpa)], rdw: [] }, [])).toEqual([]);
  });

  it('quita el peso de una moto grande anotado con los 75 kg del conductor', () => {
    const streetfighter = { brand: 'DUCATI', model: 'STREETFIGHTER V4' };
    const weights = (extra: number) =>
      toBikes(
        {
          dgt: [
            row({ ...streetfighter, year: 2020, weightKg: 200 }),
            row({ ...streetfighter, year: 2021, weightKg: 200 }),
            row({ ...streetfighter, year: 2022, weightKg: 200 + extra }),
            row({ ...streetfighter, year: 2023, weightKg: 200 + extra }),
          ],
          rdw: [],
        },
        [],
      ).map(({ specs }) => specs.weightKg);
    expect(weights(75)).toEqual([200, undefined]);
    expect(weights(68)).toEqual([200, 268]);
  });
});
