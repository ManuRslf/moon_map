import { useState } from 'react';
import tall1080Avif from '../assets/moon/moon-tall-1080.avif';
import tall1080Webp from '../assets/moon/moon-tall-1080.webp';
import tall720Avif from '../assets/moon/moon-tall-720.avif';
import tall720Webp from '../assets/moon/moon-tall-720.webp';
import wide1440Avif from '../assets/moon/moon-wide-1440.avif';
import wide1440Webp from '../assets/moon/moon-wide-1440.webp';
import wide1920Avif from '../assets/moon/moon-wide-1920.avif';
import wide1920Webp from '../assets/moon/moon-wide-1920.webp';
import wide2560Avif from '../assets/moon/moon-wide-2560.avif';
import wide2560Webp from '../assets/moon/moon-wide-2560.webp';
import wide960Avif from '../assets/moon/moon-wide-960.avif';
import wide960Webp from '../assets/moon/moon-wide-960.webp';
import styles from './MoonBackdrop.module.css';

const srcSet = (sources: Record<number, string>) =>
  Object.entries(sources)
    .map(([width, url]) => `${url} ${width}w`)
    .join(', ');

const TALL_AVIF = srcSet({ 720: tall720Avif, 1080: tall1080Avif });
const TALL_WEBP = srcSet({ 720: tall720Webp, 1080: tall1080Webp });
const WIDE_AVIF = srcSet({
  960: wide960Avif,
  1440: wide1440Avif,
  1920: wide1920Avif,
  2560: wide2560Avif,
});
const WIDE_WEBP = srcSet({
  960: wide960Webp,
  1440: wide1440Webp,
  1920: wide1920Webp,
  2560: wide2560Webp,
});

/**
 * The Moon behind everything (NASA SVS, public domain; see ASSETS.md). A blurred 32 px placeholder
 * shows first (inlined in the CSS); the photo fades in once loaded. Decorative: hidden from
 * assistive technology.
 */
export function MoonBackdrop() {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <picture>
        <source
          media="(orientation: portrait)"
          type="image/avif"
          srcSet={TALL_AVIF}
          sizes="100vw"
        />
        <source
          media="(orientation: portrait)"
          type="image/webp"
          srcSet={TALL_WEBP}
          sizes="100vw"
        />
        <source type="image/avif" srcSet={WIDE_AVIF} sizes="100vw" />
        <img
          className={loaded ? `${styles.photo} ${styles.loaded}` : styles.photo}
          src={wide1920Webp}
          srcSet={WIDE_WEBP}
          sizes="100vw"
          width={1920}
          height={1080}
          alt=""
          decoding="async"
          onLoad={() => setLoaded(true)}
        />
      </picture>
    </div>
  );
}
