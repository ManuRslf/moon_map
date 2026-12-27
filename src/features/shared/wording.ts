/**
 * What makes a line another line, for SoftSwap: its words. "72% chance of clear sky" and "71% …" are
 * the same one: only the number ticks, and fading it at every step would blur it.
 */
export const wording = (text: string | null): string => (text ?? '').replace(/\d+/g, '0');
