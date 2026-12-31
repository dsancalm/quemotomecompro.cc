// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { ride } from './ride';

afterEach(() => {
  Reflect.deleteProperty(document, 'startViewTransition');
});

// Al quitar dos motos seguidas, el navegador omite el primer cambio, que termina antes que el segundo.
// Si se llevara los nombres, las motos del segundo no se moverían a su sitio.
it('un cambio omitido no quita los nombres que usa el siguiente', async () => {
  document.body.innerHTML =
    '<div class="versus"><div class="lane" data-bike="a"></div></div>';
  const ends: (() => void)[] = [];
  document.startViewTransition = vi.fn((update: () => void) => {
    update();
    const finished = new Promise<void>((resolve) => ends.push(resolve));
    return { ready: Promise.resolve(), finished };
  }) as unknown as typeof document.startViewTransition;
  const nameOf = () =>
    document
      .querySelector<HTMLElement>('.lane')
      ?.style.getPropertyValue('view-transition-name');

  ride(document.body, () => {});
  ride(document.body, () => {});
  ends[0]?.();
  await new Promise((done) => setTimeout(done));
  expect(nameOf()).toBe('stage-a');
  ends[1]?.();
  await vi.waitFor(() => expect(nameOf()).toBeFalsy());
});
