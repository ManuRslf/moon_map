import { describe, expect, it } from 'vitest';
import { json, stubFetch } from '../testing/stubFetch';
import { createOpenMeteoElevation } from './openMeteoElevation';

describe('createOpenMeteoElevation', () => {
  it('returns the elevation in metres and sends the coordinates', async () => {
    const { fetchFn, calls } = stubFetch(() => json({ elevation: [36.0] }));
    expect(await createOpenMeteoElevation({ fetchFn }).elevationAt(48.8566, 2.3522)).toBe(36);
    expect(calls[0]?.searchParams.get('latitude')).toBe('48.8566');
    expect(calls[0]?.searchParams.get('longitude')).toBe('2.3522');
  });

  it('accepts negative elevations (below sea level)', async () => {
    const { fetchFn } = stubFetch(() => json({ elevation: [-427.0] }));
    expect(await createOpenMeteoElevation({ fetchFn }).elevationAt(31.5, 35.5)).toBe(-427);
  });

  it('caches by rounded coordinates', async () => {
    const { fetchFn, calls } = stubFetch(() => json({ elevation: [36.0] }));
    const provider = createOpenMeteoElevation({ fetchFn });
    await provider.elevationAt(48.85661, 2.35221);
    await provider.elevationAt(48.85662, 2.35219);
    expect(calls).toHaveLength(1);
  });

  it('reports the API error reason as ProviderError("http")', async () => {
    const { fetchFn } = stubFetch(() =>
      json({ error: true, reason: 'Latitude must be in range of -90 to 90°. Given: 522.52.' }, 400),
    );
    await expect(
      createOpenMeteoElevation({ fetchFn }).elevationAt(522.52, 13.41),
    ).rejects.toMatchObject({
      kind: 'http',
      message: expect.stringContaining('Latitude must be in range') as unknown,
    });
  });

  it('rejects a body without exactly one elevation as invalid-response', async () => {
    const { fetchFn } = stubFetch(() => json({ elevation: [] }));
    await expect(createOpenMeteoElevation({ fetchFn }).elevationAt(0, 0)).rejects.toMatchObject({
      kind: 'invalid-response',
    });
  });
});
