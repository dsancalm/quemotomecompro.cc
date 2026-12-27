/**
 * Dirección de una comparativa. Se incluyen los identificadores porque hay motos que
 * no se pueden distinguir solo por el nombre.
 */
export const versusUrl = (
  baseUrl: string,
  bikes: { id: string; name: string }[],
) =>
  `${baseUrl}?${new URLSearchParams([
    ['q', bikes.map(({ name }) => name).join(' vs ')],
    ...bikes.map(({ id }) => ['id', id]),
  ])}`;
