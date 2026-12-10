import assert from 'node:assert/strict';
import test from 'node:test';
import {prepareRichMarkdown, parseRichSpan} from '../client/src/enhanced-renderer/rich-parser.js';
import {referencesFor} from '../client/src/enhanced-renderer/rich-context.js';
import {normalizeSavedRasterAssets} from '../client/src/enhanced-renderer/saved-raster-assets.js';
import {createReasoningReader} from '../client/src/intermediate-json.js';

const records = source => [...prepareRichMarkdown(source, {preserveRejected: true}).records.values()];
const tree = node => [node, ...(node.children ?? []).flatMap(tree)];
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jouwAAAAASUVORK5CYII=';

test('galleries use bounded attributes, price styling and message-scoped saved links', () => {
  for (const [columns, align, strike] of [['2', 'baseline', true], ['{3}', '"center"', false]]) {
    const src = '<grid columns=' + columns + ' gap=0><box><AsyncImage ref="museum-1" query="bench"/>' +
      '<caption>Winter exhibit</caption><row align=' + align + '><text lineThrough={' + strike +
      '}>120</text><text>90</text></row><Link url={turn4view2.url.uri}>Visit</Link></box></grid>';
    const gallery = parseRichSpan(src);
    assert.equal(gallery.attrs.columns, columns === '2' ? 2 : 3);
    const node = tag => tree(gallery).find(item => item.tag === tag);
    assert.equal(node('AsyncImage').attrs.ref, 'museum-1');
    assert.equal(node('text').attrs.lineThrough, strike);
    assert.equal(node('row').attrs.align, strike ? 'baseline' : 'center');
    assert.equal(node('Link').linkRef, 'turn4view2');
    assert.equal(node('Link').children[0].text, 'Visit');
    assert.equal(records('```text\n' + src + '\n```').length, 0);
  }
  const [bad, good] = records('<grid columns=999 columns=2>x</grid>\n\n<card>next</card>');
  assert.equal(bad.kind, 'inert-source');
  assert.equal(good.tag, 'card');
});

test('saved product fields retain unambiguous identity and reject ambiguous or active records', () => {
  const product = {cite: 'turn2product1', title: 'Lamp', price: 23, merchants: 'Shop'};
  const metadata = items => ({metadata:{content_references:[{type:'products',products:items}]}});
  assert.equal(referencesFor(metadata([product])).products.turn2product1.displayed_price, '23');
  assert.equal(referencesFor(metadata([product, {...product, price: 31}])).products, undefined);
  const trap = new Array(1);
  Object.defineProperty(trap, 0, {get: () => { throw new Error('read accessor'); }});
  assert.equal(referencesFor(metadata(trap)).products, undefined);
  const widget = parseRichSpan('<card><Entity ref="turn2product1" value={turn2product1.title}/>' +
    '<text>{turn2product1.displayed_price}</text><button onClick={savedAction}>Visit</button></card>');
  assert.equal(tree(widget).find(item => item.tag === 'Entity').productValue.field, 'title');
  assert.equal(tree(widget).find(item => item.kind === 'product-field').field, 'displayed_price');
  assert.equal(tree(widget).find(item => item.kind === 'archived-action').label, 'Visit');
});

test('saved raster IDs support multiple aliases and ambiguous IDs stay unavailable', () => {
  const image = {url: png, ref: 'first', ref_id: 'second'};
  const result = normalizeSavedRasterAssets([image, {...image, ref:'third'}, {url:'https://example.test/another.png', ref:'second'}]);
  assert.deepEqual(result.images[0].refs, ['first', 'third']);
  assert.ok(result.images[0].bytes > 0);
  assert.equal(result.images[0].query, undefined);
});

test('native image reference lists and full product metadata retain their archived representations', () => {
  for (const name of ['image_group', 'image', 'images']) {
    const [node] = records('' + name + 'turn4image2turn9image1');
    assert.equal(node.family, name);
    assert.deepEqual(node.data, ['turn4image2','turn9image1']);
  }
  const [product] = records('product_entity{"name":"Bench","description":"Portable"}');
  assert.equal(product.kind, 'archived-widget');
  assert.equal(product.data.description, 'Portable');
});

test('native thoughts and recaps use exact source identity and leave JSON examples untouched', () => {
  const thought = {content_type: 'thoughts', thoughts: [{content:'First.'}, {chunks:['Second',' passage.']}]};
  for (const body of [thought, {content_type:'reasoning_recap',content:'Recap.'}]) {
    const display = body.content || 'First.\n\nSecond passage.';
    const mapping = {before:{message:{id:'id',author:{role:'assistant'},content:body}}};
    for (const raw of [{mapping}, {thread:{raw:{mapping}}}]) {
      const read = createReasoningReader(raw);
      const turn = {source_message_id:'id',source_node_id:'before',ai:JSON.stringify(body,null,2)};
      assert.equal(read(turn), display);
      assert.equal(read({...turn, ai:'An example'}), null);
      assert.equal(read({...turn, source_node_id:'after'}), null);
      assert.equal(read({...turn, user:'User JSON'}), null);
      assert.equal(read({ai:turn.ai}), null);
      assert.equal(turn.ai, JSON.stringify(body,null,2));
    }
  }
});
