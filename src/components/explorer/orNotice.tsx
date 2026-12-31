/**
 * Para una parte de la página que se descarga aparte. Si no llega, se dice en su sitio y lo demás sigue
 * funcionando.
 */
export const orNotice = () => ({
  default: () => (
    <p className="unknown" role="alert">
      No se ha podido cargar esta parte.{' '}
      <button type="button" className="link" onClick={() => location.reload()}>
        Recargar la página
      </button>
    </p>
  ),
});
