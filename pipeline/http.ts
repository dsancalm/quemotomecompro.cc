const ATTEMPTS = 12;
/** Una conexión que se queda colgada no debe parar la actualización. */
const TIMEOUT_MS = 120_000;

/** Wikimedia pide un contacto en el User-Agent; sin él responde, pero más despacio. */
const contact = process.env.CATALOG_CONTACT;
const USER_AGENT = `moto-catalog/1.0 (${contact ? `${contact}; ` : ''}non-commercial open data catalog)`;

/** La consulta puede llevar matrículas, que no deben acabar en el registro de CI. */
const withoutQuery = (url: string | URL) => String(url).split('?')[0];

/** Con el cuerpo ya leído, para que un corte a mitad también se reintente. */
async function request(url: string | URL): Promise<Response> {
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return new Response(await response.arrayBuffer(), response);
}

/**
 * Reintenta los límites de uso y los fallos del servidor respetando `Retry-After`.
 * El error lleva en `cause` el código de estado, o el mensaje si no hubo respuesta.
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
    // Wikimedia pide un segundo una y otra vez: solo con eso se agotarían los intentos.
    const seconds = Math.max(retryAfter || 0, Math.min(2 ** attempt, 60));
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  }
}

/** Wikimedia avisa de algunos fallos con un 200 y un campo `error`. */
export async function getJson<T>(url: string): Promise<T> {
  const body = await (await get(url)).json();
  if (body.error)
    throw new Error(`${body.error.code} al pedir ${withoutQuery(url)}`);
  return body;
}
