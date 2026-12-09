/**
 * Remembers the last call only: every component asking for the same inputs in a render gets the
 * same result object, computed once. Arguments compare by identity (the store replaces
 * `observer` / `instant` only when they change).
 */
export function memoizeLast<A extends readonly unknown[], R>(compute: (...args: A) => R) {
  let last: { args: A; result: R } | undefined;
  return (...args: A): R => {
    if (!last?.args.every((arg, i) => Object.is(arg, args[i]))) {
      last = { args, result: compute(...args) };
    }
    return last.result;
  };
}
