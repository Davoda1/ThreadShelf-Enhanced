import assert from 'node:assert/strict';
import test from 'node:test';
import { createRichContextResolver } from '../client/src/enhanced-renderer/rich-context.js';
import { createReasoningReader } from '../client/src/intermediate-json.js';
import { evaluateLocalWidget, parseLocalWidgetSource, parseRichSpan, prepareRichMarkdown } from '../client/src/enhanced-renderer/rich-parser.js';

test('typed table spans and nested iterations retain cell contents and reading order', () => {
  const source = [
    '<table><table-row><table-cell colSpan=2>Hours</table-cell></table-row>',
    '{#each [{name:"West",hours:[0,3]}, {name:"East",hours:[7]}] as region}',
    '{#each region.hours as hour,index}<table-row>',
    '{#if index === 0}<table-cell rowSpan=2>{region.name}</table-cell>{/if}',
    '<table-cell>{#if !hour}closed{:else if hour < 5}early{:else}late{/if}</table-cell>',
    '</table-row>{/each}{/each}</table>',
  ].join('');
  const table = parseRichSpan(source);
  const rows = table.children.map(row => row.children.filter(node => node.tag === 'table-cell'));
  assert.equal(table.source, source);
  assert.equal(rows[0][0].attrs.colSpan, 2);
  assert.equal(rows[1][0].attrs.rowSpan, 2);
  assert.deepEqual(rows.map(row => row.map(cell => cell.children[0].text)), [
    ['Hours'], ['West', 'closed'], ['early'], ['East', 'late'],
  ]);
});

test('responsive layouts respect typed tracks, spacing and directional padding', () => {
  const source = '<grid columns={{default:1,md:["64px","1fr"]}} rowGap={{default:0,sm:"10px"}}>' +
    '<grid-item colSpan=2><box padding={{x:"3px",top:0,y:2}}><text color="#abc">OK</text></box></grid-item></grid>';
  const grid = parseRichSpan(source);
  const cell = grid.children[0];
  assert.deepEqual({ ...grid.attrs.columns }, { default: 1, md: ['64px', '1fr'] });
  assert.deepEqual({ ...grid.attrs.rowGap }, { default: 0, sm: '10px' });
  assert.equal(cell.attrs.colSpan, 2);
  assert.deepEqual(cell.children[0].attrs.padding, { x: '3px', top: 0, y: 2 });
  assert.equal(cell.children[0].children[0].attrs.color, '#abc');
});

test('local controls update only declared widget state and retain the original source', () => {
  const source = '{@body const [count,setCount]=DIL.useState(0);}\n' +
    '{@body const [visible,setVisible]=DIL.useState(true);}\n' +
    '<box><button onClick={()=>setCount(count+1)}>More {count}</button>' +
    '<checkbox checked={visible} onChange={setVisible}/>{#if visible}<text>Shown</text>{/if}</box>';
  const model = parseLocalWidgetSource(source);
  assert.equal(model.children[0].children[0].attrs.nextValue, 1);
  const [changed] = evaluateLocalWidget(model, { count: 3, visible: false });
  assert.deepEqual(changed.children.map(child => child.tag), ['button', 'checkbox']);
  assert.equal(changed.children[0].attrs.nextValue, 4);
  assert.equal(model.source, source);
  assert.throws(() => evaluateLocalWidget(model, { count: '3' }));
});

test('invalid rich layout preserves its source, valid sibling and surrounding literal code', () => {
  const invalid = '<box>{#if true}first{:else}second{:else}third{/if}</box>';
  const sibling = '<caption>Still visible</caption>';
  const literal = '```html\n' + sibling + '\n```';
  const parsed = prepareRichMarkdown([invalid, sibling, literal].join('\n\n'), { preserveRejected: true });
  const records = [...parsed.records.values()];
  assert.equal(records.length, 2);
  assert.equal(records[0].kind, 'inert-source');
  assert.equal(records[0].source, invalid);
  assert.equal(records[1].tag, 'caption');
  assert.ok(parsed.content.includes(literal));
});

test('Reader export and native OpenAI paths resolve only the saved message for this turn', () => {
  const url = 'https://images.example.test/lamp.png';
  const body = { content_type: 'reasoning_recap', content: 'Recap.' };
  const raw = { mapping: { one: { message: {
    id: 'msg-a', author: { role: 'assistant' }, content: body,
    metadata: { content_references: [{ type: 'image_group', images: [{ image_result: { content_url: url } }] }] },
  } } } };
  const turn = { ai: JSON.stringify(body, null, 2), source_message_id: 'msg-a', source_node_id: 'one' };
  const exported = { mode: 'server', provider: 'openai', turns: [turn], raw };
  for (const original of [raw, exported, { ...exported, mode: 'local' }]) {
    const lookup = createRichContextResolver({ raw: original });
    assert.equal(lookup(turn).imageGroups[0].images[0].contentUrl, url);
    assert.equal(lookup({ ...turn, source_message_id: 'msg-b' }).imageGroups, undefined);
    assert.equal(lookup({ ...turn, source_node_id: 'two' }).imageGroups, undefined);
    assert.equal(createReasoningReader(original)(turn), 'Recap.');
  }
  const unrelated = createRichContextResolver({ raw: { unrelated: exported } });
  assert.equal(unrelated(turn).imageGroups, undefined);
});
