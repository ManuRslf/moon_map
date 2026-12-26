import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOSING_WAIT_MS, createBackStack } from './backStack';

/** A browser's history: `go` answers later, with a popstate. */
class FakeHistory {
  entries: unknown[];
  at: number;
  onPop: (state: unknown) => void = () => undefined;
  constructor(...entries: unknown[]) {
    this.entries = entries.length > 0 ? entries : [null];
    this.at = this.entries.length - 1;
  }
  get state() {
    return this.entries[this.at];
  }
  pushState(state: unknown) {
    this.entries = [...this.entries.slice(0, this.at + 1), state];
    this.at += 1;
  }
  go(delta: number) {
    setTimeout(() => {
      this.at += delta;
      this.onPop(this.state);
    }, 10);
  }
  /** The user presses Back (or Forward). */
  press(delta: -1 | 1) {
    this.go(delta);
    vi.advanceTimersByTime(10);
  }
}

describe('createBackStack', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const setUp = (history = new FakeHistory()) => {
    const closeTop = vi.fn<() => void>();
    const stack = createBackStack(history, closeTop);
    history.onPop = stack.popped;
    const settle = () => vi.advanceTimersByTime(CLOSING_WAIT_MS + 20);
    return { history, closeTop, stack, settle };
  };

  it('adds one step back for each thing opened', () => {
    const { history, stack } = setUp();
    stack.opened(1);
    expect(history.at).toBe(1);
    stack.opened(2);
    expect(history.at).toBe(2);
  });

  it('closes the thing on top on Back, one at a time, and leaves the rest', () => {
    const { history, closeTop, stack, settle } = setUp();
    stack.opened(1);
    stack.opened(2);
    history.press(-1);
    expect(closeTop).toHaveBeenCalledTimes(1);
    stack.opened(1);
    settle();
    expect(history.at).toBe(1);
    history.press(-1);
    expect(closeTop).toHaveBeenCalledTimes(2);
    expect(history.at).toBe(0);
  });

  it('closes both when Back was held to go two steps', () => {
    const { history, closeTop, stack } = setUp();
    stack.opened(2);
    history.go(-2);
    vi.advanceTimersByTime(10);
    expect(closeTop).toHaveBeenCalledTimes(2);
  });

  it('takes its step away when the thing is closed by hand: Back then leaves', () => {
    const { history, closeTop, stack, settle } = setUp();
    stack.opened(1);
    stack.opened(0);
    settle();
    expect(history.at).toBe(0);
    expect(closeTop).not.toHaveBeenCalled();
  });

  it('keeps the step when one thing gives way to another', () => {
    const { history, closeTop, stack, settle } = setUp();
    stack.opened(1);
    const go = vi.spyOn(history, 'go');
    stack.opened(0);
    stack.opened(1);
    settle();
    expect(go).not.toHaveBeenCalled();
    expect(history.at).toBe(1);
    expect(closeTop).not.toHaveBeenCalled();
  });

  it('gives a new step to what opens while the old one is being taken away', () => {
    const { history, closeTop, stack, settle } = setUp();
    stack.opened(1);
    stack.opened(0);
    vi.advanceTimersByTime(CLOSING_WAIT_MS);
    stack.opened(1);
    expect(history.at).toBe(1);
    settle();
    expect(history.at).toBe(1);
    expect(closeTop).not.toHaveBeenCalled();
    history.press(-1);
    expect(closeTop).toHaveBeenCalledTimes(1);
  });

  it('steps back over what a reload closed', () => {
    const { history, closeTop, stack, settle } = setUp(
      new FakeHistory(null, { layers: 1 }, { layers: 2 }),
    );
    stack.opened(0);
    settle();
    expect(history.at).toBe(0);
    expect(closeTop).not.toHaveBeenCalled();
  });

  it('does not reopen anything on Forward: it returns to where it was', () => {
    const { history, closeTop, stack, settle } = setUp();
    stack.opened(1);
    history.press(-1);
    stack.opened(0);
    history.press(1);
    settle();
    expect(history.at).toBe(0);
    expect(closeTop).toHaveBeenCalledTimes(1);
  });

  it('reads anything else in the history as its own beginning', () => {
    const { history, stack } = setUp(new FakeHistory('someone else’s'));
    stack.opened(1);
    expect(history.state).toEqual({ layers: 1 });
  });
});
