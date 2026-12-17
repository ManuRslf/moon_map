import { createStore, get as idbGet, set as idbSet, type UseStore } from 'idb-keyval';

export interface TtlCache<T> {
  get: (key: string) => Promise<T | undefined>;
  set: (key: string, value: T) => Promise<void>;
}

interface Entry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Two-level cache: an in-memory Map plus (when `persist` and IndexedDB exist) an IndexedDB store
 * named `moon-map-<name>`. Storage failures are swallowed — the cache is an optimisation only.
 */
export function createTtlCache<T>(options: {
  name: string;
  ttlMs: number;
  now?: () => number;
  persist?: boolean;
  /** At most this many entries in memory, the least recently used dropped first (all by default). */
  maxMemory?: number;
}): TtlCache<T> {
  const { name, ttlMs, now = Date.now, persist = true, maxMemory = Infinity } = options;
  const memory = new Map<string, Entry<T>>();
  // A Map keeps insertion order: re-inserting marks an entry used; the first is the oldest.
  const remember = (key: string, entry: Entry<T>) => {
    memory.delete(key);
    memory.set(key, entry);
    for (const oldest of memory.keys()) {
      if (memory.size <= maxMemory) break;
      memory.delete(oldest);
    }
  };
  const store: UseStore | null =
    persist && typeof indexedDB !== 'undefined' ? createStore(`moon-map-${name}`, 'entries') : null;

  return {
    async get(key) {
      const inMemory = memory.get(key);
      if (inMemory && inMemory.expiresAt > now()) {
        remember(key, inMemory);
        return inMemory.value;
      }
      if (!store) return undefined;
      try {
        const stored = await idbGet<Entry<T>>(key, store);
        if (!stored || stored.expiresAt <= now()) return undefined;
        remember(key, stored);
        return stored.value;
      } catch {
        return undefined;
      }
    },
    async set(key, value) {
      const entry: Entry<T> = { value, expiresAt: now() + ttlMs };
      remember(key, entry);
      if (!store) return;
      try {
        await idbSet(key, entry, store);
      } catch {
        // Quota exceeded / private mode: memory cache still works.
      }
    },
  };
}

/** Return the cached value for `key`, or load, store and return it. Failures are not cached. */
export async function cached<T>(
  cache: TtlCache<T>,
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  const hit = await cache.get(key);
  if (hit !== undefined) return hit;
  const value = await load();
  // Don't hold the answer back for the IndexedDB write: memory is updated synchronously and
  // storage errors are swallowed inside `set`.
  void cache.set(key, value);
  return value;
}
