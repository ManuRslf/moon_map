import { describe, expect, it } from 'vitest';
import type { PlaceForecast } from '../../core/weather/types';
import { ProviderError } from '../../providers/errors';
import { createWeatherEngine, type WeatherState } from './weatherEngine';

const MINUTE = 60_000;
const none: PlaceForecast['members'][number] = [];
const forecast = (runAt: number): PlaceForecast => ({
  hours: [],
  members: [],
  layers: { low: none, mid: none, high: none, rainMm: none, visibilityM: none, code: none },
  runAt: new Date(runAt),
  layersRunAt: new Date(runAt),
});

interface Call {
  at: string;
  signal: AbortSignal | undefined;
  resolve: (value: PlaceForecast) => void;
  reject: (error: unknown) => void;
}

function setup() {
  const calls: Call[] = [];
  const states: WeatherState[] = [];
  let time = 0;
  const engine = createWeatherEngine({
    weather: {
      placeForecast: (latitude, longitude, signal) =>
        new Promise((resolve, reject) => {
          calls.push({ at: `${latitude},${longitude}`, signal, resolve, reject });
        }),
      cloudGrid: () => Promise.reject(new Error('not used')),
    },
    onState: (state) => states.push(state),
    now: () => time,
  });
  return {
    calls,
    states,
    engine,
    pass: (ms: number) => {
      time += ms;
    },
  };
}
const settle = () => new Promise((resolve) => setTimeout(resolve));
const GENEVA = { latitude: 46.2, longitude: 6.15 };
const LYON = { latitude: 45.76, longitude: 4.84 };

describe('createWeatherEngine', () => {
  it('loads the place once, then reports its forecast', async () => {
    const { engine, calls, states } = setup();
    engine.update(GENEVA);
    engine.update({ ...GENEVA });
    expect(calls).toHaveLength(1);
    expect(states).toEqual([{ status: 'loading' }]);
    calls[0]?.resolve(forecast(1));
    await settle();
    expect(states.at(-1)).toEqual({ status: 'ready', forecast: forecast(1) });
  });

  it('a new place drops the old one, even when its answer still comes', async () => {
    const { engine, calls, states } = setup();
    engine.update(GENEVA);
    engine.update(LYON);
    expect(calls[0]?.signal?.aborted).toBe(true);
    calls[0]?.resolve(forecast(1));
    await settle();
    expect(states.every((state) => state.status === 'loading')).toBe(true);
    calls[1]?.resolve(forecast(2));
    await settle();
    expect(states.at(-1)).toEqual({ status: 'ready', forecast: forecast(2) });
  });

  it('tries again 10 s after a failure, no sooner', async () => {
    const { engine, calls, states, pass } = setup();
    engine.update(GENEVA);
    calls[0]?.reject(new ProviderError('network', 'offline'));
    await settle();
    expect(states.at(-1)).toEqual({ status: 'failed' });
    pass(9_000);
    engine.update(GENEVA);
    expect(calls).toHaveLength(1);
    pass(1_000);
    engine.update(GENEVA);
    expect(calls).toHaveLength(2);
  });

  it('waits for the quota before any request, for another place too', async () => {
    const { engine, calls, states, pass } = setup();
    engine.update(GENEVA);
    calls[0]?.reject(new ProviderError('rate-limited', 'slow down', { retryAt: new Date(40_000) }));
    await settle();
    pass(30_000);
    engine.update(LYON);
    expect(calls).toHaveLength(1);
    expect(states.at(-1)).toEqual({ status: 'failed' });
    pass(10_000);
    engine.update(LYON);
    expect(calls.map((call) => call.at)).toEqual(['46.2,6.15', '45.76,4.84']);
  });

  it('asks again for a forecast older than 3 hours, and shows the old one meanwhile', async () => {
    const { engine, calls, states, pass } = setup();
    engine.update(GENEVA);
    calls[0]?.resolve(forecast(1));
    await settle();
    pass(179 * MINUTE);
    engine.update(GENEVA);
    expect(calls).toHaveLength(1);
    pass(2 * MINUTE);
    engine.update(GENEVA);
    expect(calls).toHaveLength(2);
    expect(states.at(-1)?.status).toBe('ready');
    calls[1]?.reject(new ProviderError('network', 'offline'));
    await settle();
    expect(states.at(-1)).toEqual({ status: 'ready', forecast: forecast(1) });
  });

  it('reports nothing once disposed', async () => {
    const { engine, calls, states } = setup();
    engine.update(GENEVA);
    engine.dispose();
    calls[0]?.resolve(forecast(1));
    await settle();
    expect(states).toEqual([{ status: 'loading' }]);
  });
});
