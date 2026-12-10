import test from 'node:test';
import assert from 'node:assert/strict';
import {marked} from 'marked';
import {spawnSync} from 'node:child_process';
import {prepareRichMarkdown,RICH_LIMITS} from '../client/src/enhanced-renderer/rich-parser.js';
import {workshop,request,withColdClock} from './fixtures/cold-rich-markdown.mjs';

test('cold first pass retains Markdown for a moderately long answer and the authored request token',()=>{
  assert.ok(workshop.length > 8000 && workshop.length < 12000);
  const result = withColdClock(()=>prepareRichMarkdown(workshop,{preserveRejected:true}));
  assert.ok(!result.literalOnly,'ordinary paragraphs exhausted the parser deadline before the request was reached');
  assert.equal(result.content,workshop);
  assert.equal(result.records.size,0);
  const tokens = marked.lexer(result.content);
  const codes = tokens.filter(token=>token.type==='code');
  assert.deepEqual(codes.map(token=>[token.lang,token.text]),[['json',request]]);
  assert.equal(tokens.filter(token=>token.type==='table')[0].rows.length,12);
  assert.deepEqual(tokens.filter(token=>token.type==='heading').map(t=>t.text),['Preparing bound specimens','Measurement register']);
});

test('a cold high-density source containing a similar request stays complete and inspectable',()=>{
  const dense = workshop + '\n\n' + '<'.repeat(RICH_LIMITS.nodes+1);
  const result=withColdClock(()=>prepareRichMarkdown(dense,{preserveRejected:true}));
  assert.equal(result.literalOnly,true);
  assert.equal(result.content,dense);
  assert.equal(result.records.size,0);
});

test('long fenced answers still check table padding and route embedded rich blocks through their parsers',()=>{
  const columns = Array.from({length:16},(_,i)=>'Col '+i);
  const sparseTable = ['| '+columns.join(' | ')+' |','| '+columns.map(()=> '---').join(' | ')+' |',
    ...Array(24).fill('| Only one cell |')].join('\n');
  const blocks=[
    [sparseTable,undefined],
    ['<box><text>Archive note</text></box>','component'],
    ['~~~xaitask\n{"name":"Archive note","prompt":"Bound plates","cadence":"daily"}\n~~~','grok'],
  ];
  for(const [extra,kind] of blocks){
    const source=workshop+'\n\n'+extra;
    if(kind){
      const result=prepareRichMarkdown(source,{preserveRejected:true});
      assert.ok([...result.records.values()].some(record=>record.kind===kind));
    }
    const now=Date.now;
    let checks=0;
    try{
      // Initial admission is timely, the full Markdown/rich walk runs out of time.
      Date.now=()=>++checks<=2?0:(checks-2)*(RICH_LIMITS.milliseconds+1);
      const expired=prepareRichMarkdown(source,{preserveRejected:true});
      assert.equal(expired.literalOnly,true);
      assert.equal(expired.content,source);
      assert.equal(expired.records.size,0);
    }finally{Date.now=now;}
  }
});

test('first opening bounded native paragraphs retains the individual widgets across a scheduler pause', () => {
  const widget = (family, value) => '\uE200' + family + '\uE202' + JSON.stringify(value) + '\uE201';
  const sources = [
    Array.from({length:17}, (_, index) => [
      '## Plate ' + index,
      widget('genui', {measurements:{rows:[index,index+1], label:'Width'}}),
    ].join('\n\n')).join('\n\n'),
    [
      'The **plate register** records the folios.',
      '| Plate | Source |\n| --- | --- |\n| One | [Index](https://example.org/plate) |',
      'First ' + widget('genui',{citation:{ref:'index-one'}}) + ' then ' +
        widget('genui',{citation:{ref:'index-two'}}) + ' and ' + widget('genui',{citation:{ref:'index-three'}}),
      'The remaining sheets follow.',
    ].join('\n\n'),
  ];
  for (const [index, source] of sources.entries()) {
    const originalNow=Date.now;
    let result, time=0;
    try {
      Date.now=() => (time+=RICH_LIMITS.milliseconds+1);
      result=prepareRichMarkdown(source,{preserveRejected:true});
    } finally {Date.now=originalNow;}
    assert.ok(!result.literalOnly);
    assert.equal(result.records.size,index===0?17:3);
    const tokens=marked.lexer(result.content);
    if(index===0) assert.equal(tokens.filter(t=>t.type==='heading').length,17);
    else assert.equal(tokens.find(t=>t.type==='table').rows.length,1);
    let cursor=0;
    for(const record of result.records.values()){
      assert.equal(typeof record.source,'string');
      const at=source.indexOf(record.source,cursor);
      assert.ok(at>=cursor);
      cursor=at+record.source.length;
    }
  }
});

test('ordinary code and unsupported native forms keep the existing timed parser', () => {
  const citation='\uE200genui\uE202{"citation":{"ref":"index"}}\uE201';
  const examples=[
    '`Read '+citation+' here`',
    '[Source '+citation+'](https://example.org)',
    '    '+citation,
    citation.repeat(33),
    '\uE200genui\uE202{"a":1,"a":2}\uE201',
    '\uE200genui\uE202{"a":'+ '['.repeat(25)+'1'+']'.repeat(25)+'}\uE201',
  ];
  for (const source of examples) {
    const savedNow=Date.now;
    let elapsed=0, result;
    try {
      Date.now=()=> (elapsed+=RICH_LIMITS.milliseconds+1);
      result=prepareRichMarkdown(source,{preserveRejected:true});
    } finally {Date.now=savedNow;}
    assert.equal(result.literalOnly,true);
    assert.equal(result.content,source);
    assert.equal(result.records.size,0);
  }
});

test('Enhanced native resources retain their typed representation and exact source', () => {
  const cases = [
    ['filecite\uE202turn0file0\uE205L2-L4', 'Cite'],
    ['image_group\uE202{"query":["folio"]}', 'AsyncImageGroup'],
    ['product_entity\uE202{"name":"Folio"}', 'Entity'],
    ['url\uE202Folio\uE205https://example.org/folio', 'Link'],
  ];
  for (const [payload, tag] of cases) {
    const raw = '\uE200' + payload + '\uE201';
    const result = prepareRichMarkdown(raw);
    assert.deepEqual([...result.records.values()].map(node => [node.tag, node.source]), [[tag, raw]]);
  }
});

test('punctuated code-fence languages finish within an outer process deadline', () => {
  const script = [
    "import assert from 'node:assert/strict';",
    "import {marked} from 'marked';",
    "import {prepareRichMarkdown} from './client/src/enhanced-renderer/rich-parser.js';",
    "const prepared = prepareRichMarkdown(process.argv[1], {preserveRejected: true});",
    "assert.ok(!prepared.literalOnly);",
    "const tokens = marked.lexer(prepared.content);",
    "assert.equal(tokens[0].lang, 'c++');",
    "assert.equal(tokens[0].text, 'int main() { return 0; }');",
    "assert.equal(tokens.at(-1).text, 'Following paragraph.');",
  ].join('\n');
  const source = ['```c++', 'int main() { return 0; }', '```', '', 'Following paragraph.'].join('\n');
  const run = spawnSync(process.execPath, ['--input-type=module', '--eval', script, source], {
    cwd: new URL('../', import.meta.url), encoding: 'utf8', timeout: 5000, killSignal: 'SIGKILL',
  });
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stderr);
});
