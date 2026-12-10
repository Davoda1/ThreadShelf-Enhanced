import { expect, test } from './fixtures.js';

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jouwAAAAASUVORK5CYII=';
const source = `<grid columns=2 gap=2>
<grid-item><AsyncImage ref="exhibit-1" aspectRatio="1:1"/><caption>North exhibit</caption></grid-item>
<grid-item><AsyncImage ref="exhibit-2" aspectRatio="1:1"/><caption>South exhibit</caption></grid-item>
</grid>

<row align=start><AsyncImage query="catalog photo" aspectRatio="3:4" maxWidth="120px"/><box gap=1>
<row align="baseline"><text lineThrough={true}>120</text><text>90</text></row>
<Link url={turn4view2.url.uri}>Saved catalogue</Link>
</box></row>`;

test('saved galleries and turn controls adapt to available reading width', async ({ page, serverContext }) => {
  const turn = {
    ai: source,
    model: 'Exhibit catalog model',
    createdAt: '2026-04-03T12:00:00Z',
    assets: [{ ref: 'exhibit-1', label: 'North exhibit', url: png }],
    metadata: { content_references: [{ type: 'webpage', ref_id: 'turn4view2', url: 'https://example.test/catalogue' }] },
  };
  await page.route('**/api/thread?**', route => route.fulfill({ json: {
    sourceFile: '/gallery.json', collection: 'exhibits', title: 'Exhibits', turns: [turn],
  } }));
  await page.setViewportSize({ width: 1190, height: 880 });
  await page.goto(serverContext.baseUrl + '/thread?sourceFile=%2Fgallery.json&collection=exhibits&matchIdx=0');
  const body = page.locator('.turn[data-matched="true"] .enhanced-markdown');
  await expect(body).toHaveAttribute('data-render-state', 'mounted');
  await expect(body.locator('.rich-grid-item')).toHaveCount(2);
  await expect(body.locator('.rich-async-image')).toHaveCount(1);
  await expect(body.locator('.rich-image-placeholder')).toHaveCount(2);
  await expect(body.getByRole('link', {name: 'Saved catalogue'})).toHaveAttribute('href', 'https://example.test/catalogue');
  await expect(body.locator('.rich-strikethrough')).toHaveCSS('text-decoration-line','line-through');
  const grid = body.locator('.rich-grid');
  await expect.poll(() => grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(2);

  // Keep the outer viewport at desktop width while shrinking the reading pane.
  await page.evaluate(() => { document.querySelector('#threadContent').style.width = '320px'; });
  await expect.poll(() => grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(1);
  const measured = await body.evaluate(el => {
    const pane = el.closest('#threadContent');
    const labels = [...el.querySelectorAll('.rich-image-placeholder .rich-offline-label')];
    return {
      paneOverflow: pane.scrollWidth - pane.clientWidth,
      bodyOverflow: el.scrollWidth - el.clientWidth,
      labelCrop: Math.max(0,...labels.map(label =>
        label.getBoundingClientRect().bottom - label.closest('.rich-image-placeholder').getBoundingClientRect().bottom)),
    };
  });
  expect(measured.paneOverflow).toBeLessThanOrEqual(1);
  expect(measured.bodyOverflow).toBeLessThanOrEqual(1);
  expect(measured.labelCrop).toBeLessThanOrEqual(1);
});
