import { memo, type ReactNode } from 'react';
import type { Sky } from '../../core/astro/sun';
import type { Outlook } from '../../core/weather/verdict';
import { litPath } from '../shared/moonShape';
import type { Scene } from './scene';
import styles from './VerdictPicture.module.css';

interface Light {
  /** The Moon's illuminated fraction. */
  lit: number;
  onRight: boolean;
}
export interface Picture extends Light {
  scene: Scene;
  sky: Sky;
}

// Every scene is drawn in a 44 by 44 window that its round frame cuts. The colours follow the time
// of day (VerdictPicture.module.css).

function Moon({ x, y, r, light, thin }: Place & { r: number; light: Light; thin?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} className={thin ? styles.moonFaint : styles.moonDark} />
      <path
        d={litPath(light.lit, r)}
        className={styles.moonLit}
        transform={light.onRight ? undefined : 'scale(-1 1)'}
      />
    </g>
  );
}

interface Place {
  x: number;
  y: number;
}

/** One outline for every cloud: from its bottom left corner, about 26 wide and 15 high. */
const CLOUD = 'M5 0A5 5 0 0 1 4.6 -10A7.6 7.6 0 0 1 18.6 -12.4A6.3 6.3 0 0 1 20.7 0Z';

function Cloud({ x, y, size, className }: Place & { size: number; className: string | undefined }) {
  return <path d={CLOUD} transform={`translate(${x} ${y}) scale(${size})`} className={className} />;
}

const Stars = ({ at }: { at: readonly (readonly [number, number])[] }) =>
  at.map(([x, y]) => <circle key={x} cx={x} cy={y} r={0.95} className={styles.star} />);

/** The open sky: plain by night and day, in bands at dusk and dawn. */
const OPEN_SKY = (
  <>
    <path d="M0 0H44V44H0Z" className={styles.sky} />
    <path d="M0 25H44V44H0Z" className={styles.glow} />
    <path d="M0 33H44V44H0Z" className={styles.ember} />
  </>
);
const COVERED_SKY = <path d="M0 0H44V44H0Z" className={styles.dull} />;

/** Stars around a Moon in the middle, above one near the ground, and beside a cloud. */
const AROUND = [
  [8, 13],
  [33, 8],
  [37, 30],
  [10, 33],
] as const;
const ABOVE = [
  [9, 13],
  [20, 7],
  [35, 12],
] as const;
const BESIDE = [
  [8, 14],
  [38, 12],
] as const;

const SCENES: Record<Scene, (light: Light) => ReactNode> = {
  clear: (light) => (
    <>
      {OPEN_SKY}
      <Stars at={AROUND} />
      <Moon x={22} y={22} r={11.5} light={light} />
    </>
  ),
  horizon: (light) => (
    <>
      {OPEN_SKY}
      <Stars at={ABOVE} />
      <Moon x={22} y={24} r={9} light={light} />
      <path d="M-2 46V38Q9 31 20 36.5Q32 31 46 37V46Z" className={styles.ground} />
    </>
  ),
  'some-clouds': (light) => (
    <>
      {OPEN_SKY}
      <Stars at={BESIDE} />
      <Moon x={25} y={18} r={10.5} light={light} />
      <Cloud x={4} y={35} size={1.12} className={styles.cloud} />
    </>
  ),
  'thin-clouds': (light) => (
    <>
      {OPEN_SKY}
      <Stars at={BESIDE} />
      <circle cx={23} cy={19} r={16} className={styles.halo} />
      <Moon x={23} y={19} r={10.5} light={light} />
      <Cloud x={3} y={33} size={1.5} className={styles.veil} />
    </>
  ),
  fog: (light) => (
    <>
      <path d="M0 0H44V44H0Z" className={styles.mist} />
      <g opacity={0.6}>
        <Moon x={22} y={17} r={10.5} light={light} />
      </g>
      <rect x={-4} y={17.5} width={32} height={4} rx={2} opacity={0.5} className={styles.fog} />
      <rect x={14} y={23.5} width={34} height={4} rx={2} opacity={0.7} className={styles.fog} />
      <rect x={-4} y={29.5} width={36} height={4} rx={2} opacity={0.85} className={styles.fog} />
      <rect x={9} y={35.5} width={40} height={4} rx={2} className={styles.fog} />
    </>
  ),
  covered: () => (
    <>
      {COVERED_SKY}
      <Cloud x={14} y={26} size={1.15} className={styles.cloudBehind} />
      <Cloud x={3} y={35} size={1.3} className={styles.cloud} />
    </>
  ),
  rain: () => (
    <>
      {COVERED_SKY}
      <Cloud x={6} y={27} size={1.28} className={styles.cloud} />
      <path d="M14 31L12.5 36M22.5 31L21 36M31 31L29.5 36" className={styles.rain} />
    </>
  ),
  snow: () => (
    <>
      {COVERED_SKY}
      <Cloud x={6} y={27} size={1.28} className={styles.cloud} />
      <circle cx={13.5} cy={32} r={1.9} className={styles.snow} />
      <circle cx={22} cy={36} r={1.9} className={styles.snow} />
      <circle cx={30.5} cy={32} r={1.9} className={styles.snow} />
    </>
  ),
  storm: () => (
    <>
      <path d="M0 0H44V44H0Z" className={styles.storm} />
      <path d="M23.5 24L16.5 33.5H21L18.5 41L28 31H23.3L26.5 24Z" className={styles.lightning} />
      <Cloud x={6} y={27} size={1.28} className={styles.cloudBehind} />
    </>
  ),
  unknown: (light) => (
    <>
      {OPEN_SKY}
      <Stars at={BESIDE} />
      <g opacity={0.55}>
        <Moon x={25} y={17} r={10} light={light} />
      </g>
      <Cloud x={5} y={36} size={1.2} className={styles.cloudOutline} />
      <path
        d="M16.2 25.6a3.3 3.3 0 1 1 4.8 2.9c-1 .5-1.5 1-1.5 2M19.5 33.2v.01"
        className={styles.question}
      />
    </>
  ),
  'not-up': () => (
    <>
      {OPEN_SKY}
      <Stars at={ABOVE} />
      <path d="M-2 46V22Q22 17 46 22V46Z" className={styles.ground} />
      <circle cx={22} cy={31.5} r={7.5} className={styles.hidden} />
    </>
  ),
  'too-low': (light) => (
    <>
      {OPEN_SKY}
      <Stars at={ABOVE} />
      <Moon x={21} y={25} r={9.5} light={light} />
      <path d="M-2 46V37L8 31L13 34L25 22L34 32L38 29L46 36V46Z" className={styles.ground} />
    </>
  ),
  'too-thin': (light) => (
    <>
      {OPEN_SKY}
      <Stars at={AROUND} />
      {/* However thin, it stays a crescent one can see at this size. */}
      <Moon x={22} y={22} r={11.5} light={{ ...light, lit: Math.max(light.lit, 0.05) }} thin />
    </>
  ),
};

/**
 * The verdict at a glance: what the Moon looks like from here, by day or night and as lit now, in
 * a ring of the outlook's colour. The words go beside it.
 */
export const VerdictPicture = memo(function VerdictPicture({
  outlook,
  scene,
  sky,
  lit,
  onRight,
}: Picture & { outlook: Outlook }) {
  return (
    <span
      className={`${styles.picture} ${styles[outlook] ?? ''} ${styles[sky] ?? ''}`}
      data-outlook={outlook}
      data-scene={scene}
      data-sky={sky}
    >
      <svg viewBox="0 0 44 44" aria-hidden="true">
        {SCENES[scene]({ lit, onRight })}
      </svg>
    </span>
  );
});
