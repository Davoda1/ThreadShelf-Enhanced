import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createRichContextResolver, referencesFor} from '../client/src/enhanced-renderer/rich-context.js';
import {evaluateLocalWidget, parseLocalWidgetSource, parseRichSpan, prepareRichMarkdown} from '../client/src/enhanced-renderer/rich-parser.js';
import {normalizeSavedRasterAssets} from '../client/src/enhanced-renderer/saved-raster-assets.js';

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jouwAAAAASUVORK5CYII=';
const checklist = readFileSync(new URL('./fixtures/chat-rendering-progress-checklist.txt', import.meta.url), 'utf8').trimEnd();
const records = text => Array.from(prepareRichMarkdown(text, {preserveRejected: true}).records.values());
const descendants = node => [node, ...(node.children || []).flatMap(descendants)];

test('Exported calculator keeps source and recomputes only the local numeric model', () => {
  const source = '{@body const [n,setN] = DIL.useState(1)}\n' +
    '<box><label>Portion</label><text>{n.toFixed(1)}</text>' +
    '<slider min={0} max={4} step={0.1} value={n} onChange={setN}/></box>';
  const widget = parseLocalWidgetSource(source);
  assert.equal(widget.source, source);
  for (const value of [1, 2.5, 4]) {
    const display = evaluateLocalWidget(widget, {n: value}).flatMap(descendants);
    assert.equal(display.find(node => node.kind === 'literal').text, value.toFixed(1));
  }
  assert.equal(widget.states[0].initial, 1);
});

test('Exported writing and code wrappers retain exact source and order', () => {
  const code = '<CodeBlock language="bash">echo "$HOME"</CodeBlock>';
  const writing = '<WritingBlock id="8" variant="document"># Report\n\n**Body**</WritingBlock>';
  assert.deepEqual(records(code + '\n\n' + writing).map(node => node.source), [code, writing]);
  assert.equal(records('```text\n' + code + '\n```').length, 0);
});

test('Repeated SVG shapes and labelled checklist use literal saved content', () => {
  const diagram = '<card><spacer/><svg viewBox="0 0 96 96">' +
    '{#each Array.from({length:64}) as _, i}' +
    '<rect x={i%8*12} y={Math.floor(i/8)*12} width="12" height="12" fill={["#123","#456"][i%2]}/>' +
    '{/each}</svg></card>';
  const [svg, form] = records(diagram + '\n\n' + checklist);
  const cells = descendants(svg).filter(node => node.tag === 'rect');
  assert.equal(cells.length, 64);
  assert.deepEqual([cells.at(-1).attrs.x, cells.at(-1).attrs.y, cells.at(-1).attrs.fill], ['84','84','#456']);
  assert.equal(form.model.presentation, 'progress');
  assert.deepEqual(form.model.checked, []);
  assert.equal(form.model.rows.length, 7);
  assert.equal(form.model.rows[0].title, 'Proof scan');
  assert.equal(form.source, checklist);
});

test('server URL-backed image syntax and contain sizing coexist', () => {
  const image = parseRichSpan('<AsyncImage query="Workshop" src="https://example.org/photo.png" fit="contain" />');
  assert.equal(image.attrs.src, 'https://example.org/photo.png');
  assert.equal(image.attrs.fit, 'contain');
  const asset = {url: png, source: 'Workshop', label: 'Workshop'};
  assert.equal(normalizeSavedRasterAssets([asset]).images[0].query, undefined);
  assert.equal(normalizeSavedRasterAssets([{...asset, query:'Workshop'}]).images[0].query, 'Workshop');
  assert.equal(normalizeSavedRasterAssets([{...asset, query:'Workshop'}, {...asset, query:'Studio'}]).images[0].query, undefined);
  assert.equal(normalizeSavedRasterAssets([{...asset, query:'Workshop'}, {url:'https://example.org/photo.png',query:'Workshop'}]).images[0].query, undefined);
});

test('Page links use literal turn links or saved message metadata across server roles', () => {
  const url = 'https://chatgpt.com/space/page_print';
  for (const role of ['ai', 'thinking', 'user']) {
    const turn = {[role]: '[Print guide](' + url + ')'};
    assert.deepEqual(referencesFor({}, turn).pages.page_print, {url, title:'Print guide', titleSource:'saved-link'});
    assert.equal(referencesFor({}, {[role]: '`' + turn[role] + '`'}).pages, undefined);
  }
  const message = {id: 'id-a', metadata:{content_references:[{type:'link_title',url,title:'Filed guide'}]}};
  const resolve = createRichContextResolver({raw:{thread:{raw:{mapping:{a:{message}}}}}});
  assert.equal(resolve({source_node_id:'a',source_message_id:'id-a'}).pages.page_print.title, 'Filed guide');
  assert.equal(resolve({source_node_id:'a',source_message_id:'id-b'}).pages, undefined);
});
