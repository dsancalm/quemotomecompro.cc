export const MAX_COMPARED = 4;

/** Dirección de una comparativa. */
export const versusUrl = (baseUrl: string, ids: string[]) =>
  `${baseUrl}comparar/?${new URLSearchParams(ids.map((id) => ['id', id]))}`;
