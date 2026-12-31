const KEY = 'seen';
const KEPT = 5;

/** Identificadores de las últimas motos vistas. */
export function seenIds(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/** Recuerda la moto de esta página, si es una ficha. */
export function remember(path: string) {
  const id = path.match(/\/motos\/([^/]+)\/$/)?.[1];
  if (!id) return;
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify(
        [id, ...seenIds().filter((one) => one !== id)].slice(0, KEPT),
      ),
    );
  } catch {
    // Sin permiso para guardar, el buscador no las ofrece.
  }
}
