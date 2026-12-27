const ATTEMPTS = 12;
/** Una conexión que no responde no debe detener la actualización. */
const TIMEOUT_MS = 120_000;

/** Wikimedia solicita además un contacto. Sin él responde, pero más despacio. */
const USER_AGENT = 'moto-catalog/1.0 (non-commercial open data catalog)';

/** La consulta puede incluir matrículas, que no deben aparecer en el registro de CI. */
const withoutQuery = (url: string | URL) => String(url).split('?')[0];

/**
 * El cuerpo de la respuesta se lee aquí para que también se reintente si se interrumpe a la mitad.
 */
async function request(url: string | URL): Promise<Response> {
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return new Response(await response.arrayBuffer(), response);
}

/**
 * Reintenta los límites de uso y los fallos del servidor respetando `Retry-After`. El
 * error incluye en `cause` el código de estado, o el mensaje si no hubo respuesta.
 */
export async function get(url: string | URL): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const response = await request(url).catch((error: Error) => error);
    if (response instanceof Response && response.ok) return response;

    const reason =
      response instanceof Response ? response.status : response.message;
    const temporary =
      typeof reason === 'string' || reason === 429 || reason >= 500;
    if (!temporary || attempt === ATTEMPTS)
      throw new Error(`${reason} al pedir ${withoutQuery(url)}`, {
        cause: reason,
      });
    const retryAfter =
      response instanceof Response
        ? Number(response.headers.get('retry-after'))
        : 0;
    // Wikimedia solicita una espera de un segundo de forma repetida. Con ese valor se agotarían los
    // intentos.
    const seconds = Math.max(retryAfter || 0, Math.min(2 ** attempt, 60));
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  }
}

/** Wikimedia comunica algunos fallos con un 200 y un campo `error`. */
export async function getJson<T>(url: string): Promise<T> {
  const body = await (await get(url)).json();
  if (body.error)
    throw new Error(`${body.error.code} al pedir ${withoutQuery(url)}`);
  return body;
}
