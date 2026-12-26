/** Time for one thing to open as another closes (Settings, then a pill) before stepping back. */
export const CLOSING_WAIT_MS = 100;

type HistoryLike = Pick<History, 'state' | 'go'> & {
  pushState: (state: unknown, unused: string) => void;
};

/** How many things were open when this step of the history was made. */
function layersIn(state: unknown): number {
  return typeof state === 'object' &&
    state !== null &&
    'layers' in state &&
    typeof state.layers === 'number'
    ? state.layers
    : 0;
}

export interface BackStack {
  /** So many things are open over the map now. */
  opened: (count: number) => void;
  /** The browser moved to this step of its history. */
  popped: (state: unknown) => void;
}

/**
 * Makes the browser's Back close what is open over the map, the last one first, and leave the
 * page only when nothing is. Each open thing has a step of its own in the history; one closed by
 * hand takes its step away again.
 */
export function createBackStack(history: HistoryLike, closeTop: () => void): BackStack {
  let open = 0;
  let steps = layersIn(history.state);
  /** On its way back by itself: the next popstate is its own, not the user's. */
  let returning = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const match = () => {
    clearTimeout(timer);
    if (returning) return;
    while (steps < open) {
      steps += 1;
      history.pushState({ layers: steps }, '');
    }
    if (steps > open) {
      timer = setTimeout(() => {
        returning = true;
        history.go(open - steps);
      }, CLOSING_WAIT_MS);
    }
  };

  return {
    opened: (count) => {
      open = count;
      match();
    },
    popped: (state) => {
      steps = layersIn(state);
      if (returning) {
        returning = false;
      } else {
        while (open > steps) {
          open -= 1;
          closeTop();
        }
      }
      match();
    },
  };
}
