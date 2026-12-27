import moon from '../../assets/moon-pixels.png';

/**
 * Something is on its way: a small Moon in pixels, from dark to full and back (styles/loading.css).
 * What it waits for is said beside it, for a screen reader.
 */
export const LoadingMoon = () => (
  <span className="loading-moon" aria-hidden="true">
    <img src={moon} alt="" />
  </span>
);
