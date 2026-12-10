// The production Markdown adapter runs against an isolated synthetic document.
import { test, expect } from '@playwright/test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
let js, css;
test.beforeAll(async () => {
  const result = await build({
    stdin: { resolveDir: root, contents: [
      "import {mountMarkdown} from './client/src/enhanced-renderer/renderer.js';",
      "import './client/src/enhanced-renderer/enhanced-markdown.css';",
      'window.render = (text, options) => { window.dispose?.(); window.dispose = mountMarkdown(document.querySelector("main"), text, options); };',
    ].join('\n') },
    outfile: 'html-preview-test.js', bundle: true, minify: true, format: 'iife', platform: 'browser', write: false, logLevel: 'silent',
  });
  js = result.outputFiles.find(file => file.path.endsWith('.js')).text;
  css = result.outputFiles.find(file => file.path.endsWith('.css')).text;
});

for (const width of [680, 1410]) {
  test('complete HTML uses a fresh contained preview and preserves the archived code at ' + width + 'px', async ({ page }) => {
    const extraRequests = [];
    const exceptions = [];
    page.on('pageerror', error => exceptions.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    await page.route('**/*', route => {
      const url = route.request().url();
      if (url === 'http://localhost/app.js') return route.fulfill({ contentType: 'text/javascript', body: js });
      if (url === 'http://localhost/app.css') return route.fulfill({ contentType: 'text/css', body: css });
      if (url === 'http://localhost/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><link rel="stylesheet" href="/app.css"><main class="enhanced-markdown md-body"></main><script src="/app.js"></script></html>' });
      extraRequests.push(url); return route.abort();
    });
    await page.goto('http://localhost/');
    const body = '<p id="total">0</p><button id="more" onclick="document.getElementById(\'total\').textContent=Number(document.getElementById(\'total\').textContent)+1">More</button>' +
      '<svg viewBox="0 0 20 20"><rect width="8" height="10"/></svg><details><summary>Read details</summary><p>Notes</p></details>' +
      '<input id="level" type="range" min="1" max="7" value="2"><output id="label">2</output>' +
      '<script>document.getElementById("level").addEventListener("input",function(){document.getElementById("label").textContent=this.value})</script>' +
      '<img src="/fixture-image"><form action="/fixture-form"><button>Input</button></form><a href="https://example.invalid/fixture-link">Original link</a>' +
      '<script>document.body.setAttribute("data-unrestricted-code","ran")</script>';
    const original = '<!doctype html><html><head><title>Report</title><style>p{color:rgb(8, 33, 125);background-image:url(/recorded-background.png)}</style>' +
      '<link rel="stylesheet" href="https://example.invalid/fixture.css"></head><body>' + body + '</body></html>';
    const message = ['```html', original, '```'].join('\n');
    await page.evaluate(source => window.render(source, { rich: true, codeLineNumbers: true }), message);
    const frame = page.locator('iframe.code-html-preview');
    const toggle = page.locator('.code-html-toggle');
    const code = page.locator('pre > code');
    await expect(frame).toHaveCount(0);
    await expect(code).toBeVisible();
    await toggle.click();
    await expect(frame).toBeVisible();
    await expect(code).toBeHidden();
    const content = page.frameLocator('iframe.code-html-preview');
    await expect(content.locator('#total')).toHaveText('0');
    await expect(content.locator('#total')).toHaveCSS('color', 'rgb(8, 33, 125)');
    await expect(content.locator('body')).not.toHaveAttribute('data-unrestricted-code', 'ran');
    await expect(content.locator('a')).not.toHaveAttribute('href', /./);
    await expect(content.locator('form,iframe,[onclick],link')).toHaveCount(0);
    await content.getByRole('button', { name: 'More' }).click();
    await expect(content.locator('#total')).toHaveText('1');
    await content.locator('#level').focus();
    await page.keyboard.press('ArrowRight');
    await expect(content.locator('#label')).toHaveText('3');
    await content.getByText('Read details').click();
    await expect(content.getByText('Notes')).toBeVisible();
    await expect(content.locator('svg rect')).toHaveAttribute('width', '8');
    const isolated = await content.locator('body').evaluate(() => {
      let parentBlocked = false, storageBlocked = false;
      try { void window.parent.document; } catch { parentBlocked = true; }
      try { void window.localStorage.length; } catch { storageBlocked = true; }
      return { parentBlocked, storageBlocked };
    });
    expect(isolated).toEqual({ parentBlocked: true, storageBlocked: true });
    const rect = await frame.boundingBox();
    expect(Math.abs(rect.width / rect.height - 16 / 9)).toBeLessThan(.02);
    expect(rect.width).toBeLessThanOrEqual(width);
    expect(await code.textContent()).toBe(original);
    await toggle.click();
    await expect(frame).toHaveCount(0);
    await expect(code).toBeVisible();
    await toggle.click();
    await expect(content.locator('#total')).toHaveText('0');
    await page.evaluate(() => window.dispose());
    await expect(frame).toHaveCount(0);
    await page.evaluate(source => window.render(source, { rich: false }), message);
    await expect(toggle).toHaveCount(0);
    await expect(code).toHaveText(original);
    expect(extraRequests).toEqual([]);
    expect(exceptions).toEqual([]);
  });
}
