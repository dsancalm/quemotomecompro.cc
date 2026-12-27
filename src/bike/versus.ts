/**
 * Dirección de una comparativa. Hay nombres que el texto no distingue: los
 * identificadores sí.
 */
export const versusUrl = (
  baseUrl: string,
  bikes: { id: string; name: string }[],
) =>
  `${baseUrl}?${new URLSearchParams([
    ['q', bikes.map(({ name }) => name).join(' vs ')],
    ...bikes.map(({ id }) => ['id', id]),
  ])}`;
