export interface Place {
  /** Short name, e.g. "Paris" (coordinates if the place has no name). */
  name: string;
  /** What tells it apart from same-named places, e.g. "Île-de-France, France"; may be ''. */
  detail: string;
  /** Full one-line label, e.g. "Paris, Île-de-France, France". Never empty. */
  label: string;
  latitude: number;
  longitude: number;
}

export interface GeocodingProvider {
  /** Places matching free text, best first. Throws ProviderError on failure. */
  search: (query: string, signal?: AbortSignal) => Promise<Place[]>;
}
