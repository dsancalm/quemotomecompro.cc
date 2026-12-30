import {
  type RefObject,
  startTransition,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useState,
} from 'react';
import type { Filters } from '~/explore/filters';
import { readView, type View, writeView } from '~/explore/view';

const PAGE = 48;

/**
 * Lo que se está viendo, que es siempre lo que dice la dirección. Cada cambio es un paso del
 * historial, y cada paso guarda cuántas motos se veían (`shown`) y a qué altura (`scrollY`).
 */
export function useView(preset: Filters, top: RefObject<HTMLElement | null>) {
  const [view, setView] = useState<View>(() => readView('', preset));
  // Filtros que ya cumple la lista. Rehacerla es lento, y primero se pinta el control pulsado.
  const [applied, setApplied] = useState(view.filters);
  const [shown, setShown] = useState(PAGE);
  // Búsqueda que había en la dirección al abrir el panel de filtros. Sin ella, está cerrado.
  const [opened, setOpened] = useState<string>();
  const written = writeView(view, preset);

  // La dirección manda: al abrir la página, al volver atrás y al avanzar.
  const read = () => {
    const next = readView(location.search, preset);
    setView(next);
    // Sin esperar, para que el navegador pueda volver a la altura que tenía la lista.
    setApplied(next.filters);
    setShown(history.state?.shown ?? PAGE);
  };
  /** Anota en el paso actual lo que se ve. Hay que llamarla antes de `push`, que ya es otro paso. */
  const leave = () =>
    history.replaceState({ ...history.state, shown, scrollY }, '');
  const push = (search: string) =>
    history.pushState(null, '', location.pathname + search);
  /** Si la lista empieza más arriba, sus primeras motos no se verían. */
  const showStart = () => {
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0)
      top.current?.scrollIntoView();
  };

  const travel = useEffectEvent(() => {
    if (opened === undefined) return read();
    // Con el panel abierto, Atrás lo cierra y conserva los filtros elegidos.
    setOpened(undefined);
    if (written === opened) return;
    push(written);
    // El navegador vuelve a la altura que tenía la lista anterior.
    requestAnimationFrame(showStart);
  });
  const hide = useEffectEvent(leave);
  // biome-ignore lint/correctness/useExhaustiveDependencies: solo depende de la página.
  useLayoutEffect(() => {
    read();
    addEventListener('popstate', travel);
    addEventListener('pagehide', hide);
    return () => {
      removeEventListener('popstate', travel);
      removeEventListener('pagehide', hide);
    };
  }, []);

  const go = (change: Partial<View>) => {
    const next = { ...view, ...change };
    const search = writeView(next, preset);
    // Con el panel abierto, todos los filtros que se marcan cuentan como un solo paso.
    if (opened === undefined) {
      leave();
      push(search);
    } else history.replaceState(null, '', location.pathname + search);
    setView(next);
    const apply = () => setApplied(next.filters);
    if (next.query === view.query) startTransition(apply);
    else apply();
    setShown(PAGE);
    showStart();
    // El botón pulsado ya no existe o va a desaparecer con la lista vacía, y sin esto el teclado
    // volvería al principio.
    if (opened === undefined)
      requestAnimationFrame(() => {
        const { activeElement } = document;
        if (activeElement === document.body || activeElement?.closest('.empty'))
          top.current
            ?.querySelector<HTMLElement>('[role=status]')
            ?.focus({ preventScroll: true });
      });
  };
  // El panel ocupa un paso del historial, para que Atrás lo cierre. Al cerrarlo de otra forma, ese
  // paso se queda si se ha filtrado, y Atrás lo deshace. Si no, se retira.
  const toggle = (isOpen: boolean) => {
    if (isOpen) {
      leave();
      push(written);
    } else if (written === opened) history.back();
    setOpened(isOpen ? written : undefined);
  };
  const showMore = () => {
    // Se guarda al momento, porque Atrás y Adelante no avisan antes de cambiar de dirección.
    history.replaceState({ shown: shown + PAGE }, '');
    setShown(shown + PAGE);
    // El botón se aleja o desaparece. El foco pasa a la primera moto nueva.
    requestAnimationFrame(() =>
      top.current
        ?.querySelectorAll<HTMLElement>('.results h3 a, .results tbody th a')
        [shown]?.focus(),
    );
  };

  return {
    view,
    applied,
    shown,
    isOpen: opened !== undefined,
    go,
    toggle,
    showMore,
  };
}

/**
 * Vuelve a la altura guardada en cuanto se dibuja la lista. El navegador lo intenta antes, cuando
 * todavía no hay motos y la página es más corta.
 */
export function useSavedHeight(list: unknown) {
  useEffect(() => {
    if (list && history.state?.scrollY) scrollTo(0, history.state.scrollY);
  }, [list]);
}
