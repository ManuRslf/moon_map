/** The loading Moon's way to its place on the map, ms. */
const LAND_MS = 760;
const EASING = 'cubic-bezier(0.5, 0, 0.2, 1)';
/** The two Moons change over in this part of the way. */
const FADE = [0.35, 0.75] as const;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const loadingPage = () => document.getElementById('loading-page');

/** The map can't be shown: nothing is loading any more. */
export function dropLoadingPage(): void {
  loadingPage()?.remove();
}

/** The loading Moon of index.html flies to the Moon on the map and becomes it. */
function land(loading: HTMLElement, moon: Element | null | undefined) {
  const opacity = Number(getComputedStyle(loading).opacity);
  // Everything was there before it showed.
  if (!moon || opacity < 0.1 || reducedMotion.matches) {
    loading.remove();
    return;
  }
  const from = loading.getBoundingClientRect();
  const to = moon.getBoundingClientRect();
  const x = to.left + to.width / 2 - from.left - from.width / 2;
  const y = to.top + to.height / 2 - from.top - from.height / 2;
  const size = to.width / from.width;
  const way = { duration: LAND_MS, easing: EASING };
  const [start, end] = FADE;
  moon.animate({ transform: [`translate(${-x}px, ${-y}px) scale(${1 / size})`, 'none'] }, way);
  moon.animate({ opacity: [0, 0, 1, 1], offset: [0, start, end, 1] }, LAND_MS);
  loading.animate(
    { opacity: [opacity, opacity, 0, 0], offset: [0, start, end, 1] },
    { duration: LAND_MS, fill: 'forwards' },
  );
  loading
    .animate(
      { transform: ['none', `translate(${x}px, ${y}px) scale(${size})`] },
      { ...way, fill: 'forwards' },
    )
    .addEventListener('finish', () => {
      loading.remove();
    });
}

/**
 * Once the map is there and the Moon on it has found its place. Returns how to call it off.
 * The caller finds the Moon: MapPanel uses this file too, and the map's styles must not follow it
 * into the first bundle (MapLibre's own would then come after them and win).
 */
export function landLoadingPage(findMoon: () => Element | null | undefined): () => void {
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      const loading = loadingPage();
      if (loading) land(loading, findMoon());
    });
  });
  return () => {
    cancelAnimationFrame(frame);
  };
}
