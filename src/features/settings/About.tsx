import controls from '../shared/controls.module.css';
import { IconInfo } from '../shared/icons';
import styles from './ViewOptions.module.css';

/**
 * Every data source and the photo, credited in one place. The map keeps its own credit line on
 * the map, and search results show the OpenStreetMap credit, where that data appears.
 */
export function About() {
  return (
    <details className={controls.drawer}>
      <summary>
        <IconInfo />
        About
      </summary>
      <div className={controls.drawerBody}>
        <ul className={styles.credits}>
          <li>
            Moon positions computed in your browser with{' '}
            <a href="https://github.com/cosinekitty/astronomy">Astronomy Engine</a>, checked against
            JPL Horizons.
          </li>
          <li>
            Place search by <a href="https://photon.komoot.io/">Photon</a>, data ©{' '}
            <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>.
          </li>
          <li>
            Map: <a href="https://openfreemap.org/">OpenFreeMap</a>,{' '}
            <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>, data ©{' '}
            <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>,
            rendered with <a href="https://maplibre.org/">MapLibre</a>.
          </li>
          <li>
            Elevation: Copernicus DEM GLO-90 via{' '}
            <a href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0).
          </li>
          <li>
            Moon image:{' '}
            <a href="https://svs.gsfc.nasa.gov/5587">NASA’s Scientific Visualization Studio</a>.
          </li>
        </ul>
      </div>
    </details>
  );
}
