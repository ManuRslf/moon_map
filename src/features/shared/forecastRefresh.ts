/** After a failed forecast request, an update this long after it tries again, no sooner. */
export const RETRY_AFTER_MS = 10_000;
/** A forecast is refreshed at this age: just past the 3 hours the provider keeps its answers. */
export const MAX_AGE_MS = 181 * 60_000;
/** How often a failed or old forecast is looked at again while nothing else happens. */
export const CHECK_MS = 60_000;
