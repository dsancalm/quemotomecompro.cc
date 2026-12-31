import type { IndexedBike } from './schema';

const PUBLIC_DOMAIN: Record<string, string> = {
  'CC0-1.0': 'zero/1.0',
  'PDM-1.0': 'mark/1.0',
};

/** Nombre y texto de la licencia. CC BY exige enlazarlo junto al autor. */
export function describeLicense(license: string): {
  name: string;
  url?: string;
} {
  const domain = PUBLIC_DOMAIN[license];
  if (domain)
    return {
      name: 'dominio público',
      url: `https://creativecommons.org/publicdomain/${domain}/`,
    };
  const [, kind = '', version = '', country] =
    license.match(/^CC-(BY(?:-SA)?)-(\d\.\d)(?:-([A-Z]+))?$/) ?? [];
  if (!kind) return { name: license };
  const path = [kind, version, country].filter(Boolean).join('/').toLowerCase();
  return {
    name: ['CC', kind, version, country].filter(Boolean).join(' '),
    url: `https://creativecommons.org/licenses/${path}/`,
  };
}

/** Lo que acompaña al autor: CC BY pide decir qué se ha cambiado, y la foto puede no ser de esa moto. */
export const photoNotes = ({
  cutout,
  isShared,
}: NonNullable<IndexedBike['photo']>) =>
  `Adaptada: tamaño, matrículas${cutout ? ', fondo y retoques' : ''}.${isShared ? ' Puede ser de otra generación o versión.' : ''}`;
