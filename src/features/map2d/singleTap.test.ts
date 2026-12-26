import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSingleTap, TAP_WAIT_MS } from './singleTap';

const HERE = { x: 100, y: 200 };
const BESIDE = { x: 112, y: 191 };
const AWAY = { x: 180, y: 200 };

describe('createSingleTap', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const setUp = () => {
    const act = vi.fn<(value: string) => void>();
    const single = createSingleTap(act);
    let clock = 0;
    /** A press and, unless it turned into something else, the click that ends it. */
    const press = (at: typeof HERE) => {
      single.press(at, clock);
    };
    const tap = (at: typeof HERE, value: string) => {
      press(at);
      single.tap(value);
    };
    const wait = (ms: number) => {
      clock += ms;
      vi.advanceTimersByTime(ms);
    };
    return { act, single, press, tap, wait };
  };

  it('acts on a tap once no second one can follow', () => {
    const { act, tap, wait } = setUp();
    tap(HERE, 'a');
    wait(TAP_WAIT_MS - 1);
    expect(act).not.toHaveBeenCalled();
    wait(1);
    expect(act).toHaveBeenCalledExactlyOnceWith('a');
  });

  it('does nothing on a double tap, a little beside or not', () => {
    const { act, tap, wait } = setUp();
    tap(HERE, 'a');
    wait(150);
    tap(BESIDE, 'b');
    wait(1000);
    expect(act).not.toHaveBeenCalled();
  });

  it('lets go as soon as the second press starts, for tap then hold and drag', () => {
    const { act, press, tap, wait } = setUp();
    tap(HERE, 'a');
    wait(200);
    press(HERE);
    wait(1000);
    expect(act).not.toHaveBeenCalled();
  });

  it('ignores every tap of a fast series, the last one too', () => {
    const { act, press, tap, wait } = setUp();
    tap(HERE, 'a');
    wait(150);
    // The map keeps the click of the tap that zooms for itself.
    press(HERE);
    wait(150);
    tap(HERE, 'c');
    wait(1000);
    expect(act).not.toHaveBeenCalled();
  });

  it('does not move again on a slow second tap that still zooms', () => {
    const { act, tap, wait } = setUp();
    tap(HERE, 'a');
    wait(400);
    tap(HERE, 'b');
    wait(1000);
    expect(act).toHaveBeenCalledExactlyOnceWith('a');
  });

  it('takes the last of two quick taps in different spots', () => {
    const { act, tap, wait } = setUp();
    tap(HERE, 'a');
    wait(100);
    tap(AWAY, 'b');
    wait(1000);
    expect(act).toHaveBeenCalledExactlyOnceWith('b');
  });

  it('acts on two taps with a rest between them', () => {
    const { act, tap, wait } = setUp();
    tap(HERE, 'a');
    wait(700);
    tap(HERE, 'b');
    wait(1000);
    expect(act.mock.calls).toEqual([['a'], ['b']]);
  });

  it('acts on a tap right after the map was dragged from there', () => {
    const { act, single, press, tap, wait } = setUp();
    press(HERE);
    single.dragged();
    wait(200);
    tap(HERE, 'a');
    wait(1000);
    expect(act).toHaveBeenCalledExactlyOnceWith('a');
  });

  it('forgets a tap when stopped', () => {
    const { act, single, tap, wait } = setUp();
    tap(HERE, 'a');
    single.stop();
    wait(1000);
    expect(act).not.toHaveBeenCalled();
  });
});
