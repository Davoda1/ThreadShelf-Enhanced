import { expect, test } from './fixtures.js';

const request = JSON.stringify({async_image_group: {query: ['museum', 'garden'], layout: 'carousel', numPerQuery: 1}});
const fence = '```json\n' + request + '\n```';
const wrapped = 'Opening paragraph.\n\n' + fence + '\n\n## Following heading';
const items = [
  ['פרחים בגן', 'garden.example', null],
  ['\uFFFDa\uFFFDb\uFFFD', 'museum.example', null],
  ['Broken \uFFFD\uFFFD', 'studio.example', '展示室'],
].map(([title, host, alt], i) => ({
  image_result: {title, alt, url: 'https://' + host + '/details',
    thumbnail_url: 'https://images.example/exhibit-' + i + '.png'},
}));
const group = {type: 'image_group', prefix: 'genui', images: items};

test('message-scoped carousel placement, caption recovery and literal code boundaries', async ({page, serverContext}) => {
  const fixtures = [
    [wrapped, [group]],
    [wrapped, []],
    [wrapped, [group, group]],
    [fence + '\n\n' + fence, [group]],
    ['> ' + fence.replaceAll('\n', '\n> '), [group]],
    [wrapped, [{...group, images: []}]],
    [wrapped, [{...group, prefix: 'other'}]],
    [wrapped, [group], 'user'],
    [wrapped, [{...group, start_idx: 12, end_idx: 20}]],
    [wrapped.replace('"carousel"', '"table"'), [group]],
    [fence + '\n\n' + 'genui' + request + '', [group]],
  ];
  const turns = fixtures.map(([text, refs, role = 'assistant'], i) => {
    const id = 'image-fixture-' + i;
    const metadata = {content_references: refs,
      view_state: {widgets: {[id + ':0']: {aspect_ratio: '5:4', layout: 'carousel', item_width: '175px'}}}};
    const raw = {id, author: {role}, content: {content_type: 'text', parts: [text]}, metadata};
    return {[role === 'user' ? 'user' : 'ai']: text, source_role: role, source_message_id: id, raw, metadata};
  });
  await page.route('**/api/thread?**', route => route.fulfill({json: {
    sourceFile: '/exhibit.json', collection: 'museum', title: 'Exhibit gallery', turns,
  }}));
  await page.goto(serverContext.baseUrl + '/thread?sourceFile=%2Fexhibit.json&collection=museum&matchIdx=0');
  const bodies = page.locator('.turn .enhanced-markdown');
  await expect(bodies).toHaveCount(turns.length);
  const first = bodies.nth(0);
  const strip = first.locator('.rich-saved-image-group');
  await expect(strip).toHaveCount(1);
  await expect(first.locator('pre[data-fence-language="json"]')).toHaveCount(0);
  await expect(strip.locator('xpath=following-sibling::*[1]')).toHaveText('Following heading');
  await expect(strip.locator('figure')).toHaveCount(3);
  await expect(strip.locator('figcaption').nth(0)).toContainText('פרחים בגן');
  await expect(strip.locator('figcaption').nth(1)).toHaveText('museum.example');
  await expect(strip.locator('figcaption').nth(1).getByRole('link')).toHaveAttribute('href', 'https://museum.example/details');
  await expect(strip.locator('figcaption').nth(2)).toContainText('展示室');
  await expect(strip).not.toContainText('\uFFFD');
  await expect(strip).toHaveAttribute('tabindex', '0');

  for (const i of [1, 2, 3, 4, 6, 7, 8, 9, 10]) {
    const body = bodies.nth(i);
    await body.scrollIntoViewIfNeeded();
    await expect(body.locator('pre[data-fence-language="json"]')).toHaveCount(i === 3 ? 2 : 1);
  }
  const missing = bodies.nth(5);
  await missing.scrollIntoViewIfNeeded();
  await expect(missing.locator('.rich-archived-widget')).toContainText('Image unavailable');
  await expect(missing.locator('.rich-archive-source pre')).toHaveText(request);
});

test('a failed gallery image keeps its artwork, label, Retry and caption reachable', async ({page, serverContext}, testInfo) => {
  const messageId = 'museum-gallery';
  const metadata = { content_references: [group], view_state: {widgets: {
    [messageId + ':0']: {aspect_ratio: '5:4', layout: 'carousel', item_width: '175px'},
  }} };
  const raw = {id: messageId, author: {role: 'assistant'}, content: {content_type: 'text', parts: [wrapped]}, metadata};
  const turn = {ai: wrapped, source_role: 'assistant', source_message_id: messageId, raw, metadata};
  await page.route('**/api/thread?**', route => route.fulfill({json: {
    sourceFile: '/gallery.json', collection: 'museum', title: 'Museum collection', turns: [turn],
  }}));
  let requests = 0;
  // Only the local resource endpoint is intercepted. The application still
  // constructs its normal resource request for the exact archived thumbnail.
  await page.route('**/api/image-cache/resource?**', route => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get('url')).toBe('https://images.example/exhibit-0.png');
    expect(params.get('collection')).toBe('museum');
    if (++requests === 1) return route.fulfill({status: 404, body: ''});
    return route.fulfill({contentType: 'image/png', body: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jouwAAAAASUVORK5CYII=', 'base64')});
  });
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(serverContext.baseUrl + '/thread?sourceFile=%2Fgallery.json&collection=museum&matchIdx=0');
  const tile = page.locator('.rich-saved-image-item').first();
  const slot = tile.locator('[data-image-state]');
  await expect(slot).toHaveAttribute('data-image-state', 'deferred');
  expect(requests).toBe(0);
  await slot.getByRole('button').click();
  await expect(slot).toHaveAttribute('data-image-state', 'failed');
  for (const width of [390, 1024]) {
    await page.setViewportSize({width, height: 844});
    const bounds = await tile.evaluate(el => {
      const rect = selector => el.querySelector(selector).getBoundingClientRect();
      const art = rect('.reader-image-failure-art'), label = rect('.reader-image-failure-label');
      const fallback = rect('.reader-image-fallback'), retry = rect('.reader-image-retry'), caption = rect('figcaption');
      return {
        fullArt: art.height >= 40 && art.top >= fallback.top && art.bottom <= fallback.bottom,
        fullLabel: label.height > 0 && label.top >= art.bottom && label.bottom <= fallback.bottom,
        separateRetry: retry.height > 0 && retry.top >= fallback.bottom && retry.bottom <= caption.top,
      };
    });
    expect(bounds).toEqual({fullArt: true, fullLabel: true, separateRetry: true});
  }
  await tile.scrollIntoViewIfNeeded();
  await page.locator('.rich-saved-image-group').screenshot({path: testInfo.outputPath('gallery-resource-unavailable.png')});
  const retry = slot.getByRole('button', {name: /Retry image/});
  await retry.focus();
  await retry.press('Enter');
  await expect(slot).toHaveAttribute('data-image-state', 'loaded');
  expect(await slot.locator('img').evaluate(image => image.naturalWidth)).toBe(1);
  await expect(tile.locator('figcaption')).toContainText('פרחים בגן');
  expect(requests).toBe(2);
});
