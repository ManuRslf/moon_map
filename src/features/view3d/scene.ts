import type * as CesiumModule from 'cesium';
import type { BillboardCollection, Cartesian3, Cesium3DTileset, Matrix4 } from 'cesium';
import { chordM, moonApparentDiameterDeg } from '../../core/astro/apparentSize';
import { brightLimbAngleDeg } from '../../core/astro/brightLimb';
import { horizonToEnu } from '../../core/geo/enu';
import type { Observer } from '../../core/types';
import type { Scene3dSources } from '../../providers/scene3d/scene3dSources';
import type { MoonSky } from '../shared/moonSkyAt';
import type { Look } from './look';
import { drawMoon } from './moonTexture';

type Cesium = typeof CesiumModule;

/** The street-level view: where it stands, the Moon in its sky, and where it looks. */
export interface MoonScene {
  /** Stand at a place: on Cesium's own ground there, eyes 1.7 m up. */
  place(observer: Observer): Promise<void>;
  /** The Moon's direction, size and phase, and the time of the sky (day or night, the stars). */
  moon(sky: MoonSky, instant: Date): void;
  /** Where to look; a roll only when looking through the phone (clockwise, degrees). */
  look(look: Look, rollDeg?: number): void;
  destroy(): void;
}

export interface SceneOptions {
  /** A phone-sized screen: coarser buildings, fewer bytes. */
  compact: boolean;
  /** The ground and buildings in view have loaded (once). */
  onLoaded: () => void;
  /** Rendering failed: the view can't go on. */
  onError: () => void;
}

const EYE_HEIGHT_M = 1.7;
/** Far beyond any building or hill, so they hide the Moon; well inside Cesium's far plane. */
const MOON_DISTANCE_M = 1e6;
const MOON_TEXTURE_PX = 256;
/** Plain ground and light buildings: no satellite photo. */
const GROUND = '#626a5c';
const BUILDINGS = "color('#ecebe6')";
/** Cesium's default, and a coarser one for phones. */
const SCREEN_SPACE_ERROR = { normal: 16, compact: 24 };
const DEG = Math.PI / 180;

/** Cesium World Terrain once it is ready; rejects when Cesium ion refuses or can't be reached. */
function worldTerrain(cesium: Cesium) {
  const terrain = cesium.Terrain.fromWorldTerrain({ requestVertexNormals: true });
  const ready = new Promise<void>((resolve, reject) => {
    terrain.readyEvent.addEventListener(() => {
      resolve();
    });
    terrain.errorEvent.addEventListener((error: unknown) => {
      reject(error instanceof Error ? error : new Error('Cesium World Terrain failed to load.'));
    });
  });
  return { terrain, ready };
}

async function loadBuildings(cesium: Cesium, sources: Scene3dSources): Promise<Cesium3DTileset> {
  const style = new cesium.Cesium3DTileStyle({ color: BUILDINGS });
  if (sources.kind === 'ion') return cesium.createOsmBuildingsAsync({ style });
  const tileset = await cesium.Cesium3DTileset.fromUrl(sources.tilesetUrl);
  tileset.style = style;
  return tileset;
}

/** Where Cesium's credits go: their line, and the "Data attribution" box when it opens. */
export interface CreditPlaces {
  line: HTMLElement;
  lightbox: HTMLElement;
}

/**
 * Builds the 3D view in `container`. Rejects when it can't be built (no WebGL, Cesium ion
 * refusing, offline); the widget is gone then.
 */
export async function createMoonScene(
  cesium: Cesium,
  container: HTMLElement,
  sources: Scene3dSources,
  credits: CreditPlaces,
  { compact, onLoaded, onError }: SceneOptions,
): Promise<MoonScene> {
  if (sources.kind === 'ion') cesium.Ion.defaultAccessToken = sources.token;

  // The tests' building stands on the plain ellipsoid (Cesium's default, no request).
  const world = sources.kind === 'ion' ? worldTerrain(cesium) : null;
  const widget = new cesium.CesiumWidget(container, {
    ...(world ? { terrain: world.terrain } : {}),
    baseLayer: false,
    requestRenderMode: true,
    showRenderLoopErrors: false,
    creditContainer: credits.line,
    creditViewport: credits.lightbox,
    shadows: false,
    // The browser tests read pixels back from the canvas.
    contextOptions: sources.kind === 'fixture' ? { webgl: { preserveDrawingBuffer: true } } : {},
  });
  const { scene, camera } = widget;

  let tileset: Cesium3DTileset;
  try {
    [tileset] = await Promise.all([loadBuildings(cesium, sources), world?.ready]);
  } catch (error) {
    widget.destroy();
    throw error;
  }

  scene.screenSpaceCameraController.enableInputs = false;
  if (scene.moon) scene.moon.show = false; // ours instead, from astronomy-engine
  scene.fog.enabled = true; // also drops far tiles: fewer bytes
  scene.globe.baseColor = cesium.Color.fromCssColorString(GROUND);
  scene.globe.enableLighting = true;
  scene.globe.depthTestAgainstTerrain = true; // hills hide the Moon
  widget.clock.shouldAnimate = false;
  tileset.maximumScreenSpaceError = compact
    ? SCREEN_SPACE_ERROR.compact
    : SCREEN_SPACE_ERROR.normal;
  // A missing tile leaves a gap; without a listener Cesium writes each one to the console.
  tileset.tileFailed.addEventListener(() => undefined);
  scene.terrainProvider.errorEvent.addEventListener(() => undefined);
  scene.primitives.add(tileset);
  scene.renderError.addEventListener(() => {
    onError();
  });

  let eye: Cartesian3 | null = null;
  let enuFrame: Matrix4 | null = null;
  let places = 0;
  let sky: MoonSky | null = null;
  let shown: { look: Look; rollDeg: number } | null = null;
  let moonBillboards: BillboardCollection | null = null;
  let moonImage = '';
  let loaded = false;

  const stopWatching = scene.postRender.addEventListener(() => {
    if (loaded || !eye || !scene.globe.tilesLoaded || !tileset.tilesLoaded) return;
    loaded = true;
    onLoaded();
  });

  function showMoon() {
    if (!sky || !enuFrame) return;
    const [east, north, up] = horizonToEnu(sky.position);
    const position = cesium.Matrix4.multiplyByPoint(
      enuFrame,
      new cesium.Cartesian3(east * MOON_DISTANCE_M, north * MOON_DISTANCE_M, up * MOON_DISTANCE_M),
      new cesium.Cartesian3(),
    );
    // The picture's up is the sky's up (towards the zenith), whatever the view's roll.
    const zenith = cesium.Cartesian3.normalize(
      cesium.Matrix4.multiplyByPointAsVector(
        enuFrame,
        cesium.Cartesian3.UNIT_Z,
        new cesium.Cartesian3(),
      ),
      new cesium.Cartesian3(),
    );
    // True size: the drawn disc leaves a pixel of margin on each side.
    const size =
      (chordM(MOON_DISTANCE_M, moonApparentDiameterDeg(sky.position.distanceKm)) *
        MOON_TEXTURE_PX) /
      (MOON_TEXTURE_PX - 2);
    const limbDeg = brightLimbAngleDeg(sky.position, sky.sun);
    // A new picture only when it would look different: each one is a new texture.
    const image = `${String(Math.round(sky.illumination.illuminatedFraction * 200))}:${String(Math.round(limbDeg))}`;
    if (image !== moonImage || !moonBillboards) {
      const canvas = document.createElement('canvas');
      canvas.width = MOON_TEXTURE_PX;
      canvas.height = MOON_TEXTURE_PX;
      const context = canvas.getContext('2d');
      if (!context) return;
      drawMoon(context, MOON_TEXTURE_PX, sky.illumination, limbDeg);
      if (moonBillboards) scene.primitives.remove(moonBillboards); // and destroys it
      // Tested against the real ground and buildings at any distance: Cesium's default stops at
      // ~635 km, beyond which billboards draw over buildings and hills (the Moon is at 1,000 km).
      moonBillboards = scene.primitives.add(
        new cesium.BillboardCollection({ coarseDepthTestDistance: Number.POSITIVE_INFINITY }),
      );
      moonBillboards.add({ image: canvas, sizeInMeters: true, position });
      moonImage = image;
    }
    const billboard = moonBillboards.get(0);
    billboard.position = position;
    billboard.alignedAxis = zenith;
    billboard.width = size;
    billboard.height = size;
    scene.requestRender();
  }

  function showLook() {
    if (!shown || !eye) return;
    const { look, rollDeg } = shown;
    if (camera.frustum instanceof cesium.PerspectiveFrustum) camera.frustum.fov = look.fovDeg * DEG;
    camera.setView({
      destination: eye,
      orientation: {
        heading: look.headingDeg * DEG,
        pitch: look.pitchDeg * DEG,
        roll: rollDeg * DEG,
      },
    });
    scene.requestRender();
  }

  return {
    async place(observer) {
      const call = ++places;
      let groundM: number | undefined = 0;
      if (sources.kind === 'ion') {
        const spot = cesium.Cartographic.fromDegrees(observer.longitude, observer.latitude);
        try {
          groundM = (await cesium.sampleTerrainMostDetailed(scene.terrainProvider, [spot]))[0]
            ?.height;
        } catch {
          groundM = undefined;
        }
      }
      if (call !== places || widget.isDestroyed()) return; // a newer place came first
      const heightM = (groundM ?? observer.elevationM) + EYE_HEIGHT_M;
      eye = cesium.Cartesian3.fromDegrees(observer.longitude, observer.latitude, heightM);
      enuFrame = cesium.Transforms.eastNorthUpToFixedFrame(eye);
      showMoon();
      showLook();
    },

    moon(next, instant) {
      sky = next;
      widget.clock.currentTime = cesium.JulianDate.fromDate(instant);
      showMoon();
    },

    look(look, rollDeg = 0) {
      shown = { look, rollDeg };
      showLook();
    },

    destroy() {
      stopWatching();
      widget.destroy(); // also gives the WebGL context back to the browser (Cesium's Context)
    },
  };
}
