import {
  type RefObject,
  startTransition,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { Filters } from '~/explore/filters';
import { readView, type View, writeView } from '~/explore/view';

/** Motos que se ven al abrir la lista y las que añade cada «Ver más». */
const PAGE = 24;
const MORE = 48;

/**
 * Estado de la lista, que siempre se corresponde con la dirección. Cada cambio es un paso del
 * historial, y cada paso guarda cuántas motos se veían (`shown`) y a qué altura (`scrollY`).
 */
export function useView(preset: Filters, top: RefObject<HTMLElement | null>) {
  const [view, setView] = useState<View>(() => readView('', preset));
  // Filtros que ya cumple la lista. Rehacerla es lento, y primero se pinta el control pulsado.
  const [applied, setApplied] = useState(view.filters);
  const [shown, setShown] = useState(PAGE);
  // Búsqueda que había en la dirección al abrir el panel de filtros. Sin ella, está cerrado.
  const [opened, setOpened] = useState<string>();
  /** El paso del panel se está retirando del historial, que no es inmediato. */
  const isReturning = useRef(false);
  const written = writeView(view, preset);

  // El estado se lee de la dirección al abrir la página, al volver atrás y al avanzar.
  const read = () => {
    const next = readView(location.search, preset);
    setView(next);
    // Se aplican sin esperar, para que el navegador pueda volver a la altura que tenía la lista.
    setApplied(next.filters);
    setShown(history.state?.shown ?? PAGE);
  };
  /** Anota en el paso actual lo que se ve. Hay que llamarla antes de `push`, que ya es otro paso. */
  const leave = () =>
    history.replaceState({ ...history.state, shown, scrollY }, '');
  const push = (search: string) =>
    history.pushState(null, '', location.pathname + search);
  const showStart = () => top.current?.scrollIntoView();

  const travel = useEffectEvent(() => {
    isReturning.current = false;
    // «Saltar a las motos» solo cambia el final de la dirección, y ese paso no guarda nada.
    if (!history.state && location.search === written && opened === undefined)
      return;
    if (opened === undefined) return read();
    // Con el panel abierto, Atrás lo cierra y conserva los filtros elegidos.
    setOpened(undefined);
    if (written === opened) return;
    push(written);
    // Se espera a que el navegador vuelva a la altura que tenía la lista anterior.
    requestAnimationFrame(showStart);
  });
  const hide = useEffectEvent(leave);
  // biome-ignore lint/correctness/useExhaustiveDependencies: solo depende de la página.
  useLayoutEffect(() => {
    read();
    addEventListener('popstate', travel);
    addEventListener('pagehide', hide);
    // Al recargar se pierde el valor guardado en `pagehide`.
    addEventListener('beforeunload', hide);
    return () => {
      removeEventListener('popstate', travel);
      removeEventListener('pagehide', hide);
      removeEventListener('beforeunload', hide);
    };
  }, []);

  const go = (change: Partial<View>) => {
    // Un límite a medio escribir se aplica al cerrar el panel. Si no se esperase, se retiraría este
    // cambio en lugar del paso del panel.
    if (isReturning.current)
      return addEventListener('popstate', () => go(change), { once: true });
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
    // Si la lista empieza más arriba, sus primeras motos no se verían.
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) showStart();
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
    } else if (written === opened) {
      isReturning.current = true;
      history.back();
    }
    // Debajo de la cabecera de la página, en un móvil no se vería ninguna moto.
    else requestAnimationFrame(showStart);
    setOpened(isOpen ? written : undefined);
  };
  /** Con `skipped` se indican las motos que la página enseña antes de la lista. */
  const showMore = (skipped = 0) => {
    // Se guarda al momento, porque Atrás y Adelante no avisan antes de cambiar de dirección.
    history.replaceState({ shown: shown + MORE }, '');
    setShown(shown + MORE);
    // El botón se aleja o desaparece. El foco pasa a la primera moto nueva.
    requestAnimationFrame(() =>
      top.current
        ?.querySelectorAll<HTMLElement>('.results h3 a, .results tbody th a')
        [shown - skipped]?.focus(),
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
  // Con una conexión lenta, la lista puede llegar cuando ya se ha empezado a mirar otra parte.
  useEffect(() => {
    const forget = () => {
      if (history.state?.scrollY)
        history.replaceState({ ...history.state, scrollY: undefined }, '');
    };
    const moves = ['wheel', 'touchmove', 'keydown', 'mousedown'];
    for (const move of moves) addEventListener(move, forget, { passive: true });
    return () => {
      for (const move of moves) removeEventListener(move, forget);
    };
  }, []);
  useEffect(() => {
    if (list && history.state?.scrollY) scrollTo(0, history.state.scrollY);
  }, [list]);
}
