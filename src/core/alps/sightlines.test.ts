import { describe, expect, it } from 'vitest';
import fixtures from './fixtures/sightlines.json';
import { eyeHeightM, lineOfSight } from './sight';
import { sightGuards } from './terrain';

// Real terrain profiles (AWS Terrain Tiles) along sight lines whose answer is known from the
// ground: Mont Blanc is seen from Geneva and Lyon, the Matterhorn from Zermatt, and Mont Blanc is
// hidden from Annecy's lakeside by the ridge of Mont Veyrier. Regenerate: pnpm fixtures:sightlines.
describe('real sight lines', () => {
  it.each(fixtures.cases)('$name: $expected', (fixture) => {
    const { observer, target, distanceM } = fixture;
    const result = lineOfSight({
      profile: fixture.profile.map(([d = 0, h = 0]) => ({ distanceM: d, heightM: h })),
      targetDistanceM: distanceM,
      targetHeightM: target.heightM,
      eyeHeightM: eyeHeightM(observer.elevationM, fixture.observerGroundM),
      refraction: true,
      ...sightGuards(observer, target, distanceM),
    });
    expect(result.visibility).toBe(fixture.expected);
  });
});
