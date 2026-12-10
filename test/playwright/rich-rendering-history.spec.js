import {readFileSync} from 'node:fs';
import {test, expect} from './fixtures.js';

const scorecard = readFileSync(new URL('../fixtures/chat-rendering-scorecard.txt', import.meta.url), 'utf8').trimEnd();
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jouwAAAAASUVORK5CYII=';
const slider = `{@body const [amount,setAmount] = DIL.useState(2)}
<box gap="3px">
  <slider min={1} max={4} step={1} value={amount} onChange={setAmount}/>
  <Chart content={{chartType:"bar",xKey:"label",series:[{dataKey:"value"}],data:[{label:"Selected",value:amount},{label:"Remaining",value:10-amount}]}}/>
  <text>Position {3+amount}; remaining {10-amount}.</text>
</box>`;

async function openResponse(page, baseUrl, turn) {
  await page.route('**/api/thread?**', route => route.fulfill({json:{
    sourceFile:'/synthetic/history.json', collection:'pw_fixture', title:'Rendering history', turns:[turn],
  }}));
  await page.goto(baseUrl+'/thread?sourceFile=%2Fsynthetic%2Fhistory.json&collection=pw_fixture&title=Rendering%20history');
  const bubble = page.locator('.turn .enhanced-markdown');
  await bubble.scrollIntoViewIfNeeded();
  const expand = page.locator('.turn').getByRole('button', {name:'Show more',exact:true});
  if (await expand.count()) await expand.click();
  await expect(bubble).toHaveAttribute('data-render-state','mounted');
  return bubble;
}

test('a forecast slider updates its chart and labels together while retaining keyboard focus', async ({page,serverContext}) => {
  const bubble = await openResponse(page, serverContext.baseUrl, {ai:slider});
  const input = bubble.locator('input.rich-local-slider');
  await expect(input).toHaveValue('2');
  await expect(bubble.locator('.rich-text')).toContainText('Position 5; remaining 8.');
  await bubble.locator('.rich-chart-data summary').click();
  const selected = bubble.locator('.rich-chart-data tr').filter({hasText:'Selected'}).locator('td').last();
  await expect(selected).toHaveText('2');
  await input.focus();
  await input.press('ArrowRight');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('3');
  await expect(bubble.locator('.rich-text')).toContainText('Position 6; remaining 7.');
  await expect(selected).toBeVisible();
  await expect(selected).toHaveText('3');
});

test('a saved scorecard allows local adjustments and reset without altering other scores', async ({page,serverContext}) => {
  const bubble = await openResponse(page, serverContext.baseUrl, {ai:scorecard});
  const card = bubble.locator('.rich-scorecard');
  const scores = card.locator('.rich-form-score');
  await expect(scores).toHaveText(['1','0','0','2']);
  await card.getByRole('button',{name:/^Increase score/}).first().click();
  await expect(scores).toHaveText(['2','0','0','2']);
  await card.locator('[data-form-action="reset"]').click();
  await expect(scores).toHaveText(['0','0','0','0']);
});

test('Page and image slots use explicit saved bindings while filename-only slots remain unavailable', async ({page,serverContext}) => {
  const link = 'https://chatgpt.com/space/page_press';
  const source = '[Press notes]('+link+')\n\n::page-preview{page_id="page_press"}\n\n' +
    '<card><AsyncImage query="Proof" fit="contain" width="90px" aspectRatio="5:4" />' +
    '<AsyncImage query="File label" fit="contain" width="90px" aspectRatio="5:4" /></card>';
  const bubble = await openResponse(page, serverContext.baseUrl, {ai:source,assets:[{query:'Proof',source:'File label',label:'Page proof',url:png}]});
  await expect(bubble.locator('a.rich-page-preview')).toHaveAttribute('href',link);
  await expect(bubble.locator('a.rich-page-preview')).toContainText('Press notes');
  await expect(bubble.locator('.rich-async-image .reader-markdown-image')).toHaveCount(1);
  await expect(bubble.locator('.rich-image-placeholder[data-rich-image-query="File label"]')).toBeVisible();
  await expect(bubble.locator('.archived-image-attachments .reader-markdown-image')).toHaveCount(0);
});
