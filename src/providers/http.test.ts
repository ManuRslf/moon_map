import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ProviderError } from './errors';
import { fetchJson } from './http';

const NOW = Date.parse('2026-12-20T12:00:00Z');
beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
});

/** Seconds from now until the next request is allowed, after a 429 with these headers. */
async function waitAfter(headers: Record<string, string>): Promise<number> {
  const fetchFn = () => Promise.resolve(new Response('{}', { status: 429, headers }));
  const error: unknown = await fetchJson(fetchFn, new URL('https://a.test/'), z.unknown()).catch(
    (reason: unknown) => reason,
  );
  if (!(error instanceof ProviderError) || !error.retryAt) throw new Error('no retry time');
  return (error.retryAt.getTime() - NOW) / 1000;
}

describe('a used-up quota', () => {
  const reset = (seconds: number) => ({ 'x-ratelimit-reset': String(NOW / 1000 + seconds) });

  it('may ask again at the time the server gives', async () => {
    expect(await waitAfter(reset(42))).toBe(42);
    expect(await waitAfter({ 'retry-after': '30' })).toBe(30);
    expect(await waitAfter({})).toBe(60);
  });

  it('waits a little when this clock runs ahead of the server’s, and a minute at most', async () => {
    expect(await waitAfter(reset(-20))).toBe(10);
    expect(await waitAfter(reset(3600))).toBe(60);
  });
});
