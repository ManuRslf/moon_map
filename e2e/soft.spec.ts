import { expect, moonCard, openInfo, PARIS, test, timeSlider } from './support';

// The Moon sets at 11:30 this day: "too low", then "not up", and a line less in the card.
const LOW = `/?${PARIS}&t=2026-12-27T09:50:00Z`;

for (const [name, width, height] of [
  ['a phone', 390, 844],
  ['a laptop', 1280, 800],
] as const) {
  test(`on ${name} sliding the time changes the words softly, and the card never jumps`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(LOW);
    const card = await openInfo(page);
    const glance = card.getByTestId('moon-glance');
    await expect(glance).toContainText('Just above the horizon');
    const slider = timeSlider(page);
    const {
      x,
      y,
      width: long,
      height: high,
    } = (await slider.boundingBox()) ?? {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    };
    // In every frame: the top of the card, and how much of the words is there.
    await page.evaluate(`(() => {
      const card = document.getElementById('moon-card');
      window.frames_ = [];
      const look = () => {
        const words = card.querySelector('[data-testid="moon-glance"] p:not([aria-hidden] *)');
        const { opacity } = getComputedStyle(words.parentElement);
        window.frames_.push([card.getBoundingClientRect().top, Number(opacity)]);
        requestAnimationFrame(look);
      };
      look();
    })()`);
    const at = (hour: number) => x + 10 + ((long - 20) * hour) / 24;
    await page.mouse.move(at(10.8), y + high / 2);
    await page.mouse.down();
    await page.mouse.move(at(15), y + high / 2, { steps: 20 });
    await expect(glance).toHaveText('Below the horizonWaning gibbous');
    await page.mouse.up();
    await page.waitForTimeout(500);

    const frames = await page.evaluate<[number, number][]>('window.frames_');
    const tops = frames.map(([top]) => top);
    const steps = tops.slice(1).map((top, i) => Math.abs(top - (tops[i] ?? top)));
    // The line that went (21 px) closed up, over several frames.
    expect(Math.abs((tops.at(-1) ?? 0) - (tops[0] ?? 0))).toBeGreaterThan(15);
    expect(Math.max(...steps)).toBeLessThan(15);
    expect(frames.some(([, opacity]) => opacity > 0.05 && opacity < 0.95)).toBe(true);
    await expect(moonCard(page)).toBeVisible();
  });
}

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the words are simply there', async ({ page }) => {
    await page.goto(LOW);
    const card = await openInfo(page);
    await timeSlider(page).fill('780');
    // Nothing of the old ones stays behind, not even for a moment.
    expect(await card.getByTestId('moon-glance').textContent()).toBe(
      'Below the horizonWaning gibbous',
    );
  });
});
