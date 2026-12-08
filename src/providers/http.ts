import type { z } from 'zod';
import { ProviderError } from './errors';

function isAbort(error: unknown, signal?: AbortSignal): boolean {
  return Boolean(signal?.aborted) || (error instanceof DOMException && error.name === 'AbortError');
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
  let response: Response;
  try {
    response = await fetchFn(url, signal ? { signal } : {});
  } catch (error) {
    if (isAbort(error, signal))
      throw new ProviderError('aborted', 'Request cancelled', { cause: error });
    throw new ProviderError('network', `Could not reach ${url.host}`, { cause: error });
  }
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
