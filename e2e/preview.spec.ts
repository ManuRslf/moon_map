import { expect, PARIS, test } from './support';

const SITE = 'https://moon-map-1hz.pages.dev';

/** Chat apps read these from the page as it is sent, without running any of its code. */
function metaContent(html: string, name: string): string | undefined {
  const tag = (html.match(/<meta[^>]*>/g) ?? []).find((meta) => meta.includes(`="${name}"`));
  return /content="([^"]*)"/.exec(tag ?? '')?.[1];
}

test('a shared link shows a title, a sentence and a picture', async ({ request }) => {
  const html = await (await request.get(`/?${PARIS}`)).text();
  expect(metaContent(html, 'og:title')).toBe('Moon Map');
  expect(metaContent(html, 'og:description')).toBeTruthy();
  expect(metaContent(html, 'og:image:alt')).toBeTruthy();
  expect(metaContent(html, 'twitter:card')).toBe('summary_large_image');
  // It would replace the shared place and time with the bare address.
  expect(metaContent(html, 'og:url')).toBeUndefined();

  // The apps need the whole address of the picture, on the public site.
  const address = metaContent(html, 'og:image') ?? '';
  expect(address.startsWith(`${SITE}/`)).toBe(true);

  const picture = await request.get(address.slice(SITE.length));
  expect(picture.headers()['content-type']).toBe('image/png');
  const bytes = await picture.body();
  // Some apps skip a heavier picture.
  expect(bytes.length).toBeLessThan(300_000);
  // A PNG holds its width and height at bytes 16 and 20.
  const size = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  expect(size).toEqual([1200, 630]);
  expect(size.map(String)).toEqual([
    metaContent(html, 'og:image:width'),
    metaContent(html, 'og:image:height'),
  ]);
});
