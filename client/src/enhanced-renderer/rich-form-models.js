// Data adapters for archived form layouts. All displayed labels and rows
// come from the message. A form is interactive only if its complete layout,
// bindings and state transitions agree with one of the supported contracts.
const MAX_SOURCE = 64 * 1024;
const MAX_ROWS = 64;
const field = value => typeof value === 'string' && value.length > 0 && value.length <= 2048;
const fail = () => { throw new SyntaxError('Unsupported archived form'); };
const check = value => { if (!value) fail(); };
const quoted = char => char === '"' || char === "'" || char === '`';

// Compare tokens without rewriting string or template-literal content.
function compact(source) {
  let output = '', quote = '';
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (!quote && /\s/.test(c)) {
      const previous = source[i - 1] || '';
      while (i + 1 < source.length && /\s/.test(source[i + 1])) i++;
      if (/[\w$]/.test(previous) && /[\w$]/.test(source[i + 1] || '')) output += ' ';
    } else {
      output += c;
      if (quote && c === '\\') { check(i + 1 < source.length); output += source[++i]; }
      else if (c === quote) quote = '';
      else if (!quote && quoted(c)) quote = c;
    }
  }
  check(!quote);
  return output;
}

function tokenize(source) {
  let i = 0;
  const out = [];
  function ws() { while (i < source.length && /\s/.test(source[i])) i++; }
  function name() {
    const start = i;
    while (i < source.length && /[A-Za-z0-9-]/.test(source[i])) i++;
    check(i > start && i - start <= 40);
    return source.slice(start, i);
  }
  function stringEnd(quote) {
    while (i < source.length) {
      const c = source[i++];
      if (c === '\\') i++;
      else if (c === quote) return;
    }
    fail();
  }
  function braces() {
    const start = ++i;
    let depth = 1;
    while (i < source.length) {
      const c = source[i++];
      if (quoted(c)) stringEnd(c);
      else if (c === '{') check(++depth <= 24);
      else if (c === '}' && --depth === 0) return source.slice(start, i - 1);
    }
    fail();
  }
  while (i < source.length) {
    check(out.length < 384);
    ws(); if (i === source.length) break;
    if (source[i] === '{') { out.push({ type: 'expr', value: braces() }); continue; }
    if (source[i] !== '<') {
      const start = i;
      while (i < source.length && source[i] !== '<' && source[i] !== '{') i++;
      out.push({type:'text', value:source.slice(start,i).trim()});
      continue;
    }
    i++;
    if (source[i] === '/') { i++; const label=name(); ws(); check(source[i++] === '>'); out.push({type:'/'+label}); continue; }
    const tag = name(), attrs = new Map();
    while (i < source.length) {
      const previous = i;
      ws();
      if (source[i] === '>' || source.startsWith('/>',i)) break;
      check(i > previous && attrs.size < 24);
      const key = name(); check(!attrs.has(key));
      const afterName = i; ws();
      if (source[i] !== '=') { i = afterName; attrs.set(key,''); continue; }
      i++; ws();
      if (source[i] === '{') { attrs.set(key,'{'+compact(braces())+'}'); continue; }
      const quote = source[i++];
      check(quote === '"' || quote === "'");
      const start = i; stringEnd(quote);
      const literal = source.slice(start,i-1);
      // Quoted text must never satisfy a required expression binding.
      check(!literal.startsWith('{'));
      attrs.set(key,literal);
    }
    const single = source[i] === '/';
    if (single) i++;
    check(source[i++] === '>');
    out.push({type:tag+(single?'/':''), attrs});
  }
  return out;
}

// $ slots capture visible text, @ slots capture expressions, and : slots name
// an element whose dynamic attributes must be checked. Each schema consumes
// every token, including the closing tag of the outer card.
const checklistShape = `
  box row $title text $subtitle /text /row @data @state box @each row:row
  checkbox/:check box row text:label @itemTitle /text text @priority /text /row
  text @detail /text /box /row @end /box divider/ row text @count $of @length $completed /text
  button:copy icon/:copyIcon $copyLabel /button /row /box`;
const progressChecklistShape = `
  @data @state card row title $title /title spacer/ caption @count $slash @length /caption /row
  box box/:fill /box @each checkbox:check $bold @label $endBold caption @detail /caption
  /checkbox @end /card`;
const progressPresentation = {
  card: {gap:'{3}'},
  title: {size:'md'},
  box: {height:'6px', radius:'full', background:'surface-tertiary', clip:'{true}'},
  'box/': {height:'6px', radius:'full', background:'#269b65'},
};
const scoreShape = `
  @data @state @total box row text $title /text button:reset icon/:resetIcon $resetLabel /button /row
  table table-row table-cell text $criterion /text /table-cell table-cell text $left /text /table-cell
  table-cell text $right /text /table-cell /table-row @each table-row table-cell box text
  @itemName $open @weight $close /text caption @detail /caption /box /table-cell @columns table-cell box row
  button:decrement icon/:minusIcon /button text @score /text button:increment icon/:plusIcon /button
  /row /box /table-cell @endColumns /table-row @endRows /table divider/ grid
  grid-item box caption $leftCaption /caption title @leftTotal text $leftMax /text /title box box/:leftFill /box /box /grid-item
  grid-item box caption $rightCaption /caption title @rightTotal text $rightMax /text /title box box/:rightFill /box /box /grid-item
  /grid button:copy icon/:copyIcon $copyLabel /button /box`;

const presentation = new Set(['align','justify','width','height','flex','radius','background','color','variant','size','weight','gap','padding','columns','name','uniform','block','border','clip','tabularNums','inline']);
function readShape(tokens, shape, allowedPresentation) {
  const terms = shape.trim().split(/\s+/), slots = Object.create(null), dynamic = [];
  check(tokens.length === terms.length);
  terms.forEach((term, i) => {
    const token=tokens[i];
    if (term.startsWith('@') || term.startsWith('$')) {
      check(token.type === (term[0] === '@' ? 'expr' : 'text'));
      slots[term.slice(1)] = token.value;
    } else {
      const [tag,slot] = term.split(':');
      check(token.type === tag);
      if (slot) slots[slot] = token.attrs;
      for (const [key,val] of token.attrs || []) {
        if (allowedPresentation && presentation.has(key) && !(slot === 'fill' && key === 'width')) {
          check(allowedPresentation[tag]?.[key] === val);
        }
        if (!presentation.has(key) || val.startsWith('{') && !/^\{(?:\d+|true|false)\}$/.test(val)) {
          check(slot);
          dynamic.push([token.attrs,key]);
        }
      }
    }
  });
  // Each non-presentation field must be explicitly accounted for below.
  slots.dynamic = dynamic;
  return slots;
}
function attribute(slots, node, key, expected) {
  check(slots[node].get(key) === expected);
  slots.dynamic = slots.dynamic.filter(([attrs,k]) => attrs !== slots[node] || k !== key);
}
function rowsOf(raw, parseLiteral, name, keys) {
  const match = raw.trim().match(/^@body\s+const\s+([A-Za-z_$][\w$]*)\s*=\s*([\s\S]+?)\s*;?$/);
  check(match && match[1] === name);
  const rows = parseLiteral(match[2]);
  check(Array.isArray(rows) && rows.length > 0 && rows.length <= MAX_ROWS);
  for (const row of rows) {
    check(row && typeof row === 'object' && !Array.isArray(row) && Object.keys(row).length === keys.length);
    for (const key of keys) check(Object.hasOwn(row,key) && (key === 'weight' ? Number.isInteger(row.weight) && row.weight > 0 && row.weight <= 100 : field(row[key])));
  }
  return rows;
}
function initialState(raw,name,setter,parseLiteral) {
  const re=new RegExp('^@body const\\['+name+','+setter+'\\]=DIL\\.useState\\(([\\s\\S]+)\\);?$');
  const match=compact(raw).match(re); check(match);
  const result=parseLiteral(match[1]); check(Array.isArray(result));
  return result;
}
function expressions(slots, expected) {
  for (const [name,value] of Object.entries(expected)) check(compact(slots[name]) === value);
}
function checkedIndexes(indexes, rows) {
  return indexes.length <= rows.length && new Set(indexes).size === indexes.length &&
    indexes.every(i => Number.isInteger(i) && i >= 0 && i < rows.length);
}
function checklist(slots, parseLiteral) {
  const rows=rowsOf(slots.data, parseLiteral,'priorities',['title','priority','detail']);
  const checked=initialState(slots.state,'completed','setCompleted',parseLiteral);
  check(checkedIndexes(checked, rows));
  expressions(slots,{each:'#each priorities as item,i',end:'/each',itemTitle:'item.title',priority:'item.priority',detail:'item.detail',count:'completed.length',length:'priorities.length'});
  attribute(slots,'row','key','{i}');
  attribute(slots,'check','checked','{completed.includes(i)}');
  attribute(slots,'check','onChange','{v=>setCompleted(old=>v?[...old,i]:old.filter(x=>x!==i))}');
  attribute(slots,'check','lineThrough','{false}');
  attribute(slots,'label','color','{completed.includes(i)?"tertiary":"default"}');
  attribute(slots,'copy','onClick','{()=>GenUI.copy(priorities.map((p,i)=>`${completed.includes(i)?"[x]":"[ ]"} ${p.title}: ${p.detail}`).join("\\n"))}');
  attribute(slots,'copyIcon','name','copy');
  check(slots.dynamic.length === 0 && slots.title.startsWith('**') && slots.title.endsWith('**'));
  const title=slots.title.slice(2,-2);
  check([title,slots.subtitle,slots.copyLabel,slots.of,slots.completed].every(field));
  return {form:'checklist',title,subtitle:slots.subtitle,of:slots.of,completed:slots.completed,copyLabel:slots.copyLabel,rows,checked};
}

function progressChecklist(slots, parseLiteral) {
  const loop = compact(slots.each).match(/^#each ([A-Za-z_$][\w$]*) as ([A-Za-z_$][\w$]*),([A-Za-z_$][\w$]*)$/);
  const stateDecl = compact(slots.state).match(/^@body const\[([A-Za-z_$][\w$]*),([A-Za-z_$][\w$]*)\]=DIL\.useState\(([\s\S]+)\);?$/);
  check(loop && stateDecl);
  const [, list, item, index] = loop;
  const [, state, setter, initial] = stateDecl;
  const rows = rowsOf(slots.data, parseLiteral, list, ['name','desc']);
  const checked = parseLiteral(initial);
  check(Array.isArray(checked) && checkedIndexes(checked, rows));
  check(field(slots.title) && slots.slash === '/' && slots.bold === '**' && slots.endBold === '**');
  expressions(slots, {count: state+'.length', length: list+'.length', label: item+'.name', detail: item+'.desc', end:'/each'});

  // Match the bindings on both sides of the selection update. Only this
  // declarative contract is supported; the native checkbox owns the state.
  const change = slots.check.get('onChange') || '';
  const outer = change.match(/^\{([A-Za-z_$][\w$]*)=>([A-Za-z_$][\w$]*)\(([A-Za-z_$][\w$]*)=>/);
  const filter = change.match(/\.filter\(([A-Za-z_$][\w$]*)=>/);
  check(outer && filter && outer[2] === setter);
  const [, value, , previous] = outer, entry = filter[1];
  const names = [list, item, index, state, setter, value, previous, entry];
  check(new Set([list, state, setter]).size === 3 && item !== index &&
    ![item, index].includes(state) && ![item, index].includes(setter) &&
    value !== setter && value !== index && previous !== value && previous !== index && entry !== index);
  check(names.every(name => name.length <= 64 &&
    !['__proto__','prototype','constructor','DIL','GenUI','window','globalThis','this'].includes(name)));
  attribute(slots,'check','key','{'+index+'}');
  attribute(slots,'check','checked','{'+state+'.includes('+index+')}');
  attribute(slots,'check','onChange','{'+value+'=>'+setter+'('+previous+'=>'+value+'?[...'+previous+','+index+']:'+previous+'.filter('+entry+'=>'+entry+'!=='+index+'))}');
  const width = slots.fill.get('width') || '';
  const interpolation = width.match(/^\{`\$\{([^{}]+)\}%`\}$/);
  check(interpolation && compact(interpolation[1]) === state+'.length/'+list+'.length*100');
  attribute(slots,'fill','width',width);
  check(slots.dynamic.length === 0);
  return {form:'checklist', presentation:'progress', title:slots.title, checked,
    rows:rows.map(row => ({title:row.name, detail:row.desc}))};
}
function scorecard(slots, parseLiteral) {
  const rows=rowsOf(slots.data,parseLiteral,'criteria',['name','weight','detail']);
  const scores=initialState(slots.state,'scores','setScores',parseLiteral);
  check(scores.length===rows.length && scores.every((r,i)=>Array.isArray(r) && r.length===2 && r.every(v=>Number.isInteger(v) && v>=0 && v<=rows[i].weight)));
  expressions(slots,{total:'@body const total=col=>criteria.reduce((s,c,i)=>s+scores[i][col],0)',each:'#each criteria as c,i',columns:'#each[0,1]as m',
    itemName:'c.name',weight:'c.weight',detail:'c.detail',score:'scores[i][m]',endColumns:'/each',endRows:'/each',leftTotal:'total(0)',rightTotal:'total(1)'});
  check(slots.open==='(' && slots.close===')' && /^\/\s*100$/.test(slots.leftMax) && /^\/\s*100$/.test(slots.rightMax) && rows.reduce((a,r)=>a+r.weight,0)===100);
  attribute(slots,'resetIcon','name','rotate-ccw'); attribute(slots,'copyIcon','name','copy');
  attribute(slots,'minusIcon','name','minus'); attribute(slots,'plusIcon','name','plus');
  attribute(slots,'reset','onClick','{()=>setScores(criteria.map(()=>[0,0]))}');
  attribute(slots,'decrement','disabled','{scores[i][m]===0}');
  attribute(slots,'increment','disabled','{scores[i][m]===c.weight}');
  attribute(slots,'decrement','onClick','{()=>setScores(prev=>prev.map((r,k)=>k===i?r.map((v,j)=>j===m?Math.max(0,v-1):v):r))}');
  attribute(slots,'increment','onClick','{()=>setScores(prev=>prev.map((r,k)=>k===i?r.map((v,j)=>j===m?Math.min(c.weight,v+1):v):r))}');
  attribute(slots,'leftFill','width','{`${total(0)}%`}'); attribute(slots,'rightFill','width','{`${total(1)}%`}');
  const callback=slots.copy.get('onClick') || '';
  const header=callback.match(/^\{\(\)=>GenUI\.copy\(\[("(?:[^"\\]|\\.)*"),/);check(header);
  const copyTitle=parseLiteral(header[1]); check(field(copyTitle));
  const names=[slots.left,slots.right];
  check(names.every(n=>field(n) && !/[{}`\\$\n\r]/.test(n)));
  const rowText = '`${c.name} (max ${c.weight}): '+names[0]+' ${scores[i][0]}, '+names[1]+' ${scores[i][1]}`';
  const totalText = '`TOTAL: '+names[0]+' ${total(0)}/100 | '+names[1]+' ${total(1)}/100`';
  attribute(slots,'copy','onClick','{()=>GenUI.copy(['+header[1]+',"",...criteria.map((c,i)=>'+rowText+'),"",'+totalText+'].join("\\n"))}');
  check(slots.dynamic.length===0 && [slots.title,slots.criterion,slots.leftCaption,slots.rightCaption,slots.resetLabel,slots.copyLabel].every(field));
  return {form:'scorecard',title:slots.title,criterion:slots.criterion,names,captions:[slots.leftCaption,slots.rightCaption],resetLabel:slots.resetLabel,copyLabel:slots.copyLabel,copyTitle,rows,scores};
}
export function parseArchivedForm(source, parseLiteral) {
  if (source.length > MAX_SOURCE || !/\bDIL\s*\.\s*useState\s*\(/.test(source)) return null;
  try {
    let form;
    if (source.startsWith('<box') && /<checkbox\s/.test(source)) form=checklist(readShape(tokenize(source),checklistShape),parseLiteral);
    else if (source.startsWith('{@body') && /<card[\s>]/.test(source) && /<checkbox\s/.test(source)) form=progressChecklist(readShape(tokenize(source),progressChecklistShape,progressPresentation),parseLiteral);
    else if (source.startsWith('{@body') && /<table-row[\s>]/.test(source)) form=scorecard(readShape(tokenize(source),scoreShape),parseLiteral);
    if (form) return {kind:'archived-form',model:form,source,inline:false};
  } catch { /* Preserve the entire source if any saved operation differs. */ }
  return null;
}
