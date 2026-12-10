import assert from 'node:assert/strict';
import test from 'node:test';
import { parse } from 'parse5';
import { prepareHtmlPreview, previewDocument } from '../client/src/enhanced-renderer/html-preview.js';

const wrap = body => '<!DOCTYPE html><html><head><title>Example</title></head><body>' + body + '</body></html>';

test('only Reader-eligible complete documents in an original HTML fence qualify', () => {
  const source = wrap('<main><h1>Report</h1><p>Example.</p></main>');
  for (const lang of ['', 'unknown', 'HTML5', 'htm', 'html']) assert.ok(prepareHtmlPreview(source, lang));
  for (const lang of ['javascript', 'php', 'text', 'svg', 'xml']) assert.equal(prepareHtmlPreview(source, lang), null);
  for (const invalid of ['<p>A fragment</p>', source + source, source + ' text', source.slice(0, -8),
    '<!doctype html><html><body>x</body></html>', source.replace('</main>', ''), wrap('<div>'.repeat(900) + '</div>'.repeat(900)),
    wrap('é'.repeat(1048576))]) assert.equal(prepareHtmlPreview(invalid, 'html'), null);
});

test('a fresh frame receives only passive markup and recognized data-only interaction plans', () => {
  const source = wrap('<form action="/fixture"><input id="level" type="range" min="1" max="7">' +
    '<button onclick="document.getElementById(\'label\').hidden=!document.getElementById(\'label\').hidden">Hide</button>' +
    '<output id="label"></output></form><a href="/fixture">Example link</a><iframe src="/fixture"></iframe>' +
    '<img src="/fixture"><script>document.getElementById("level").addEventListener("input",function(){document.getElementById("label").textContent=this.value})</script>' +
    '<script>console.log("NOT_ARCHIVED_CODE")</script><svg viewBox="0 0 10 10"><rect width="8" height="5"/></svg>');
  const model = prepareHtmlPreview(source, '');
  assert.equal(model.plans.length, 2);
  const preview = previewDocument(model);
  const tags = [];
  const visit = node => { if (node.tagName) tags.push(node); for (const child of node.childNodes || []) visit(child); };
  visit(parse(preview));
  assert.equal(tags[0].tagName, 'html');
  assert.ok(tags.some(tag => tag.tagName === 'rect'));
  assert.equal(tags.filter(tag => tag.tagName === 'script').length, 1);
  assert.equal(tags.some(tag => ['iframe', 'form'].includes(tag.tagName)), false);
  assert.equal(tags.some(tag => tag.attrs.some(a => ['src', 'href', 'action', 'onclick'].includes(a.name))), false);
  assert.equal(preview.includes('NOT_ARCHIVED_CODE'), false);
  assert.notEqual(preview, previewDocument(model), 'each activation uses a distinct nonce');
  assert.match(previewDocument(prepareHtmlPreview(wrap('<p>Static</p>'), 'html')), /script-src &#39;none&#39;/);
});
