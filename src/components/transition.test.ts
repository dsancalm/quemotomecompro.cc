// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { transition } from './transition';

afterEach(() => Reflect.deleteProperty(document, 'startViewTransition'));

// Buscar otra vez a mitad del viaje lo cancela: sin atenderlo, saldría un error en la consola.
it('si otro cambio se adelanta, se pierde el viaje pero no el cambio', async () => {
  const types = new Set<string>();
  Object.assign(document, {
    startViewTransition: (paint: () => void) => ({
      types,
      ready: Promise.reject(new Error('AbortError')),
      updateCallbackDone: Promise.resolve().then(paint),
    }),
  });
  const update = vi.fn();
  await transition(update, 'order');
  expect(update).toHaveBeenCalledOnce();
  // De este nombre depende que las fotos barran en su sitio en vez de viajar.
  expect([...types]).toEqual(['order']);
});
