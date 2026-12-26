/** The two layers that take turns showing the clouds. */
export type Slot = 0 | 1;

/**
 * One hour of clouds melts into the next: the new picture goes in the layer out of sight, which
 * fades in while the other fades out. One fade at a time; meanwhile only the latest picture waits.
 */
export function createCloudFader<Picture>(map: {
  /** How long a fade lasts, ms. */
  fadeMs: () => number;
  put: (slot: Slot, picture: Picture) => void;
  fade: (slot: Slot, opacity: 0 | 1) => void;
  clear: () => void;
}) {
  let front: Slot | null = null;
  let waiting: Picture | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function show(picture: Picture): void {
    if (timer !== undefined) {
      waiting = picture;
      return;
    }
    const back = front;
    front = back === 0 ? 1 : 0;
    map.put(front, picture);
    map.fade(front, 1);
    if (back !== null) map.fade(back, 0);
    timer = setTimeout(() => {
      timer = undefined;
      const next = waiting;
      waiting = undefined;
      if (next !== undefined) show(next);
    }, map.fadeMs());
  }

  /** Ends here, whatever was waiting. */
  function stop(): void {
    clearTimeout(timer);
    timer = undefined;
    waiting = undefined;
  }

  return {
    show,
    stop,
    hide(): void {
      stop();
      if (front === null) return;
      front = null;
      map.clear();
    },
  };
}
