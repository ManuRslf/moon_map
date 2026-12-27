import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { cloudsAt, layersAt } from '../../core/weather/clouds';
import { NO_COVER, type LatticePoint, type PlaceForecast } from '../../core/weather/types';
import { createTtlCache } from '../cache/ttlCache';
import { json, stubFetch } from '../testing/stubFetch';
import forecastGeneva from './fixtures/forecast-geneva.json';
import gridOne from './fixtures/grid-one.json';
import gridThree from './fixtures/grid-three.json';
import membersGeneva from './fixtures/members-geneva.json';
import metaEnsemble from './fixtures/meta-ensemble.json';
import metaForecast from './fixtures/meta-forecast.json';
import { createOpenMeteoWeather } from './openMeteoWeather';

const MEMBERS = membersGeneva as unknown as { hourly: Record<string, (number | null)[]> };
const FORECAST = forecastGeneva as unknown as { hourly: Record<string, (number | null)[]> };
const GRID_3 = gridThree as unknown as { hourly: { cloud_cover: (number | null)[] } }[];

const answers = (url: URL, changed: { members?: unknown; forecast?: unknown } = {}) => {
  if (url.pathname.includes('ifs025_ensemble/static')) return json(metaEnsemble);
  if (url.pathname.includes('ecmwf_ifs/static')) return json(metaForecast);
  if (url.pathname.endsWith('/forecast')) return json(changed.forecast ?? FORECAST);
  return json(changed.members ?? MEMBERS);
};
const memory = <T>() => createTtlCache<T>({ name: 'test', ttlMs: 60_000, persist: false });
const provider = (fetchFn: typeof fetch) =>
  createOpenMeteoWeather({
    fetchFn,
    placeCache: memory(),
    pointCache: memory(),
  });

const A: LatticePoint = { id: 'a', latitude: 46.07, longitude: 5.98 };
const B: LatticePoint = { id: 'b', latitude: 46.07, longitude: 6.33 };
const C: LatticePoint = { id: 'c', latitude: 45.83, longitude: 6.33 };

describe('placeForecast', () => {
  it('reads the 51 runs, the layers and when the models ran', async () => {
    const { fetchFn, calls } = stubFetch((url) => answers(url));
    const forecast = await provider(fetchFn).placeForecast(46.2096, 6.1503);
    expect(calls).toHaveLength(4);
    const asked = calls.find((url) => url.pathname.endsWith('/ensemble'))?.searchParams;
    expect(asked?.get('models')).toBe('ecmwf_ifs025');
    expect(asked?.get('latitude')).toBe('46.21');

    expect(forecast.members).toHaveLength(51);
    expect(forecast.hours).toHaveLength(384);
    const [start = 0] = MEMBERS.hourly.time ?? [];
    expect(forecast.hours[0]).toBe((start ?? 0) * 1000);
    expect(forecast.runAt.getTime()).toBe(metaEnsemble.last_run_initialisation_time * 1000);
    expect(forecast.layersRunAt.getTime()).toBe(metaForecast.last_run_initialisation_time * 1000);

    const time = new Date(forecast.hours[21] ?? 0);
    const values = Object.entries(MEMBERS.hourly)
      .filter(([key]) => key !== 'time')
      .map(([, run]) => run[21] ?? -1);
    expect(cloudsAt(forecast, time)?.clearChance).toBe(values.filter((v) => v < 30).length / 51);
    expect(layersAt(forecast, time)).toEqual({
      low: FORECAST.hourly.cloud_cover_low?.[21],
      mid: FORECAST.hourly.cloud_cover_mid?.[21],
      high: FORECAST.hourly.cloud_cover_high?.[21],
      rainMm: FORECAST.hourly.precipitation?.[21],
      visibilityM: FORECAST.hourly.visibility?.[21],
      code: FORECAST.hourly.weather_code?.[21],
    });
    expect(cloudsAt(forecast, new Date(forecast.hours[383] ?? 0))).toBeNull(); // past its end
  });

  it('keeps the series on the same hours when one forecast starts a day later', async () => {
    const later = {
      hourly: Object.fromEntries(
        Object.entries(FORECAST.hourly).map(([key, values]) => [key, values.slice(24)]),
      ),
    };
    const { fetchFn } = stubFetch((url) => answers(url, { forecast: later }));
    const forecast = await provider(fetchFn).placeForecast(46.2096, 6.1503);
    expect(layersAt(forecast, new Date(forecast.hours[0] ?? 0))).toBeNull();
    expect(layersAt(forecast, new Date(forecast.hours[30] ?? 0))?.low).toBe(
      FORECAST.hourly.cloud_cover_low?.[30],
    );
  });

  it('answers the same place from the cache', async () => {
    const { fetchFn, calls } = stubFetch((url) => answers(url));
    const weather = provider(fetchFn);
    await weather.placeForecast(46.2096, 6.1503);
    await weather.placeForecast(46.2101, 6.1499);
    expect(calls).toHaveLength(4);
  });

  it('does not use what the browser kept from a version without the weather code', async () => {
    const placeCache = memory<PlaceForecast>();
    const old = { hours: [0], members: [[0]], layers: { low: [0] } };
    await placeCache.set('46.21,6.15', old as unknown as PlaceForecast);
    const { fetchFn, calls } = stubFetch((url) => answers(url));
    const weather = createOpenMeteoWeather({ fetchFn, placeCache, pointCache: memory() });
    expect((await weather.placeForecast(46.2096, 6.1503)).layers.code).toHaveLength(384);
    expect(calls).toHaveLength(4);
  });

  it('rejects an answer with a variable missing or cut short', async () => {
    const { cloud_cover_low: _low, ...rest } = FORECAST.hourly;
    for (const forecast of [
      { hourly: rest },
      { hourly: { ...FORECAST.hourly, visibility: [1, 2] } },
    ]) {
      const { fetchFn } = stubFetch((url) => answers(url, { forecast }));
      await expect(provider(fetchFn).placeForecast(1, 1)).rejects.toMatchObject({
        kind: 'invalid-response',
      });
    }
  });
});

describe('cloudGrid', () => {
  it('asks for every point at once and gives each its series', async () => {
    const { fetchFn, calls } = stubFetch(() => json(GRID_3));
    const grid = await provider(fetchFn).cloudGrid([A, B, C]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.searchParams.get('latitude')).toBe('46.0700,46.0700,45.8300');
    expect(calls[0]?.searchParams.get('models')).toBe('ecmwf_ifs025_ensemble_mean');
    const b = grid.get('b');
    expect(b?.cover).toHaveLength(384);
    expect(b?.cover[5]).toBe(GRID_3[1]?.hourly.cloud_cover[5]);
    expect(b?.cover[383]).toBe(NO_COVER);
  });

  it('reads a lone point, which comes without a list', async () => {
    const { fetchFn } = stubFetch(() => json(gridOne));
    expect((await provider(fetchFn).cloudGrid([A])).get('a')?.cover).toHaveLength(384);
  });

  it('asks only for the points it does not have', async () => {
    const { fetchFn, calls } = stubFetch((url) =>
      json(url.searchParams.get('latitude')?.includes(',') ? GRID_3.slice(0, 2) : gridOne),
    );
    const weather = provider(fetchFn);
    await weather.cloudGrid([A, B]);
    const grid = await weather.cloudGrid([B, C]);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.searchParams.get('latitude')).toBe('45.8300');
    expect([...grid.keys()].sort()).toEqual(['b', 'c']);
    await weather.cloudGrid([A, B, C]);
    expect(calls).toHaveLength(2);
  });

  it('rejects an answer for another number of points', async () => {
    const { fetchFn } = stubFetch(() => json(GRID_3));
    await expect(provider(fetchFn).cloudGrid([A, B])).rejects.toMatchObject({
      kind: 'invalid-response',
    });
  });

  it('says when it may ask again once the quota is used up', async () => {
    vi.useFakeTimers({ now: 1_797_708_350_000, toFake: ['Date'] });
    onTestFinished(() => void vi.useRealTimers());
    const limited = (headers: Record<string, string>) =>
      provider(
        stubFetch(() => new Response('slow down', { status: 429, headers })).fetchFn,
      ).cloudGrid([A]);
    await expect(limited({ 'x-ratelimit-reset': '1797708389' })).rejects.toMatchObject({
      kind: 'rate-limited',
      retryAt: new Date(1_797_708_389_000),
    });
    const before = Date.now();
    const error: unknown = await limited({ 'retry-after': '5' }).catch((e: unknown) => e);
    const { retryAt } = error as { retryAt: Date };
    expect(retryAt.getTime()).toBeGreaterThanOrEqual(before + 5000);
    expect(retryAt.getTime()).toBeLessThan(before + 6000);
    const bare: unknown = await limited({}).catch((e: unknown) => e);
    expect((bare as { retryAt: Date }).retryAt.getTime()).toBeGreaterThanOrEqual(before + 60_000);
  });

  it('asks for nothing more, map or place, until the quota is back', async () => {
    const { fetchFn, calls } = stubFetch(
      () => new Response('{}', { status: 429, headers: { 'retry-after': '30' } }),
    );
    const weather = provider(fetchFn);
    await expect(weather.cloudGrid([A])).rejects.toMatchObject({ kind: 'rate-limited' });
    await expect(weather.cloudGrid([B])).rejects.toMatchObject({ kind: 'rate-limited' });
    await expect(weather.placeForecast(46.2, 6.1)).rejects.toMatchObject({ kind: 'rate-limited' });
    expect(calls).toHaveLength(1);
  });

  it('passes an abort through', async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchFn: typeof fetch = () =>
      Promise.reject(new DOMException('The operation was aborted', 'AbortError'));
    await expect(provider(fetchFn).cloudGrid([A], controller.signal)).rejects.toMatchObject({
      kind: 'aborted',
    });
  });
});
