import { ALPS_CREDITS } from '../shared/alpsCredits';
import controls from '../shared/controls.module.css';
import { IconInfo } from '../shared/icons';
import styles from './ViewOptions.module.css';

/**
 * Every data source, credited in one place. The map keeps its own credit line on
 * the map, and search results show the GeoNames credit, where that data appears.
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
            Place search: <a href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0) via{' '}
            <a href="https://open-meteo.com/">Open-Meteo</a>.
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
            Clouds, rain and visibility: ECMWF forecasts via{' '}
            <a href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0).
          </li>
          <li>
            3D view: terrain from Cesium World Terrain and buildings from Cesium OSM Buildings (data
            © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>), via{' '}
            <a href="https://cesium.com/platform/cesium-ion/">Cesium ion</a>, rendered with{' '}
            <a href="https://cesium.com/platform/cesiumjs/">CesiumJS</a>. Their sources are under
            “Data attribution” in the 3D view.
          </li>
          <li>
            Compass: magnetic declination from the World Magnetic Model 2025 (NOAA NCEI and the
            British Geological Survey).
          </li>
          <li>
            Alps alignments, with terrain heights from{' '}
            <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">
              AWS Terrain Tiles
            </a>
            :
            <ul>
              {ALPS_CREDITS.map((credit) => (
                <li key={credit}>{credit}</li>
              ))}
            </ul>
          </li>
        </ul>
      </div>
    </details>
  );
}
