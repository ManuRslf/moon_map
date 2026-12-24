import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useState } from 'react';
import { useAppStore } from '../../app/store';
import { ALPS_CREDITS } from '../shared/alpsCredits';
import { IconInfo } from '../shared/icons';
import { IconButton } from '../shared/Tip';
import styles from './MapCredits.module.css';

/**
 * Who the map and the forecast come from. The names their licences want in view (OpenStreetMap,
 * OpenMapTiles and OpenFreeMap with the map, Open-Meteo with its data) stay on one line; the rest
 * waits behind the "i", folded again as soon as the map is moved. Marked `data-map-credits`: the
 * summit arrow and the free part of the map stay above it.
 */
export function MapCredits({ map }: { map: MapLibreMap | null }) {
  const [open, setOpen] = useState(false);
  const forecast = useAppStore((s) => s.weather.status === 'ready');
  const alps = useAppStore((s) => s.alps.status === 'ready');

  useEffect(() => {
    if (!map) return;
    const fold = () => {
      setOpen(false);
    };
    map.on('dragstart', fold);
    return () => {
      map.off('dragstart', fold);
    };
  }, [map]);

  return (
    <div role="group" aria-label="Map credits" className={styles.credits} data-map-credits="">
      <ul id="map-credits-more" className={styles.more} hidden={!open}>
        <li>
          Map drawn with <a href="https://maplibre.org/">MapLibre</a>
        </li>
        {forecast ? (
          <li>
            Clouds from ECMWF forecasts via <a href="https://open-meteo.com/">Open-Meteo.com</a>
          </li>
        ) : null}
        {alps ? ALPS_CREDITS.map((credit) => <li key={credit}>{credit}</li>) : null}
      </ul>
      <div className={styles.line}>
        <a href="https://openfreemap.org/">OpenFreeMap</a>
        <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>
        <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
        {forecast ? <a href="https://open-meteo.com/">Open-Meteo</a> : null}
        <IconButton
          label="All credits"
          className={styles.button}
          aria-expanded={open}
          aria-controls="map-credits-more"
          onClick={() => setOpen(!open)}
        >
          <IconInfo />
        </IconButton>
      </div>
    </div>
  );
}
