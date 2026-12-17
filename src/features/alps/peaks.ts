import { z } from 'zod';
import type { Summit } from '../../core/alps/types';

/** The shipped summits file (scripts/fetch-alps-peaks.mjs): one column per field. */
const fileSchema = z
  .object({
    count: z.number().int().nonnegative(),
    names: z.string(),
    latitudeE4Deltas: z.array(z.number().int()),
    longitudeE4: z.array(z.number().int()),
    heightM: z.array(z.number().int()),
  })
  .refine(
    (f) =>
      [f.latitudeE4Deltas, f.longitudeE4, f.heightM].every((c) => c.length === f.count) &&
      (f.count === 0 ? f.names === '' : f.names.split('\n').length === f.count),
    { error: 'Every column must hold one value per summit' },
  );

/** Summits from the file's columns; ids are positions in the file. Throws on a malformed file. */
export function parseAlpsPeaks(json: unknown): Summit[] {
  const file = fileSchema.parse(json);
  const names = file.count === 0 ? [] : file.names.split('\n');
  let latitudeE4 = 0;
  return names.map((name, id) => {
    latitudeE4 += file.latitudeE4Deltas[id] ?? 0;
    return {
      id,
      name,
      latitude: latitudeE4 / 1e4,
      longitude: (file.longitudeE4[id] ?? 0) / 1e4,
      heightM: file.heightM[id] ?? 0,
    };
  });
}

let loading: Promise<Summit[]> | undefined;

/**
 * The Alpine summits, loaded on first use (a separate chunk, ~0.5 MB gzip) and kept. A failed
 * load is not kept: the next call tries again.
 */
export function loadAlpsPeaks(): Promise<Summit[]> {
  loading ??= import('./alpsPeaks.json').then(
    (module) => parseAlpsPeaks(module.default),
    (error: unknown) => {
      loading = undefined;
      throw error;
    },
  );
  return loading;
}
