/** Test support for provider unit tests — never import from production code. */

/** A `fetch` stand-in that records every requested URL and answers with `respond(url)`. */
export function stubFetch(respond: (url: URL) => Response | Promise<Response>) {
  const calls: URL[] = [];
  const fetchFn: typeof fetch = (input) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    calls.push(url);
    return Promise.resolve(respond(url));
  };
  return { fetchFn, calls };
}

/** A JSON response, as an API would send it. */
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
