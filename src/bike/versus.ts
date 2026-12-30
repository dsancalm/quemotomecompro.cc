export const MAX_COMPARED = 4;

/**
 * Dirección de una comparativa. Lleva también los nombres, para que el enlace siga sirviendo si una
 * de las motos cambia de identificador. Del intervalo de años solo se escribe el primero, que es el
 * que el buscador relaciona con la generación.
 */
export const versusUrl = (
  baseUrl: string,
  bikes: { id: string; name: string }[],
) => {
  const names = bikes.map(({ name }) => name.replace(/, (\d{4}).*$/, ' $1'));
  return `${baseUrl}comparar/?${new URLSearchParams([
    // Un solo nombre no es una comparación.
    ...(names.length > 1 ? [['q', names.join(' vs ')]] : []),
    ...bikes.map(({ id }) => ['id', id]),
  ])}`;
};
