import '@cesium/engine/Source/Widget/CesiumWidget.css';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../../app/store';
import { useIsCompact } from '../../app/useIsTabletUp';
import { viewFromDevice } from '../../core/geo/orientation';
import type { Scene3dSources } from '../../providers/scene3d/scene3dSources';
import { stopCompass } from '../shared/compass';
import { compassStatus } from '../shared/compassStatus';
import { useMoonSky } from '../shared/moonSky';
import { fallBackToMap } from './fallBackToMap';
import { dragLook, initialLook, keyLook, zoomLook, type Look } from './look';
import { createMoonScene, type MoonScene } from './scene';
import styles from './View3d.module.css';
import { View3dControls } from './View3dControls';
import { VIEW3D_LOADING } from './view3dText';

/** A press that moves less than this is a tap, not a drag. */
const DRAG_THRESHOLD_PX = 4;
/** Wheel zoom: one notch (100 px) narrows the view about 14 %. */
const WHEEL_ZOOM_PER_PX = 0.0015;
const WHEEL_LINE_PX = 40;

/**
 * The view from the place at eye height: Cesium's terrain and buildings, our Moon. Drag, pinch,
 * wheel and keys look around; with the compass on, the phone is the window.
 */
export function View3d({ sources }: { sources: Scene3dSources }) {
  const view = useRef<HTMLDivElement>(null);
  const creditLine = useRef<HTMLDivElement>(null);
  const lightbox = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<MoonScene | null>(null);
  const [loaded, setLoaded] = useState(false);
  const compact = useIsCompact();
  const observer = useAppStore((s) => s.observer);
  const instant = useAppStore((s) => s.instant);
  const compass = useAppStore((s) => s.compass);
  const sky = useMoonSky();

  // Facing the Moon at first, and again at every new place.
  const [look, setLook] = useState(() => initialLook(sky.position));
  const [lookPlace, setLookPlace] = useState(observer);
  if (lookPlace !== observer) {
    setLookPlace(observer);
    setLook(initialLook(sky.position));
  }

  // While the compass is on, the phone's own view replaces the look (the zoom stays).
  const phone = useMemo(
    () =>
      compass.status === 'on'
        ? viewFromDevice(compass.reading.angles, compass.reading.screenAngleDeg)
        : null,
    [compass],
  );
  const shown = useMemo<Look>(
    () =>
      phone
        ? { headingDeg: phone.headingDeg, pitchDeg: phone.pitchDeg, fovDeg: look.fovDeg }
        : look,
    [phone, look],
  );
  const rollDeg = phone?.rollDeg ?? 0;
  const shownNow = useRef(shown);

  const sceneOptions = useEffectEvent(() => ({ compact }));
  useEffect(() => {
    const container = view.current;
    const line = creditLine.current;
    const box = lightbox.current;
    if (!container || !line || !box) return;
    let alive = true;
    let made: MoonScene | null = null;
    // Cesium finds its workers, decoders and images there (served by vite.config.ts).
    (globalThis as { CESIUM_BASE_URL?: string }).CESIUM_BASE_URL = __CESIUM_BASE__;
    Promise.all([import('@cesium/core'), import('@cesium/engine')])
      .then(([core, engine]) =>
        createMoonScene(
          { core, engine },
          container,
          sources,
          { line, lightbox: box },
          {
            ...sceneOptions(),
            onLoaded: () => {
              if (alive) setLoaded(true);
            },
            onError: () => {
              if (alive) fallBackToMap();
            },
          },
        ),
      )
      .then((created) => {
        if (alive) {
          made = created;
          setScene(created);
        } else {
          created.destroy();
        }
      })
      .catch(() => {
        if (alive) fallBackToMap();
      });
    return () => {
      alive = false;
      made?.destroy();
    };
  }, [sources]);

  useEffect(() => {
    if (scene) void scene.place(observer);
  }, [scene, observer]);

  useEffect(() => {
    scene?.moon(sky, instant);
  }, [scene, sky, instant]);

  useEffect(() => {
    shownNow.current = shown;
    scene?.look(shown, rollDeg);
  }, [scene, shown, rollDeg]);

  /** Turning the view by hand: the phone stops steering it, and the turn starts where it was. */
  const turn = useEffectEvent((next: (current: Look) => Look) => {
    const { status } = useAppStore.getState().compass;
    if (status === 'on' || status === 'waiting') stopCompass();
    setLook(next(shownNow.current));
  });
  const zoom = useEffectEvent((factor: number) => {
    setLook((current) => zoomLook(current, factor));
  });

  useEffect(() => {
    const element = view.current;
    if (!element) return;
    const pointers = new Map<number, { x: number; y: number }>();
    let dragging = false;
    let spread = 0;
    const longSide = () => Math.max(element.clientWidth, element.clientHeight);
    const pinchWidth = () => {
      const [a, b] = [...pointers.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };

    function down(event: PointerEvent) {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      element?.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      dragging = false;
      spread = pinchWidth();
    }
    function moved(event: PointerEvent) {
      const at = pointers.get(event.pointerId);
      if (!at) return;
      const dx = event.clientX - at.x;
      const dy = event.clientY - at.y;
      if (pointers.size === 2) {
        at.x = event.clientX;
        at.y = event.clientY;
        const width = pinchWidth();
        if (spread > 0 && width > 0) zoom(width / spread);
        spread = width;
        return;
      }
      // A tap so far: the movement since the press counts once it becomes a drag.
      if (!dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      dragging = true;
      at.x = event.clientX;
      at.y = event.clientY;
      turn((current) => dragLook(current, dx, dy, longSide()));
    }
    function up(event: PointerEvent) {
      pointers.delete(event.pointerId);
      spread = pinchWidth();
    }
    function wheel(event: WheelEvent) {
      event.preventDefault(); // a trackpad pinch would zoom the page instead
      const px =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * WHEEL_LINE_PX : event.deltaY;
      zoom(Math.exp(-px * WHEEL_ZOOM_PER_PX));
    }
    function key(event: KeyboardEvent) {
      // Ctrl + and − zoom the page, Alt ← goes back: the browser's, not ours.
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const next = keyLook(shownNow.current, event.key);
      if (!next) return;
      event.preventDefault();
      if (next.fovDeg === shownNow.current.fovDeg) turn(() => next);
      else zoom(shownNow.current.fovDeg / next.fovDeg);
    }

    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', moved);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);
    element.addEventListener('wheel', wheel, { passive: false });
    element.addEventListener('keydown', key);
    return () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', moved);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up);
      element.removeEventListener('wheel', wheel);
      element.removeEventListener('keydown', key);
    };
  }, []);

  const status = loaded ? compassStatus(compass, sky.position) : VIEW3D_LOADING;

  return (
    <div className={styles.root}>
      <div
        ref={view}
        className={styles.view}
        tabIndex={0}
        role="application"
        aria-roledescription="3D view"
        aria-label="The view from the place. Drag or use the arrow keys to look around; plus and minus zoom."
        data-testid="view3d"
      />
      <div ref={lightbox} className={styles.lightbox} />
      <div ref={creditLine} className={styles.credits} />
      <View3dControls
        status={status}
        onZoom={(factor) => {
          setLook((current) => zoomLook(current, factor));
        }}
        onCompassOff={() => {
          setLook(shownNow.current);
        }}
      />
    </div>
  );
}
