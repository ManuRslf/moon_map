import type { z } from 'zod';
import { ProviderError } from './errors';

function isAbort(error: unknown, signal?: AbortSignal): boolean {
  return Boolean(signal?.aborted) || (error instanceof DOMException && error.name === 'AbortError');
}

/** A request that got no (or not all of its) answer: 'aborted', else 'network' with `message`. */
function requestError(error: unknown, message: string, signal?: AbortSignal): ProviderError {
  return isAbort(error, signal)
    ? new ProviderError('aborted', 'Request cancelled', { cause: error })
    : new ProviderError('network', message, { cause: error });
}

/** The wait before asking again after a 429: never none, and a minute at most. */
const MIN_RETRY_MS = 10_000;
const MAX_RETRY_MS = 60_000;

/**
 * When a 429 answer allows the next request: its delay, its reset time, or a minute from now. The
 * reset time is by the server's clock: if this one runs ahead it has already passed, and asking
 * at once would be refused at once, again and again.
 */
function retryTime(headers: Headers): Date {
  const now = Date.now();
  const delay = Number(headers.get('retry-after'));
  if (delay > 0) return new Date(now + delay * 1000);
  const reset = Number(headers.get('x-ratelimit-reset'));
  const wait = reset > 0 ? reset * 1000 - now : MAX_RETRY_MS;
  return new Date(now + Math.min(MAX_RETRY_MS, Math.max(MIN_RETRY_MS, wait)));
}

/**
 * GET a URL. No answer at all becomes a ProviderError ('aborted' or 'network'), and so does a
 * used-up quota ('rate-limited').
 */
async function request(fetchFn: typeof fetch, url: URL, signal?: AbortSignal): Promise<Response> {
  let response: Response;
  try {
    response = await fetchFn(url, signal ? { signal } : {});
  } catch (error) {
    throw requestError(error, `Could not reach ${url.host}`, signal);
  }
  if (response.status === 429) {
    throw new ProviderError('rate-limited', `${url.host} is getting too many requests`, {
      retryAt: retryTime(response.headers),
    });
  }
  return response;
}

/**
 * GET a URL and return its JSON body validated by `schema`. Every failure (network, HTTP status,
 * non-JSON, unexpected shape) becomes a ProviderError — never partial data.
 */
export async function fetchJson<S extends z.ZodType>(
  fetchFn: typeof fetch,
  url: URL,
  schema: S,
  signal?: AbortSignal,
): Promise<z.output<S>> {
  const response = await request(fetchFn, url, signal);
  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    if (!response.ok) throw new ProviderError('http', `${url.host} answered ${response.status}`);
    throw new ProviderError('invalid-response', `${url.host} sent a non-JSON reply`, {
      cause: error,
    });
  }
  if (!response.ok) {
    const reason =
      typeof body === 'object' &&
      body !== null &&
      'reason' in body &&
      typeof body.reason === 'string'
        ? `: ${body.reason}`
        : '';
    throw new ProviderError('http', `${url.host} answered ${response.status}${reason}`);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ProviderError('invalid-response', `Unexpected answer from ${url.host}`, {
      cause: parsed.error,
    });
  }
  return parsed.data;
}

/** GET a URL and return its body as a Blob (an image). Failures as for `fetchJson`. */
export async function fetchBlob(
  fetchFn: typeof fetch,
  url: URL,
  signal?: AbortSignal,
): Promise<Blob> {
  const response = await request(fetchFn, url, signal);
  if (!response.ok) throw new ProviderError('http', `${url.host} answered ${response.status}`);
  try {
    return await response.blob();
  } catch (error) {
    throw requestError(error, `Lost the answer from ${url.host}`, signal);
  }
}
