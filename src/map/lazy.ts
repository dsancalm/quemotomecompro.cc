/** Pone en marcha los mapas de una página de Astro al acercarse a ellos, para no descargar el índice antes. */
const watcher = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      watcher.unobserve(target);
      const root = target as HTMLElement;
      Promise.all([import('./map'), import('~/explore/load')])
        .then(async ([{ openMap }, { loadCatalog }]) =>
          openMap(root, await loadCatalog(root.dataset.index ?? '')),
        )
        .catch(() => root.setAttribute('data-failed', ''));
    }
  },
  { rootMargin: '600px' },
);
for (const root of document.querySelectorAll('.bike-map[data-index]'))
  watcher.observe(root);
