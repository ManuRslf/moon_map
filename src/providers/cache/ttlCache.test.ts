import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { cached, createTtlCache } from './ttlCache';

function clock(start = 1_000_000) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe('createTtlCache', () => {
  it('returns a stored value before its TTL and undefined after', async () => {
    const c = clock();
    const cache = createTtlCache<string>({
      name: 'ttl-basic',
      ttlMs: 1000,
      now: c.now,
      persist: false,
    });
    await cache.set('k', 'v');
    c.advance(999);
    expect(await cache.get('k')).toBe('v');
    c.advance(2);
    expect(await cache.get('k')).toBeUndefined();
  });

  it('returns undefined for unknown keys', async () => {
    const cache = createTtlCache<number>({ name: 'ttl-miss', ttlMs: 1000, persist: false });
    expect(await cache.get('nope')).toBeUndefined();
  });

  it('persists across instances in IndexedDB when persist is on', async () => {
    const c = clock();
    const first = createTtlCache<{ a: number }>({ name: 'ttl-persist', ttlMs: 10_000, now: c.now });
    await first.set('k', { a: 1 });
    const second = createTtlCache<{ a: number }>({
      name: 'ttl-persist',
      ttlMs: 10_000,
      now: c.now,
    });
    expect(await second.get('k')).toEqual({ a: 1 });
    c.advance(10_001);
    const third = createTtlCache<{ a: number }>({ name: 'ttl-persist', ttlMs: 10_000, now: c.now });
    expect(await third.get('k')).toBeUndefined();
  });

  it('keeps instances memory-only when persist is off', async () => {
    const first = createTtlCache<string>({ name: 'ttl-memory', ttlMs: 10_000, persist: false });
    await first.set('k', 'v');
    const second = createTtlCache<string>({ name: 'ttl-memory', ttlMs: 10_000, persist: false });
    expect(await second.get('k')).toBeUndefined();
  });

  it('keeps at most maxMemory entries in memory, dropping the least recently used', async () => {
    const cache = createTtlCache<number>({
      name: 'lru',
      ttlMs: 1000,
      persist: false,
      maxMemory: 2,
    });
    await cache.set('a', 1);
    await cache.set('b', 2);
    expect(await cache.get('a')).toBe(1); // a is now the most recent
    await cache.set('c', 3);
    expect(await cache.get('b')).toBeUndefined();
    expect(await cache.get('a')).toBe(1);
    expect(await cache.get('c')).toBe(3);
  });
});

describe('cached', () => {
  it('loads once and serves later calls from the cache', async () => {
    const cache = createTtlCache<number>({ name: 'cached', ttlMs: 10_000, persist: false });
    let loads = 0;
    const load = () => Promise.resolve(++loads);
    expect(await cached(cache, 'k', load)).toBe(1);
    expect(await cached(cache, 'k', load)).toBe(1);
    expect(loads).toBe(1);
  });

  it('does not cache failures', async () => {
    const cache = createTtlCache<number>({ name: 'cached-fail', ttlMs: 10_000, persist: false });
    await expect(cached(cache, 'k', () => Promise.reject(new Error('boom')))).rejects.toThrow(
      'boom',
    );
    expect(await cached(cache, 'k', () => Promise.resolve(7))).toBe(7);
  });
});
