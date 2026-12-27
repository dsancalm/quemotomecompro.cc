import { get } from '../http.ts';
import type { Vehicle } from '../observations.ts';

const VEHICLES = 'https://opendata.rdw.nl/resource/m9d7-ebf2.json';
const FUELS = 'https://opendata.rdw.nl/resource/8ys7-d773.json';
const PAGE = 50_000;
/** Las matrículas se incluyen en la URL. Con 500, esta ocupa unos 6 KB. */
const PLATES_PER_QUERY = 500;

type Row = Partial<Record<string, string>>;

async function query(url: string, params: Record<string, string>) {
  const search = new URLSearchParams(
    Object.entries(params).map(([name, value]) => [`$${name}`, value]),
  );
  return (await (await get(`${url}?${search}`)).json()) as Row[];
}

const number = (value: string | undefined) => Number(value) || 0;

const isElectric = (fuel: Row) =>
  fuel.brandstof_omschrijving === 'Elektriciteit';

function toVehicle(vehicle: Row, fuel: Row = {}): Vehicle {
  return {
    brand: vehicle.merk ?? '',
    model: vehicle.handelsbenaming ?? '',
    year: number(vehicle.datum_eerste_toelating?.slice(0, 4)),
    displacementCc: number(vehicle.cilinderinhoud),
    cylinders: number(vehicle.aantal_cilinders),
    weightKg: number(vehicle.massa_rijklaar),
    // El registro ofrece esta medida en centímetros.
    wheelbaseMm: number(vehicle.wielbasis) * 10,
    topSpeedKmh: number(vehicle.maximale_constructiesnelheid),
    priceEur: number(vehicle.catalogusprijs),
    // De las eléctricas solo ofrece la potencia continua, que no es la máxima.
    powerKw: number(fuel.nettomaximumvermogen),
    consumptionL100Km: number(fuel.brandstofverbruik_gecombineerd),
    ...(isElectric(fuel) && {
      electric: true,
      rangeKm:
        number(fuel.actieradius) ||
        number(fuel.actie_radius_enkel_elektrisch_wltp),
    }),
  };
}

function fetchFuels(plates: string[]): Promise<Row[]> {
  return query(FUELS, {
    select:
      'kenteken,brandstof_omschrijving,nettomaximumvermogen,brandstofverbruik_gecombineerd,actieradius,actie_radius_enkel_elektrisch_wltp',
    where: `kenteken in('${plates.join("','")}')`,
    limit: String(PAGE),
  });
}

/** Motos cuya primera matriculación, en cualquier país, se produjo ese año. */
export async function fetchYear(year: number): Promise<Vehicle[]> {
  const vehicles = await query(VEHICLES, {
    select:
      'kenteken,merk,handelsbenaming,datum_eerste_toelating,cilinderinhoud,aantal_cilinders,massa_rijklaar,wielbasis,maximale_constructiesnelheid,catalogusprijs',
    where: `voertuigsoort='Motorfiets' and handelsbenaming is not null and datum_eerste_toelating between '${year}0101' and '${year}1231'`,
    limit: String(PAGE),
  });
  if (vehicles.length === PAGE)
    throw new Error(`${year} no cabe en una página de RDW`);

  const fuels = new Map<string | undefined, Row>();
  for (let i = 0; i < vehicles.length; i += PLATES_PER_QUERY) {
    const plates = vehicles
      .slice(i, i + PLATES_PER_QUERY)
      .map((vehicle) => vehicle.kenteken ?? '');
    for (const fuel of await fetchFuels(plates)) {
      // Un híbrido tiene dos filas y no es una moto eléctrica.
      if (isElectric(fuel) && fuels.has(fuel.kenteken)) continue;
      fuels.set(fuel.kenteken, fuel);
    }
  }
  // Si no hay ninguna fila, la tabla ha fallado. Guardar el año borraría los datos existentes.
  if (vehicles.length && !fuels.size)
    throw new Error(`RDW no da datos de motor de ${year}`);
  return vehicles.map((row) => toVehicle(row, fuels.get(row.kenteken)));
}
