import { z } from 'zod';
import { parsePlace, serializePlace, type Place } from './urlState';

/** Three to show, and one more: the place shown now is among them and left out. */
const KEPT = 4;

const samePlace = (a: Place, b: Place) =>
  a.placeName === b.placeName &&
  a.observer.latitude === b.observer.latitude &&
  a.observer.longitude === b.observer.longitude;

/** The places chosen by name, the latest first, each once. One without a name is not kept. */
export function addRecent(list: readonly Place[], place: Place): Place[] {
  if (place.placeName === null) return [...list];
  return [place, ...list.filter((other) => !samePlace(other, place))].slice(0, KEPT);
}

/** The height of a place in the list became known. */
export const updateRecent = (list: readonly Place[], place: Place): Place[] =>
  list.map((other) => (samePlace(other, place) ? place : other));

/** The list without the place shown now. */
export const otherPlaces = (list: readonly Place[], now: Place): Place[] =>
  list.filter((other) => !samePlace(other, now)).slice(0, KEPT - 1);

export const serializeRecent = (list: readonly Place[]): string =>
  JSON.stringify(list.map(serializePlace));

const stored = z.array(z.string());

/** What was stored: anything damaged is left out. */
export function parseRecent(raw: string | null): Place[] {
  let json: unknown;
  try {
    json = JSON.parse(raw ?? '[]');
  } catch {
    return [];
  }
  const texts = stored.safeParse(json);
  if (!texts.success) return [];
  return texts.data
    .flatMap((text) => {
      const place = parsePlace(text);
      return place?.placeName ? [place] : [];
    })
    .slice(0, KEPT);
}
