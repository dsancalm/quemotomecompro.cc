/**
 * Indica si se ha llegado desde otra página de la web, y no desde un enlace guardado o compartido.
 * La portada y el catálogo reenvían esos enlaces: la portada solo recibe búsquedas de los antiguos,
 * y el catálogo añade `origen=enlace` a la dirección.
 */
export function isFromSite(baseUrl: string): boolean {
  const home = location.origin + baseUrl;
  const { referrer } = document;
  return (
    referrer.startsWith(home) &&
    !/^\?(?:.*&)?(?:q|id)=/.test(referrer.slice(home.length)) &&
    !new URLSearchParams(location.search).has('origen')
  );
}
