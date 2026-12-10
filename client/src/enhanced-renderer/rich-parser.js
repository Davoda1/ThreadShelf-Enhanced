/** Reader-owned, bounded, data-only adapters for the evidenced export vocabulary.
 * This is deliberately not JSX, HTML, Svelte, or a JavaScript interpreter.
 * All representations are transient; nothing here writes back to a message.
 */
import { marked } from 'marked';
import { safeImageUrl } from './images.js';
import { parseArchivedForm } from './rich-form-models.js';
import { savedWrapperOpening, savedWrapperRanges, savedWrapperNode, savedBrowserStatus } from './rich-export-blocks.js';
import { grokAt, grokFenceAt } from './grok-renderer.js';
import { parseLocalExpression, resolveLocalExpression } from './rich-expressions.js';
import { productFieldBinding } from './rich-products.js';
import { SAFE_HTML_TAGS } from './safe-html.js';

export const RICH_LIMITS = Object.freeze({
  message: 2 * 1024 * 1024, span: 256 * 1024, depth: 24, nodes: 4096,
  values: 20000, string: 32768, iterations: 512, array: 512,
  output: 1024 * 1024, fragments: 256, operations: 1000000, milliseconds: 300,
});
const TAGS = new Set(['card', 'spacer', 'box', 'row', 'text', 'title', 'caption', 'badge', 'slider', 'divider', 'icon', 'grid', 'grid-item', 'table', 'table-row', 'table-cell', 'list', 'list-item', 'label', 'Entity', 'AsyncImage', 'AsyncImageGroup', 'Chart', 'Cite', 'Link', 'svg']);
const GROK_TAGS = new Set(['grok:render','grok:richcontent','grok','grok-card','grok-card-list','grok-generated-images','grok-file-card-group','xaiArtifact','xai:tool_usage_card','image-card','file-mention']);
const INLINE = new Set(['Entity', 'Cite', 'Link', 'icon', 'badge']);
const FORBIDDEN = new Set(['__proto__', 'prototype', 'constructor']);
const ENUMS = Object.freeze({
  align: ['start', 'center', 'end', 'stretch', 'baseline'], justify: ['start', 'center', 'end', 'between'],
  direction: ['row', 'column'], wrap: ['wrap', 'nowrap'], radius: ['2xs', 'xs', 'sm', 'md', 'lg', 'xl', 'full'],
  marker: ['number'], connector: ['solid'],
  weight: ['normal', 'medium', 'semibold', 'bold'], textAlign: ['start', 'left', 'center', 'right', 'end'],
  color: ['default', 'secondary', 'tertiary', 'subtle', 'success', 'info', 'warning', 'danger', 'error'],
});
const PROPS = Object.freeze({
  card: ['gap'], spacer: [],
  box: ['key', 'gap', 'width', 'height', 'size', 'minWidth', 'align', 'flex', 'border', 'radius', 'padding', 'justify', 'background', 'clip', 'direction'],
  row: ['key', 'align', 'gap', 'justify', 'wrap', 'width', 'height'], text: ['color', 'size', 'weight', 'tabularNums', 'textAlign', 'lineThrough'],
  badge: ['color'], slider: ['min', 'max', 'step', 'value', 'onChange', 'marks'],
  title: ['size', 'color', 'tabularNums'], caption: ['textAlign'], divider: ['color'], grid: ['columns', 'rows', 'gap', 'rowGap', 'columnGap'],
  'grid-item': ['colSpan', 'rowSpan'], table: [], 'table-row': [],
  'table-cell': ['align','verticalAlign','colSpan','rowSpan','width','padding'], list: ['marker', 'connector', 'gap'], 'list-item': [], label: [], icon: ['name', 'color', 'size', 'inline', 'weight'], Entity: ['category', 'value', 'disambig', 'ref'],
  Link: ['url', 'title'], Cite: ['ref', 'refs'], Chart: ['content'],
  AsyncImage: ['query', 'ref', 'src', 'url', 'aspectRatio', 'width', 'maxWidth', 'fit'], AsyncImageGroup: ['query', 'aspectRatio', 'layout'],
});
const localControlProps = Object.freeze({
  button: ['onClick','disabled'], input: ['value','onChange','placeholder','disabled'],
  checkbox: ['checked','onChange','label','disabled'], textarea: ['value','onChange','placeholder','disabled'],
});
function localControlTag(source, position) {
  return source.slice(position, position + 16).match(/^<(button|input|textarea|checkbox)(?=[\s/>])/)?.[1];
}
function boundedState(value) {
  return (Number.isFinite(value) && Math.abs(value) <= 1000000) || typeof value === 'boolean' ||
    (typeof value === 'string' && value.length <= 4096);
}
function localControlBinding(key, source, b) {
  if (key === 'onClick') {
    const call = /^\(\s*\)\s*=>\s*([A-Za-z_]\w*)\s*\(([\s\S]+)\)$/.exec(source.trim());
    if (!call) fail('Expected a local setter call');
    keyCheck(call[1]);
    return {expression:'local-click', setter:call[1], value:expression(call[2], b)};
  }
  const change = /^(?:\(\s*([A-Za-z_]\w*)\s*\)|([A-Za-z_]\w*))\s*=>\s*([A-Za-z_]\w*)\s*\(\s*([A-Za-z_]\w*)\s*\)$/.exec(source.trim());
  if (change) {
    if ((change[1] ?? change[2]) !== change[4]) fail('Expected the supplied control value');
    keyCheck(change[3]);
    return {expression:'binding', path:[change[3]]};
  }
  return expression(source, b);
}
const own = (value, key) => value !== null && typeof value === 'object' && Object.hasOwn(value, key);
const plainRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value) && [null, Object.prototype].includes(Object.getPrototypeOf(value));
const fail = (message) => { throw new SyntaxError(message); };
function budget() {
  return { started: Date.now(), operations: 0, nodes: 0, values: 0, iterations: 0, output: 0, fragments: 0, codeCache: new WeakMap() };
}
function tick(b, kind, amount = 1) {
  b.operations += amount;
  if (kind) b[kind] += amount;
  if (b.operations > RICH_LIMITS.operations || (kind && b[kind] > RICH_LIMITS[kind])) fail('Rich content budget exceeded');
  if ((b.operations & 255) === 0 && Date.now() - b.started > RICH_LIMITS.milliseconds) fail('Rich content time budget exceeded');
}
function depthCheck(depth) { if (depth > RICH_LIMITS.depth) fail('Rich content nesting limit exceeded'); }
function keyCheck(key) { if (FORBIDDEN.has(key)) fail('Forbidden property'); }

// Local bindings can share nested data. Never serialize that graph merely to
// measure it: a short sequence of aliases can expand exponentially in JSON.
// Charge each emitted value before descending, without constructing output.
function countAttributeOutput(value, b, depth = 0, active = new WeakSet()) {
  depthCheck(depth); tick(b);
  if (value === null) { tick(b, 'output', 4); return; }
  if (typeof value === 'boolean') { tick(b, 'output', value ? 4 : 5); return; }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail('Non-finite attribute value');
    tick(b, 'output', String(value).length); return;
  }
  if (typeof value === 'string') {
    if (value.length > RICH_LIMITS.string) fail('Literal string limit exceeded');
    let length = 2;
    for (let i = 0; i < value.length; i++) {
      tick(b); const code = value.charCodeAt(i);
      if (code === 34 || code === 92 || [8, 9, 10, 12, 13].includes(code)) length += 2;
      else if (code < 32) length += 6;
      else if (code >= 0xd800 && code <= 0xdbff && value.charCodeAt(i + 1) >= 0xdc00 && value.charCodeAt(i + 1) <= 0xdfff) { length += 2; i++; }
      else if (code >= 0xd800 && code <= 0xdfff) length += 6;
      else length++;
    }
    tick(b, 'output', length); return;
  }
  if (!(Array.isArray(value) || plainRecord(value)) || active.has(value)) fail('Invalid local attribute data');
  const keys = Object.keys(value);
  if (keys.length > RICH_LIMITS.array || (Array.isArray(value) && value.length > RICH_LIMITS.array)) fail('Attribute data limit exceeded');
  active.add(value); tick(b, 'output', 2 + Math.max(0, keys.length - 1));
  for (const key of keys) {
    keyCheck(key);
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail('Accessor is not local data');
    if (!Array.isArray(value)) { countAttributeOutput(key, b, depth + 1, active); tick(b, 'output', 1); }
    countAttributeOutput(descriptor.value, b, depth + 1, active);
  }
  active.delete(value);
}

class LiteralParser {
  constructor(source, b) { this.source = source; this.pos = 0; this.b = b; }
  ws() { while (/\s/.test(this.source[this.pos] || '') && this.pos < this.source.length) { this.pos++; tick(this.b); } }
  string() {
    const quote = this.source[this.pos++]; let result = '';
    while (this.pos < this.source.length) {
      tick(this.b);
      const c = this.source[this.pos++];
      if (c === quote) { if (result.length > RICH_LIMITS.string) fail('Literal string limit exceeded'); return result; }
      if (c === '\\') {
        const e = this.source[this.pos++];
        if (e === 'u') {
          const hex = this.source.slice(this.pos, this.pos + 4);
          if (!/^[a-fA-F0-9]{4}$/.test(hex)) fail('Invalid Unicode escape');
          result += String.fromCharCode(parseInt(hex, 16)); this.pos += 4;
        } else {
          const escapes = { '"': '"', "'": "'", '\\': '\\', '/': '/', n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };
          if (!Object.hasOwn(escapes, e)) fail('Invalid literal escape');
          result += escapes[e];
        }
      } else {
        if (c.charCodeAt(0) < 32) fail('Control character in literal');
        result += c;
      }
      if (result.length > RICH_LIMITS.string) fail('Literal string limit exceeded');
    }
    fail('Unterminated literal string');
  }
  value(depth = 0) {
    depthCheck(depth); tick(this.b, 'values'); this.ws();
    const c = this.source[this.pos];
    if (c === '"' || c === "'") return this.string();
    if (c === '[') {
      this.pos++; const result = []; this.ws();
      while (this.source[this.pos] !== ']') {
        if (result.length >= RICH_LIMITS.array) fail('Literal array limit exceeded');
        result.push(this.value(depth + 1)); this.ws();
        if (this.source[this.pos] === ']') break;
        if (this.source[this.pos++] !== ',') fail('Expected array comma');
        this.ws();
      }
      this.pos++; return result;
    }
    if (c === '{') {
      this.pos++; const result = Object.create(null); this.ws();
      while (this.source[this.pos] !== '}') {
        let key;
        if (this.source[this.pos] === '"' || this.source[this.pos] === "'") key = this.string();
        else {
          const match = this.source.slice(this.pos).match(/^[A-Za-z_$][A-Za-z0-9_$]*/);
          if (!match) fail('Expected literal object key');
          key = match[0]; this.pos += key.length;
        }
        keyCheck(key); if (Object.hasOwn(result, key)) fail('Duplicate literal key');
        this.ws(); if (this.source[this.pos++] !== ':') fail('Expected object colon');
        result[key] = this.value(depth + 1); this.ws();
        if (this.source[this.pos] === '}') break;
        if (this.source[this.pos++] !== ',') fail('Expected object comma');
        this.ws();
      }
      this.pos++; return result;
    }
    const keyword = this.source.slice(this.pos).match(/^(true|false|null)(?![A-Za-z0-9_$])/);
    if (keyword) { this.pos += keyword[0].length; return keyword[0] === 'null' ? null : keyword[0] === 'true'; }
    const number = this.source.slice(this.pos).match(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/);
    if (number) { this.pos += number[0].length; const n = Number(number[0]); if (!Number.isFinite(n)) fail('Non-finite number'); return n; }
    fail('Expected literal data');
  }
}
export function parseLiteral(source, sharedBudget) {
  const s = String(source); if (s.length > RICH_LIMITS.span) fail('Literal input limit exceeded');
  const parser = new LiteralParser(s, sharedBudget || budget());
  const result = parser.value(); parser.ws(); if (parser.pos !== s.length) fail('Expressions are not literal data');
  return result;
}
function expression(source, b) {
  return parseLocalExpression(source, { limits: RICH_LIMITS, tick: (kind, amount) => tick(b, kind, amount), depthCheck });
}
function resolve(expr, env, b) {
  return resolveLocalExpression(expr, env, { limits: RICH_LIMITS, tick: (kind, amount) => tick(b, kind, amount), depthCheck });
}
export function safeRichUrl(value) {
  // eslint-disable-next-line no-control-regex -- Reject control characters in archive URLs.
  if (typeof value !== 'string' || value.length > 4096 || !/^(?:https?:\/\/|mailto:)/i.test(value) || /[\\\s\u0000-\u001f\u007f]/.test(value)) return null;
  try { const u = new URL(value); return ['https:', 'http:', 'mailto:'].includes(u.protocol) ? value : null; } catch { return null; }
}
function dimensions(value) {
  if (typeof value !== 'string') return false;
  const m = value.match(/^(\d+(?:\.\d+)?)(px|%)$/);
  return !!m && Number(m[1]) <= (m[2] === '%' ? 100 : 2048);
}
function explicitColor(value) {
  if (typeof value !== 'string') return false;
  if (/^#(?:[a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(value)) return true;
  const match = /^rgb(a?)\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*((?:0|1)(?:\.\d+)?|\.\d+)\s*)?\)$/.exec(value);
  return !!match && Boolean(match[1]) === (match[5] !== undefined) && match.slice(2, 5).every(channel => Number(channel) <= 255)
    && (match[5] === undefined || Number(match[5]) <= 1);
}
function validBackground(value) {
  return explicitColor(value) || ['surface-secondary','surface-tertiary','info','success','warning','danger','error'].includes(value);
}
const breakpoints = ['default', 'xs', 'sm', 'md', 'lg', 'xl', '2xl'];
function spacing(value) {
  if (typeof value === 'string' && /^(?:0|[1-9]\d?)$/.test(value)) value = Number(value);
  if (Number.isFinite(value) && value >= 0 && value <= 16) return value;
  if (typeof value === 'string' && /^(?:\d+(?:\.\d+)?)px$/.test(value) && parseFloat(value) <= 64) return value;
  fail('Invalid spacing');
}
function gridTracks(value) {
  if (Number.isInteger(value) && value >= 1 && value <= 12) return value;
  if (Array.isArray(value) && value.length > 0 && value.length <= 12 && value.every(track =>
    track === 'auto' || dimensions(track) || (typeof track === 'string' && /^\d+(?:\.\d+)?fr$/.test(track) && parseFloat(track) <= 12))) return value;
  fail('Invalid grid tracks');
}
function responsive(value, normalize) {
  if (!plainRecord(value)) return normalize(value);
  if (!own(value, 'default') || Object.keys(value).some(key => !breakpoints.includes(key))) fail('Invalid responsive property');
  const normalized = Object.create(null);
  for (const key of breakpoints) if (key === 'default' || (own(value, key) && value[key] !== null)) normalized[key] = normalize(value[key]);
  return normalized;
}
function validateAttributes(tag, attrs, linkRef, productValue) {
  for (const [key, value] of Object.entries(attrs)) {
    if (!PROPS[tag].includes(key) && !(tag === 'slider' && key === 'stateKey')) fail(`Unsupported ${tag} property`);
    if (['border', 'clip', 'tabularNums', 'inline', 'lineThrough'].includes(key)) { if (typeof value !== 'boolean') fail('Expected boolean'); }
    else if (['gap', 'columnGap', 'rowGap'].includes(key)) attrs[key] = tag === 'grid' ? responsive(value, spacing) : spacing(value);
    else if (key === 'padding') {
      if (plainRecord(value)) {
        const sides = Object.keys(value);
        if (!sides.length || sides.some(side => !['top','bottom','left','right','x','y'].includes(side))) fail('Invalid directional padding');
        attrs[key] = Object.fromEntries(sides.map(side => [side, spacing(value[side])]));
      } else attrs[key] = spacing(value);
    }
    else if (key === 'columns' || key === 'rows') attrs[key] = responsive(value, gridTracks);
    else if (key === 'colSpan' || key === 'rowSpan') { if (!Number.isInteger(value) || value < 1 || value > (tag === 'grid-item' ? 12 : 64)) fail('Invalid span'); }
    else if (key === 'color') { if (!explicitColor(value) && !ENUMS.color.includes(value)) fail('Invalid foreground color'); }
    else if (tag === 'table-cell' && key === 'align') { if (!ENUMS.textAlign.includes(value)) fail('Invalid horizontal alignment'); }
    else if (key === 'verticalAlign') { if (!['top','middle','bottom','baseline'].includes(value)) fail('Invalid vertical alignment'); }
    else if (key === 'key') { if (!['string', 'number'].includes(typeof value) || (typeof value === 'number' && !Number.isFinite(value)) || String(value).length > 256) fail('Invalid local key'); }
    else if (tag === 'slider' && ['min', 'max', 'step', 'value'].includes(key)) { if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1000000) fail('Invalid slider number'); }
    else if (tag === 'slider' && key === 'marks') { if (!Array.isArray(value) || value.length > 32 || value.some(mark => !plainRecord(mark) || Object.keys(mark).some(key => !['value', 'label'].includes(key)) || typeof mark.value !== 'number' || !Number.isFinite(mark.value) || typeof mark.label !== 'string' || mark.label.length > 128)) fail('Invalid slider marks'); }
    else if (key === 'flex') {
      // Some exports specify a fixed thumbnail column; accept only the inert pixel-basis shorthand.
      if (typeof value === 'string' && /^0 0 \d+(?:\.\d+)?px$/.test(value) && dimensions(value.slice(4))) continue;
      if (!/^(?:\d+(?:\.\d+)?)$/.test(String(value)) || Number(value) > 1000000) fail('Invalid flex');
    }
    else if (tag === 'box' && key === 'height' && typeof value === 'number') {
      if (!Number.isFinite(value) || value < 0 || value > 2048) fail('Invalid box height');
      attrs.height = String(value) + 'px';
    }
    else if (key === 'radius' && typeof value === 'string' && /^\d+(?:\.\d+)?px$/.test(value)) {
      if (parseFloat(value) > 64) fail('Invalid pixel radius');
    }
    else if (key === 'fit') { if (value !== 'contain') fail('Unsupported image fit'); }
    else if (['width', 'height', 'minWidth', 'maxWidth'].includes(key) || (key === 'size' && tag === 'box')) { if (!dimensions(value)) fail('Invalid dimension'); }
    else if (key === 'size') { if (!['2xs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'].includes(value)) fail('Invalid text size'); }
    else if (key === 'background') { if (!validBackground(value)) fail('Invalid background'); }
    else if (tag === 'icon' && key === 'weight') { if (!['normal', 'regular', 'light'].includes(value)) fail('Invalid icon weight'); }
    else if (ENUMS[key]) { if (!ENUMS[key].includes(value)) fail('Invalid enum'); }
    else if (key === 'content') { if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Chart content must be an object'); }
    else if (key === 'refs') { if (!Array.isArray(value) || !value.length || value.length > 64 || value.some(v => typeof v !== 'string' || !v.length || v.length > 256 || /\s/.test(v))) fail('Invalid references'); }
    else if (key === 'ref') { if (typeof value !== 'string' || !value.length || value.length > 256 || /\s/.test(value)) fail('Invalid reference'); }
    else if (key === 'query') { if (tag === 'AsyncImageGroup') { if (!Array.isArray(value) || value.length > 32 || value.some(v => typeof v !== 'string' || v.length > 4096)) fail('Invalid image queries'); } else if (typeof value !== 'string' || value.length > 4096) fail('Invalid image query'); }
    else if (tag === 'AsyncImage' && ['src', 'url'].includes(key)) { if (!safeImageUrl(value)) fail('Unsafe image URL'); }
    else if (key === 'url') { if (!safeRichUrl(value)) fail('Unsafe link URL'); }
    else if (key === 'aspectRatio') { if (typeof value !== 'string' || !/^[1-9]\d?:[1-9]\d?$/.test(value)) fail('Invalid aspect ratio'); }
    else if (key === 'layout') { if (value !== 'carousel') fail('Unsupported image layout'); }
    else if (typeof value !== 'string' || value.length > 4096) fail('Invalid text property');
  }
  if (tag === 'list' && attrs.marker !== 'number') fail('Unsupported list marker');
  if (tag === 'Entity' && !productValue && typeof attrs.value !== 'string') fail('Entity has no label');
  if (tag === 'Link' && !linkRef && !safeRichUrl(attrs.url)) fail('Link has no safe URL');
  if (tag === 'Chart' && !attrs.content) fail('Chart has no content');
  if (tag === 'Cite' && ((!attrs.ref && !attrs.refs) || (attrs.ref && attrs.refs))) fail('Citation requires exactly one reference field');
  if (tag === 'slider') {
    const { min, max, step, value, stateKey } = attrs;
    if (![min, max, step, value].every(Number.isFinite) || min >= max || step <= 0 || (max - min) / step > 10000 || value < min || value > max || Math.abs((value - min) / step - Math.round((value - min) / step)) > 1e-7 || typeof stateKey !== 'string') fail('Invalid slider range or state');
    if ((attrs.marks || []).some(mark => mark.value < min || mark.value > max)) fail('Invalid slider mark range');
  }
  return attrs;
}
// The table tag is shared with ordinary HTML. Its rich dialect has typed rows
// or template directives. Leave native tr/thead/colgroup tables to safe HTML.
function richTableStart(source, at) {
  return /^<table(?:\s[^>]{0,1024})?>\s*(?:<table-row(?=[\s/>])|\{(?:#each |#if |@body ))/.test(source.slice(at, at + 4096));
}
function richTagAt(source, position) {
  const m = source.slice(position, position + 40).match(/^<([A-Za-z][A-Za-z0-9-]*)(?=[\s/>])/);
  return m && TAGS.has(m[1]) && (m[1] !== 'table' || richTableStart(source, position)) ? m[1] : null;
}
function escaped(source, index) {
  let n = 0; for (let p = index - 1; p >= 0 && source[p] === '\\'; p--) n++;
  return n % 2 === 1;
}

// Geometry and paint for local illustrations. Text labels are plain strings,
// and finite loops expand within SVG-specific and message-wide budgets.
const SVG_PAINT = ['fill', 'stroke', 'strokeWidth', 'stroke-width', 'strokeLinecap', 'stroke-linecap', 'strokeLinejoin', 'stroke-linejoin', 'opacity', 'fillOpacity', 'fill-opacity', 'strokeOpacity', 'stroke-opacity', 'strokeDasharray', 'stroke-dasharray'];
const SVG_PROPS = Object.freeze({
  svg: ['viewBox', 'width', 'height', 'preserveAspectRatio'],
  path: ['d', ...SVG_PAINT],
  circle: ['cx', 'cy', 'r', ...SVG_PAINT],
  rect: ['x', 'y', 'width', 'height', 'rx', ...SVG_PAINT],
  line: ['x1', 'y1', 'x2', 'y2', ...SVG_PAINT],
  text: ['x', 'y', 'fontSize', 'font-size', 'fill', 'textAnchor', 'text-anchor'],
});
const SVG_NUMBER = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?';
function svgNumbers(value, limit = 2048) {
  const parts = value.match(new RegExp(SVG_NUMBER, 'g')) || [];
  if (parts.length > limit || parts.some(n => !Number.isFinite(Number(n)) || Math.abs(Number(n)) > 100000)) fail('SVG numeric limit exceeded');
  return parts.map(Number);
}
// Only numeric slots from the bounded local expression language may enter a
// path. Validate the complete geometry again after substitution.
function parseSvgPathTemplate(source, b) {
  const template = source.trim();
  if (template.length > 8192 || !template.startsWith('`') || !template.endsWith('`')) fail('Expected SVG path template');
  const parts = [], body = template.slice(1, -1);
  let position = 0;
  for (const match of body.matchAll(/\$\{([^{}`\\]+)\}/g)) {
    if (parts.length >= 256) fail('SVG path template slot limit exceeded');
    parts.push(body.slice(position, match.index), expression(match[1], b));
    position = match.index + match[0].length;
  }
  parts.push(body.slice(position));
  validateSvgPath(parts.map(part => typeof part === 'string' ? part : '0').join(''));
  return { expression: 'svg-path-template', parts };
}
function resolveSvgPath(expr, env, b) {
  return expr.parts.map(part => {
    if (typeof part === 'string') return part;
    const coordinate = resolve(part, env, b);
    if (!Number.isFinite(coordinate) || Math.abs(coordinate) > 100000) fail('Invalid SVG path coordinate');
    return String(coordinate);
  }).join('');
}
function validateSvgPath(value) {
  const tokens = [], lexer = new RegExp(`[MmZzLlHhVvCcSsQqTtAa]|${SVG_NUMBER}`, 'g');
  let end = 0;
  for (const match of value.matchAll(lexer)) {
    if (!/^[\s,]*$/.test(value.slice(end, match.index))) fail('Invalid SVG path token');
    tokens.push(match[0]); end = match.index + match[0].length;
  }
  if (!/^[\s,]*$/.test(value.slice(end)) || !/^[Mm]$/.test(tokens[0] || '')) fail('Invalid SVG path');
  svgNumbers(value);
  const sizes = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  let pos = 0, commands = 0;
  while (pos < tokens.length) {
    const command = tokens[pos++].toUpperCase(), size = sizes[command];
    if (size === undefined || ++commands > 512) fail('Invalid SVG path command');
    const start = pos; while (pos < tokens.length && !/^[A-Za-z]$/.test(tokens[pos])) pos++;
    const count = pos - start;
    if (size === 0 ? count !== 0 : count === 0 || count % size !== 0) fail('Invalid SVG path geometry');
    if (command === 'A') for (let i = start; i < pos; i += 7) {
      if (Number(tokens[i]) < 0 || Number(tokens[i + 1]) < 0 || !['0', '1'].includes(tokens[i + 3]) || !['0', '1'].includes(tokens[i + 4])) fail('Invalid SVG arc');
    }
  }
}
function validateSvgAttributes(tag, attrs) {
  for (const [key, value] of Object.entries(attrs)) {
    if (typeof value !== 'string' || value.length > 8192) fail('Invalid SVG value');
    if (tag === 'svg' && (key === 'width' || key === 'height')) { if (!dimensions(value)) fail('Invalid SVG dimension'); }
    else if (key === 'viewBox') {
      if (!new RegExp(`^\\s*${SVG_NUMBER}(?:[ ,]+${SVG_NUMBER}){3}\\s*$`).test(value)) fail('Invalid SVG viewBox');
      const values = svgNumbers(value, 4); if (values[2] <= 0 || values[3] <= 0) fail('Empty SVG viewBox');
    } else if (key === 'preserveAspectRatio') { if (!/^(?:none|x(?:Min|Mid|Max)Y(?:Min|Mid|Max)(?: (?:meet|slice))?)$/.test(value)) fail('Invalid SVG aspect ratio'); }
    else if (key === 'd') validateSvgPath(value);
    else if (key === 'textAnchor' || key === 'text-anchor') {
      if (!['start', 'middle', 'end'].includes(value)) fail('Invalid SVG text anchor');
    } else if (key === 'strokeDasharray' || key === 'stroke-dasharray') {
      if (value !== 'none') {
        const lengths = value.trim().split(/(?:\s*,\s*|\s+)/);
        if (lengths.length > 32 || lengths.some(length => !new RegExp(`^${SVG_NUMBER}$`).test(length) || Number(length) < 0)) fail('Invalid SVG dash lengths');
        svgNumbers(value, 32);
      }
    } else if (key === 'fill' || key === 'stroke') { if (!/^(?:none|currentColor|#[a-fA-F0-9]{3}|#[a-fA-F0-9]{6})$/.test(value)) fail('Invalid SVG paint'); }
    else if (key === 'strokeLinecap' || key === 'stroke-linecap') { if (!['butt', 'round', 'square'].includes(value)) fail('Invalid SVG cap'); }
    else if (key === 'strokeLinejoin' || key === 'stroke-linejoin') { if (!['miter', 'round', 'bevel'].includes(value)) fail('Invalid SVG join'); }
    else {
      if (!new RegExp(`^${SVG_NUMBER}$`).test(value)) fail('Invalid SVG number');
      const n = svgNumbers(value, 1)[0];
      if (/opacity/i.test(key) && (n < 0 || n > 1)) fail('Invalid SVG opacity');
      if (['r', 'rx', 'width', 'height', 'fontSize', 'font-size', 'strokeWidth', 'stroke-width'].includes(key) && (n < 0 || n > 2048)) fail('Invalid SVG size');
    }
  }
  if (tag === 'svg' && !attrs.viewBox) fail('SVG requires a viewBox');
  if (tag === 'path' && !attrs.d) fail('SVG path requires geometry');
  const required = { circle: ['cx', 'cy', 'r'], rect: ['width', 'height'], line: ['x1','y1','x2','y2'] };
  if (required[tag]?.some(key => !Object.hasOwn(attrs, key))) fail('SVG shape requires geometry');
}

function eachBindings(directive, b) {
  const match = directive.match(/^#each\s+([\s\S]+)\s+as\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s*,\s*([A-Za-z_][A-Za-z0-9_]*))?\s*$/);
  if (!match) fail('Unsupported each directive');
  const [, sequence, item, index] = match;
  keyCheck(item); if (index) keyCheck(index);
  if (item === index) fail('Duplicate loop binding');
  return { iterable: expression(sequence, b), item, index };
}
function visitEach(node, env, b, visit) {
  const array = resolve(node.iterable, env, b);
  if (!Array.isArray(array) || array.length > RICH_LIMITS.array) fail('Each requires a bounded literal array');
  array.forEach((value, index) => {
    tick(b, 'iterations');
    const local = Object.assign(Object.create(null), env);
    local[node.item] = value;
    if (node.index) local[node.index] = index;
    visit(local);
  });
}

function protectedMathEnd(source, at) {
  if (escaped(source, at)) return at;
  let opening = '', closing = '';
  for (const [a, z] of [['\\(', '\\)'], ['\\[', '\\]'], ['$$', '$$']]) {
    if (source.startsWith(a, at)) { opening = a; closing = z; break; }
  }
  if (opening) {
    let p = source.indexOf(closing, at + opening.length);
    while (p >= 0 && escaped(source, p)) p = source.indexOf(closing, p + closing.length);
    return p >= 0 ? p + closing.length : at;
  }
  if ((at === 0 || source[at - 1] === '\n') && /^ *\[ *\r?\n/.test(source.slice(at, at + 512))) {
    const contentStart = source.indexOf('\n', at) + 1;
    const closing = /(?:^|\n)[ \t]*\][ \t]*(?=\r?\n|$)/g;
    closing.lastIndex = contentStart;
    const match = closing.exec(source);
    if (match && match.index - at <= RICH_LIMITS.span) {
      const tex = source.slice(contentStart, match.index);
      if (/\\[a-zA-Z]|[_^](?:\{|[a-zA-Z0-9])|(?:^|\s)=(?:\s|$)/.test(tex)) return match.index + match[0].length;
    }
  }
  if (source.startsWith('\\begin{', at)) {
    const m = source.slice(at).match(/^\\begin\{(equation\*?|align\*?|aligned|gather\*?|gathered|multline\*?|split|cases|[pbBvV]?matrix)\}/);
    if (m) { const close = `\\end{${m[1]}}`, p = source.indexOf(close, at + m[0].length); if (p >= 0) return p + close.length; }
  }
  if (source[at] === '$' && source[at + 1] !== '$') {
    let end = source.indexOf('$', at + 1);
    while (end >= 0 && escaped(source, end)) end = source.indexOf('$', end + 1);
    if (end >= 0 && source[end + 1] !== '$') {
      const tex = source.slice(at + 1, end);
      if (tex && !/\n|^\s|\s$/.test(tex) && (/\\[a-zA-Z]|[_^](?:\{|[a-zA-Z0-9])|(?:^|\s)=(?:\s|$)/.test(tex) || /^[A-Za-z]$/.test(tex))) return end + 1;
    }
  }
  return at;
}

/** Markdown's lexer is authoritative for code, escapes, links and raw HTML.
 * Root raw-HTML blocks beginning with known rich tags are passed to the bounded
 * grammar; unrelated HTML is protected instead of interpreted or repaired.
 */
function lexicalPreflight(source) {
  if (source.length > RICH_LIMITS.message) return false;
  // A character contributes to at most one counter.
  if (source.length <= Math.min(RICH_LIMITS.nodes, RICH_LIMITS.values) ||
      (source.length <= RICH_LIMITS.values && !source.includes('<'))) return true;
  let tags = 0, delimiters = 0;
  const special = /[<{}[\]`]/g;
  let match;
  while ((match = special.exec(source)) !== null) {
    if (match[0] === '<' ? ++tags > RICH_LIMITS.nodes : ++delimiters > RICH_LIMITS.values) return false;
  }
  return true;
}
export function markdownProtectedRanges(source) {
  if (!lexicalPreflight(source)) fail('Rich lexical budget exceeded');
  return protectedRangesForAdmittedSource(source);
}
function protectedRangesForAdmittedSource(source) {
  const started = Date.now(); let visited = 0;
  const ranges = [], wrapperOpenings = [];
  // Build the exact closing-tag index once. Repeated unclosed HTML tags must
  // never trigger repeated scans over the entire remaining message.
  const closings = new Map();
  for (const match of source.matchAll(/<\/([A-Za-z][A-Za-z0-9-]*)>/g)) {
    const list = closings.get(match[1]) || []; list.push(match.index); closings.set(match[1], list);
  }
  const closingAt = (name, from) => {
    const list = closings.get(name); if (!list) return -1;
    let low = 0, high = list.length;
    while (low < high) { const mid = (low + high) >>> 1; if (list[mid] < from) low = mid + 1; else high = mid; }
    return list[low] ?? -1;
  };
  const add = (start, end, kind = 'protected') => { if (end > start) ranges.push([start, end, kind]); };
  function walk(tokens, base, region) {
    let cursor = 0;
    for (const token of tokens) {
      if (++visited > RICH_LIMITS.values || Date.now() - started > RICH_LIMITS.milliseconds) fail('Rich Markdown budget exceeded');
      const raw = token.raw || ''; if (!raw) continue;
      const at = region.indexOf(raw, cursor); if (at < 0) continue;
      const start = base + at, end = start + raw.length; cursor = at + raw.length;
      if (token.type === 'link' && (/^\[\]\(grok_render_citation_card_json=/.test(raw) || GROK_TAGS.has(raw.match(/^<([\w:-]+)>$/)?.[1]))) continue;
      if (['code', 'codespan', 'escape', 'link', 'image'].includes(token.type)) { add(start, end, token.type === 'code' ? (token.codeBlockStyle === 'indented' ? 'indented' : 'fence') : 'protected'); continue; }
      if (token.type === 'html') {
        const openingAt = start + raw.length - raw.trimStart().length;
        const wrapper = savedWrapperOpening(source, openingAt);
        if (wrapper) { wrapperOpenings.push({ ...wrapper, tokenEnd: end }); continue; }
        const root = raw.match(/^\s*<\/?([A-Za-z][A-Za-z0-9:_-]*)/);
        const childOnly = root && (root[1] === 'label' || root[1] === 'list-item' || root[1] === 'table-row' || root[1] === 'table-cell');
        if (!root || childOnly || (root[1] === 'table' && !richTableStart(source, openingAt)) || (!TAGS.has(root[1]) && !GROK_TAGS.has(root[1]))) {
          let last = end;
          if (root && !/^\s*<\//.test(raw) && !/\/\s*>\s*$/.test(raw)) {
            const close = closingAt(root[1], end);
            if (close >= 0 && close - start <= RICH_LIMITS.span) last = close + root[1].length + 3;
          }
          add(start, last, childOnly ? 'layout-child' : 'protected');
        }
        continue;
      }
      if (token.tokens) walk(token.tokens, start, raw);
      if (token.items) walk(token.items, start, raw);
      if (token.type === 'table') {
        // The cell lexer retains its own source; seek within this table only.
        const cells = [...(token.header || []), ...(token.rows || []).flat()]; let pos = 0;
        for (const cell of cells) { const p = raw.indexOf(cell.text, pos); if (p >= 0) { walk(cell.tokens || [], start + p, cell.text); pos = p + cell.text.length; } }
      }
    }
  }
  walk(marked.lexer(source, { gfm: true }), 0, source);
  ranges.sort((a, b) => a[0] - b[0]);
  if (wrapperOpenings.length) {
    wrapperOpenings.sort((a, b) => a.at - b.at);
    ranges.push(...savedWrapperRanges(source, wrapperOpenings, ranges, closingAt, RICH_LIMITS.span));
    ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  }
  const merged = [];
  for (const range of ranges) { const previous = merged.at(-1); if (previous && range[0] <= previous[1] && previous[2] === range[2] && range[2] !== 'saved-wrapper') previous[1] = Math.max(previous[1], range[1]); else merged.push(range); }
  return merged;
}

class ComponentParser {
  constructor(source, pos, b, ranges = []) { this.source = source; this.pos = pos; this.start = pos; this.b = b; this.ranges = ranges; }
  check(depth) { depthCheck(depth); tick(this.b); if (this.pos - this.start > RICH_LIMITS.span) fail('Rich span limit exceeded'); }
  ws() { while (this.pos < this.source.length && /\s/.test(this.source[this.pos])) { this.pos++; this.check(0); } }
  brace() {
    if (this.source[this.pos++] !== '{') fail('Expected brace');
    const start = this.pos; let depth = 1, quote = '';
    while (this.pos < this.source.length) {
      this.check(depth);
      const c = this.source[this.pos++];
      if (quote) { if (c === '\\') this.pos++; else if (c === quote) quote = ''; continue; }
      if (c === '"' || c === "'") quote = c;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) return this.source.slice(start, this.pos - 1);
    }
    fail('Unterminated brace');
  }
  svgChildren(depth, closing, count) {
    const children = [];
    while (true) {
      this.check(depth); this.ws();
      if (this.source.startsWith(closing, this.pos)) { this.pos += closing.length; return children; }
      if (this.source.startsWith('{#each ', this.pos)) {
        const bindings = eachBindings(this.brace(), this.b);
        tick(this.b, 'nodes');
        children.push({ kind: 'each', ...bindings, children: this.svgChildren(depth + 1, '{/each}', count) });
      } else {
        children.push(this.svgElement(depth, false, count));
      }
    }
  }
  svgElement(depth, root = true, count = { nodes: 0 }) {
    this.check(depth); tick(this.b, 'nodes');
    if (++count.nodes > 256) fail('SVG element limit exceeded');
    const start = this.pos, match = this.source.slice(start).match(/^<(svg|path|circle|rect|line|text)(?=[\s/>])/);
    if (!match || (root ? match[1] !== 'svg' : match[1] === 'svg')) fail('Unsupported SVG element');
    const tag = match[1], attrs = Object.create(null); this.pos += match[0].length;
    let selfClosing = false;
    while (true) {
      const previous = this.pos; this.ws();
      if (this.source.startsWith('/>', this.pos)) { this.pos += 2; selfClosing = true; break; }
      if (this.source[this.pos] === '>') { this.pos++; break; }
      if (this.pos === previous) fail('Expected SVG attribute whitespace');
      const keyMatch = this.source.slice(this.pos).match(/^[A-Za-z][A-Za-z0-9-]*/);
      const key = keyMatch?.[0];
      if (!key || !SVG_PROPS[tag].includes(key) || Object.hasOwn(attrs, key)) fail('Unsupported SVG attribute');
      // Camel-case export spellings and standard SVG spellings name the same
      // attribute; accepting both on one shape would make rendering ambiguous.
      const canonical = key.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);
      if (Object.keys(attrs).some(k => k.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`) === canonical)) fail('Duplicate SVG attribute');
      this.pos += key.length; this.ws(); if (this.source[this.pos++] !== '=') fail('Expected SVG attribute value');
      this.ws();
      if (this.source[this.pos] === '{' && tag === 'path' && key === 'd') {
        attrs[key] = parseSvgPathTemplate(this.brace(), this.b);
      } else if (this.source[this.pos] === '{' && ['rect', 'line', 'text'].includes(tag)) {
        attrs[key] = expression(this.brace(), this.b);
      } else {
        if (!['"', "'"].includes(this.source[this.pos])) fail('Expected quoted SVG attribute');
        const lp = new LiteralParser(this.source.slice(this.pos, this.pos + RICH_LIMITS.span), this.b);
        attrs[key] = { expression: 'literal', value: lp.string() }; this.pos += lp.pos;
      }
    }
    let children = [];
    const label = [];
    if (!selfClosing) {
      const closing = '</' + tag + '>';
      if (tag === 'svg') children = this.svgChildren(depth + 1, closing, count);
      else {
        if (tag === 'text') {
          while (this.pos < this.source.length && this.source[this.pos] !== '<') {
            this.check(depth);
            if (this.source[this.pos] === '{') label.push(expression(this.brace(), this.b));
            else {
              const plain = this.source.slice(this.pos, this.pos + RICH_LIMITS.string).match(/^[^<{]+/)[0];
              this.pos += plain.length;
              label.push({ expression: 'literal', value: plain });
            }
          }
        } else this.ws();
        if (!this.source.startsWith(closing, this.pos)) fail('Unsupported SVG content');
        this.pos += closing.length;
      }
    }
    return { kind: 'svg-element', tag, attrs, children, label, source: this.source.slice(start, this.pos) };
  }
  element(depth = 0) {
    if (richTagAt(this.source, this.pos) === 'svg') return this.svgElement(depth);
    this.check(depth); tick(this.b, 'nodes');
    const start = this.pos, control = this.localControls && localControlTag(this.source, this.pos);
    const tag = control || richTagAt(this.source, this.pos); if (!tag) fail('Unsupported component');
    this.pos += tag.length + 1; const attrs = Object.create(null);
    while (true) {
      const previous = this.pos; this.ws();
      if (this.source.startsWith('/>', this.pos)) { this.pos += 2; return { kind: 'element', tag, attrs, children: [], source: this.source.slice(start, this.pos) }; }
      if (this.source[this.pos] === '>') { this.pos++; break; }
      if (this.pos === previous) fail('Expected attribute whitespace');
      const m = this.source.slice(this.pos).match(/^[A-Za-z][A-Za-z0-9]*/); if (!m) fail('Expected attribute name');
      const key = m[0]; keyCheck(key); this.pos += key.length;
      if (!(control ? localControlProps[tag] : PROPS[tag]).includes(key) || Object.hasOwn(attrs, key)) fail('Unsupported or duplicate attribute');
      const afterKey = this.pos; this.ws();
      if (this.source[this.pos] !== '=') {
        if (!(control && key === 'disabled') && !['border', 'clip', 'tabularNums', 'inline', 'lineThrough'].includes(key)) fail('Unsupported presence attribute');
        this.pos = afterKey; attrs[key] = { expression: 'literal', value: true }; continue;
      }
      this.pos++; this.ws();
      const c = this.source[this.pos];
      if (c === '"' || c === "'") {
        const lp = new LiteralParser(this.source.slice(this.pos, this.pos + RICH_LIMITS.span), this.b);
        attrs[key] = { expression: 'literal', value: lp.string() }; this.pos += lp.pos;
      } else if (c === '{') {
        const body = this.brace();
        attrs[key] = control && (key === 'onClick' || key === 'onChange') ? localControlBinding(key, body, this.b) : expression(body, this.b);
      }
      else {
        const bare = this.source.slice(this.pos, this.pos + 65).match(/^[^\s/>]{1,64}(?=[\s/>])/);
        if (!bare) fail('Unsupported bare attribute');
        let value = bare[0];
        if (['columns', 'rows', 'colSpan', 'rowSpan','columnGap','rowGap','padding', 'gap', 'flex', 'min', 'max', 'step', 'value'].includes(key) &&
            /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value) && (key !== 'value' || tag === 'slider')) {
          value = Number(value);
        } else if (!ENUMS[key]?.includes(value)) fail('Unsupported bare attribute');
        attrs[key] = { expression: 'literal', value };
        this.pos += bare[0].length;
      }
    }
    const children = this.children(depth, `</${tag}>`);
    if (!this.source.startsWith(`</${tag}>`, this.pos)) fail('Mismatched component closing tag');
    this.pos += tag.length + 3;
    return { kind: 'element', tag, attrs, children, source: this.source.slice(start, this.pos) };
  }
  protectedEnd() {
    const at = this.pos;
    const mathEnd = protectedMathEnd(this.source, at); if (mathEnd > at) return mathEnd;
    const r = this.ranges.find(([a, b, kind]) => kind !== 'indented' && kind !== 'layout-child' && a <= at && at < b); if (r) return r[1];
    if (this.source[at] === '`') {
      const token = marked.Lexer.lexInline(this.source.slice(at))[0];
      if (token?.type === 'codespan') return at + token.raw.length;
    }
    if ((at === 0 || this.source[at - 1] === '\n') && /^ {0,3}(?:`{3,}|~{3,})/.test(this.source.slice(at))) {
      const token = marked.lexer(this.source.slice(at))[0]; if (token?.type === 'code') return at + token.raw.length;
    }
    return at;
  }
  children(depth, closing, conditional = false) {
    this.check(depth); const children = []; let text = '';
    const flush = () => { if (text) { children.push({ kind: 'markdown', text }); tick(this.b, 'nodes'); text = ''; } };
    while (this.pos < this.source.length && !this.source.startsWith(closing, this.pos)) {
      this.check(depth);
      if (conditional && this.source.startsWith('{:else', this.pos)) break;
      const control = this.localControls && !escaped(this.source, this.pos) && localControlTag(this.source, this.pos);
      if (control) {
        // A button with an unfamiliar callback still gets the passive action
        // card. Typed callbacks must target a setter declared by this widget.
        const opening = this.pos;
        let node;
        try { node = this.element(depth + 1); }
        catch (error) { if (control !== 'button') throw error; }
        if (node && (control !== 'button' || this.localSetters.has(node.attrs.onClick?.setter))) {
          flush(); children.push(node); continue;
        }
        this.pos = opening;
      }
      if (!escaped(this.source, this.pos) && this.source.startsWith('<button', this.pos) && /[\s/>]/.test(this.source[this.pos + 7] || '')) {
        // Marked can protect the entire HTML run. Scan this opaque element's own
        // quoted attributes and balanced tags so adjacent siblings stay separate.
        const stop = failedSpanEnd(this.source, this.pos, 'button');
        const source = this.source.slice(this.pos, stop);
        if (source.length > RICH_LIMITS.span || !source.endsWith('</button>')) fail('Unclosed saved button');
        // Read its plain label only. Saved actions and callback attributes stay opaque.
        const label = source.match(/>([^<>]{1,2048})<\/button>$/)?.[1].trim();
        flush();
        children.push({kind: 'archived-action', label, source});
        this.pos = stop;
        continue;
      }
      const end = this.protectedEnd();
      if (end > this.pos) {
        const html = this.source.slice(this.pos, end).match(/^<([A-Za-z][A-Za-z0-9_-]*)(?=[\s/>])/);
        // Keep ordinary supported HTML literal to the rich grammar. An unknown
        // nested component instead preserves the complete enclosing source,
        // so dropping its tags cannot masquerade as a complete rich rendering.
        if (html && !TAGS.has(html[1]) && !SAFE_HTML_TAGS.has(html[1].toLowerCase()) && !GROK_TAGS.has(html[1])) fail('Unsupported nested component');
        text += this.source.slice(this.pos, end); this.pos = end; continue;
      }
      if (!escaped(this.source, this.pos) && this.source.startsWith('', this.pos)) {
        const stop=this.source.indexOf('',this.pos+1);
        if(stop>=0&&stop-this.pos<=RICH_LIMITS.span){text+=this.source.slice(this.pos,stop+1);this.pos=stop+1;continue;}
      }
      if (this.source[this.pos]==='<' || this.source.startsWith('[](grok_render_',this.pos)) {
        const grok=grokAt(this.source,this.pos,{protectedRanges:this.ranges});
        if(grok){text+=this.source.slice(this.pos,grok.end);this.pos=grok.end;continue;}
      }
      if (!escaped(this.source, this.pos) && richTagAt(this.source, this.pos)) { flush(); children.push(this.element(depth + 1)); continue; }
      if (this.source.startsWith('</', this.pos) && /^<\/[A-Za-z]/.test(this.source.slice(this.pos))) fail('Mismatched nested closing tag');
      if (this.source[this.pos] === '{' && !escaped(this.source, this.pos)) {
        flush(); const directiveStart = this.pos; const value = this.brace();
        if (value.startsWith('#each ')) {
          const bindings = eachBindings(value, this.b), body = this.children(depth + 1, '{/each}');
          if (!this.source.startsWith('{/each}', this.pos)) fail('Unterminated each directive'); this.pos += 7;
          children.push({ kind: 'each', ...bindings, children: body, source: this.source.slice(directiveStart, this.pos) });
        } else if (value.startsWith('@body ')) {
          const declaration = constantDeclaration(value, this.b);
          children.push({ ...declaration, source: this.source.slice(directiveStart, this.pos) });
        } else if (value.startsWith('#if ')) {
          const branches = [];
          let test = expression(value.slice(4).trim(), this.b);
          while (true) {
            tick(this.b, 'nodes');
            branches.push({test, children: this.children(depth + 1, '{/if}', true)});
            if (this.source.startsWith('{/if}', this.pos)) { this.pos += 5; break; }
            if (test === null || !this.source.startsWith('{:else', this.pos)) fail('Unterminated if directive');
            const alternate = this.brace().trim();
            if (alternate === ':else') test = null;
            else if (alternate.startsWith(':else if ')) test = expression(alternate.slice(9).trim(), this.b);
            else fail('Invalid conditional branch');
          }
          children.push({ kind: 'if', branches, source: this.source.slice(directiveStart, this.pos) });
        } else if (value.startsWith('#') || value.startsWith('/') || value.startsWith(':')) fail('Unsupported template directive');
        else children.push({ kind: 'bound', expr: expression(value, this.b), source: this.source.slice(directiveStart, this.pos) });
        tick(this.b, 'nodes'); continue;
      }
      text += this.source[this.pos++];
    }
    flush(); return children;
  }
}
function protectChildCode(nodes, b) {
  if (b.codeCache.has(nodes)) return b.codeCache.get(nodes);
  // Source indentation is structural at the component-body level. Identify
  // genuine Markdown code after removing that common indent, before expanding
  // a directive or binding; DOM fallback is too late to recover an each source.
  const slots = []; let skeleton = '';
  nodes.forEach((node, index) => {
    tick(b);
    if (node.kind === 'markdown') skeleton += node.text;
    else { slots.push({ at: skeleton.length, index, node }); skeleton += 'RICHCHILD'; }
  });
  if (!slots.length) { b.codeCache.set(nodes, nodes); return nodes; }
  const lines = skeleton.split('\n');
  const amounts = lines.filter(line => line.trim()).map(line => line.match(/^ */)[0].length);
  const indent = amounts.length ? Math.min(...amounts) : 0;
  let originalStart = 0, nextSlot = 0, dedented = '';
  for (const line of lines) {
    const strip = Math.min(indent, line.match(/^ */)[0].length);
    while (nextSlot < slots.length && slots[nextSlot].at <= originalStart + line.length) {
      slots[nextSlot].dedentedAt = dedented.length + slots[nextSlot].at - originalStart - strip;
      nextSlot++;
    }
    dedented += line.slice(strip) + '\n'; originalStart += line.length + 1;
  }
  const ranges = markdownProtectedRanges(dedented), protectedIndices = new Set(); let rangeIndex = 0;
  for (const slot of slots) {
    while (rangeIndex < ranges.length && ranges[rangeIndex][1] <= slot.dedentedAt) rangeIndex++;
    if (ranges[rangeIndex] && ranges[rangeIndex][0] <= slot.dedentedAt) protectedIndices.add(slot.index);
  }
  const result = nodes.map((node, index) => protectedIndices.has(index) ? { kind: 'markdown', text: node.source || '' } : node);
  b.codeCache.set(nodes, result); return result;
}
function evaluateSvg(nodes, env, b, depth, count) {
  depthCheck(depth);
  const expanded = [];
  for (const node of nodes) {
    tick(b, 'nodes');
    if (node.kind === 'each') {
      visitEach(node, env, b, local => expanded.push(...evaluateSvg(node.children, local, b, depth + 1, count)));
      continue;
    }
    if (++count.nodes > 256) fail('Expanded SVG element limit exceeded');
    const attrs = Object.create(null);
    for (const [key, expr] of Object.entries(node.attrs)) {
      const value = expr.expression === 'svg-path-template' ? resolveSvgPath(expr, env, b) : resolve(expr, env, b);
      if (typeof value !== 'string' && !Number.isFinite(value)) fail('Invalid SVG attribute value');
      attrs[key] = String(value); countAttributeOutput(attrs[key], b);
    }
    validateSvgAttributes(node.tag, attrs);
    let text = '';
    for (const expr of node.label) {
      const value = resolve(expr, env, b);
      if (typeof value !== 'string' && !Number.isFinite(value)) fail('Invalid SVG text');
      text += String(value);
      if (text.length > RICH_LIMITS.string) fail('SVG label length limit exceeded');
      tick(b, 'output', String(value).length);
    }
    tick(b, 'output', node.source.length);
    const children = node.children.length ? evaluateSvg(node.children, env, b, depth + 1, count) : [];
    const result = { kind: 'static-svg', tag: node.tag, attrs, children, source: node.source, inline: false };
    if (node.tag === 'text') result.text = text;
    result.svgNodes = node.tag === 'svg' ? count.nodes : 1;
    expanded.push(result);
  }
  return expanded;
}

function evaluate(nodes, env, b, depth = 0) {
  depthCheck(depth); const out = [];
  let localNames;
  for (const node of nodes) {
    tick(b, 'nodes');
    if (node.kind === 'markdown') { tick(b, 'output', node.text.length); out.push(node); }
    else if (node.kind === 'archived-action') { tick(b, 'output', node.source.length); out.push(node); }
    else if (node.kind === 'svg-element') out.push(...evaluateSvg([node], env, b, depth, { nodes: 0 }));
    else if (node.kind === 'constant') {
      if (!localNames) { localNames = new Set(); env = Object.assign(Object.create(null), env); }
      if (localNames.has(node.name) || localNames.size >= 32) fail('Invalid local constant declaration');
      localNames.add(node.name);
      env[node.name] = resolve(node.value, env, b);
    }
    else if (node.kind === 'bound') {
      const product = productFieldBinding(node.expr, env);
      if (product) { countAttributeOutput(product, b); out.push({kind: 'product-field', ...product, inline: true}); continue; }
      const value = resolve(node.expr, env, b);
      if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) fail('Text binding is not primitive');
      const text = value === null ? '' : String(value); tick(b, 'output', text.length); out.push({ kind: 'literal', text });
    } else if (node.kind === 'each') {
      const body = protectChildCode(node.children, b);
      visitEach(node, env, b, local => out.push(...evaluate(body, local, b, depth + 1)));
    } else if (node.kind === 'if') {
      for (const branch of node.branches) {
        let selected = true;
        if (branch.test !== null) {
          const value = resolve(branch.test, env, b);
          if (value !== null && !['boolean','string','number'].includes(typeof value)) fail('Expected a primitive condition');
          selected = Boolean(value);
        }
        if (selected) { out.push(...evaluate(protectChildCode(branch.children, b), env, b, depth + 1)); break; }
      }
    }
    else if (node.kind === 'element') {
      const attrs = Object.create(null);
      let linkRef, productValue;
      const control = Object.hasOwn(localControlProps, node.tag);
      for (const [key, expr] of Object.entries(node.attrs)) {
        if (control && (key === 'onClick' || key === 'onChange')) {
          const setter = key === 'onClick' ? expr.setter : expr.path?.length === 1 ? expr.path[0] : null;
          const stateKey = b.view?.setters.get(setter);
          if (!stateKey) fail('Missing local control setter');
          attrs.stateKey = stateKey;
          if (key === 'onClick') {
            attrs.nextValue = resolve(expr.value, env, b);
            if (!boundedState(attrs.nextValue) || typeof attrs.nextValue !== typeof env[stateKey]) fail('Invalid local control update');
            countAttributeOutput(attrs.nextValue, b);
          } else {
            const field = node.attrs[node.tag === 'checkbox' ? 'checked' : 'value'];
            if (field?.expression !== 'binding' || field.path.length !== 1 || field.path[0] !== stateKey) fail('Mismatched local control binding');
          }
          continue;
        }
        if (node.tag === 'slider' && key === 'onChange') {
          const setter = expr.expression === 'binding' && expr.path.length === 1 ? expr.path[0] : null;
          const stateKey = b.view?.setters.get(setter);
          const valueBinding = node.attrs.value;
          if (!stateKey || valueBinding?.expression !== 'binding' || valueBinding.path.length !== 1 || valueBinding.path[0] !== stateKey) fail('Slider requires matching local state and setter');
          attrs.stateKey = stateKey; continue;
        }
        if (node.tag === 'Entity' && key === 'value') {
          productValue = productFieldBinding(expr, env);
          if (productValue) { countAttributeOutput(productValue, b); continue; }
        }
        // This saved URI identity is resolved against the same message's reference map at display time.
        if (node.tag === 'Link' && key === 'url' && expr.expression === 'binding' &&
            expr.path.length === 3 && expr.path[1] === 'url' && expr.path[2] === 'uri' &&
            /^turn\d+(?:view|search|fetch|news|file|image)\d+$/.test(expr.path[0]) &&
            expr.path[0].length <= 256 && !own(env, expr.path[0])) {
          linkRef = expr.path[0];
          countAttributeOutput(linkRef, b);
          continue;
        }
        attrs[key] = resolve(expr, env, b);
        // Count expanded attributes too: a loop must not multiply a large chart
        // literal hundreds of times without consuming the shared output budget.
        countAttributeOutput(attrs[key], b);
      }
      if (productValue && attrs.ref !== undefined && attrs.ref !== productValue.id) fail('Conflicting entity identity');
      if (control) {
        if (!attrs.stateKey || (attrs.disabled !== undefined && typeof attrs.disabled !== 'boolean')) fail('Invalid local control');
        if (node.tag === 'checkbox' && typeof attrs.checked !== 'boolean') fail('Expected boolean checkbox binding');
        if (['input','textarea'].includes(node.tag) && typeof attrs.value !== 'string') fail('Expected text control binding');
        for (const key of ['placeholder','label']) if (own(attrs, key) && (typeof attrs[key] !== 'string' || attrs[key].length > 256)) fail('Invalid control label');
        if (node.tag !== 'button' && node.children.some(child => child.kind !== 'markdown' || child.text.trim())) fail('Unexpected local control children');
      } else validateAttributes(node.tag, attrs, linkRef, productValue);
      if (['Entity', 'Cite', 'Chart', 'AsyncImage', 'AsyncImageGroup', 'icon', 'divider', 'slider', 'spacer'].includes(node.tag) && node.children.some(child => child.kind !== 'markdown' || child.text.trim())) fail('Terminal component has unsupported children');
      const children = evaluate(protectChildCode(node.children, b), env, b, depth + 1);
      // A link's body is a text label. Other rich components cannot be nested inside an anchor.
      if (node.tag === 'button' && children.some(child => !['markdown','literal'].includes(child.kind))) fail('Invalid local button label');
      if (node.tag === 'Link' && children.some(child => !['markdown', 'literal'].includes(child.kind))) fail('Unsupported link label');
      if (node.tag === 'table' || node.tag === 'table-row') {
        const expected = node.tag === 'table' ? 'table-row' : 'table-cell';
        if (children.some(child => child.tag !== expected && !(child.kind === 'markdown' && !child.text.trim()))) fail('Unexpected rich table content');
      }
      if (node.tag === 'list' && children.some(child => child.tag !== 'list-item' && !(child.kind === 'markdown' && !child.text.trim()))) fail('Unexpected list content');
      out.push({ kind: 'component', tag: node.tag, attrs, children, ...(linkRef ? {linkRef} : {}), ...(productValue ? {productValue} : {}), source: node.source, inline: INLINE.has(node.tag) });
    }
  }
  return out;
}
export function parseRichSpan(source) {
  const text = String(source), b = budget(); if (text.length > RICH_LIMITS.span) fail('Rich span limit exceeded');
  const parser = new ComponentParser(text, 0, b, markdownProtectedRanges(text));
  const ast = parser.element(); if (parser.pos !== text.length) fail('Trailing content after rich span');
  return evaluate([ast], Object.create(null), b)[0];
}

// Presentation models are registered by this parser only. Public node fields
// are descriptive, not executable capabilities; imported objects cannot supply
// a model or a callback by imitating a node's shape.
const localWidgets = new WeakMap();
function constantDeclaration(raw, b) {
  const binding = raw.match(/^@body\s+const\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([\s\S]*?)\s*;?\s*$/);
  if (!binding) fail('Unsupported local declaration');
  keyCheck(binding[1]);
  return { kind: 'constant', name: binding[1], value: expression(binding[2], b) };
}
function localDeclarations(parser) {
  const declarations = [], names = new Set();
  const reserve = name => { keyCheck(name); if (names.has(name)) fail('Duplicate local declaration'); names.add(name); };
  while (parser.source.startsWith('{@body', parser.pos)) {
    if (parser.ranges.some(([a, z]) => a <= parser.pos && parser.pos < z)) fail('Local declaration is protected source');
    if (declarations.length >= 32) fail('Local declaration limit exceeded');
    const raw = parser.brace(), state = raw.match(/^@body\s+const\s+\[\s*([A-Za-z_][A-Za-z0-9_]*)\s*,\s*([A-Za-z_][A-Za-z0-9_]*)\s*\]\s*=\s*DIL\.useState\(([\s\S]+)\)\s*;?\s*$/);
    if (state) {
      reserve(state[1]); reserve(state[2]);
      declarations.push({ kind: 'state', name: state[1], setter: state[2], value: expression(state[3], parser.b) });
    } else {
      const binding = constantDeclaration(raw, parser.b);
      reserve(binding.name); declarations.push(binding);
    }
    parser.ws();
  }
  return declarations;
}
function evaluateModel(model, overrides, b) {
  if (!plainRecord(overrides)) fail('Local state must be plain data');
  const env = Object.create(null), setters = new Map(), stateNames = new Set(model.declarations.filter(d => d.kind === 'state').map(d => d.name));
  for (const name of Object.keys(overrides)) { keyCheck(name); if (!stateNames.has(name)) fail('Unknown local state'); }
  const states = [];
  for (const declaration of model.declarations) {
    let value = resolve(declaration.value, env, b);
    if (declaration.kind === 'state') {
      if (!boundedState(value)) fail('Invalid initial local state');
      states.push({ name: declaration.name, setter: declaration.setter, initial: value }); setters.set(declaration.setter, declaration.name);
      if (Object.hasOwn(overrides, declaration.name)) {
        const descriptor = Object.getOwnPropertyDescriptor(overrides, declaration.name);
        if (!descriptor || !Object.hasOwn(descriptor, 'value') || typeof descriptor.value !== typeof value || !boundedState(descriptor.value)) fail('Invalid local state value');
        value = descriptor.value;
      }
    }
    env[declaration.name] = value;
  }
  b.view = { setters };
  const children = evaluate([model.ast], env, b);
  return { children, states };
}
function localWidgetAt(source, start, b, ranges) {
  const parser = new ComponentParser(source, start, b, ranges), declarations = localDeclarations(parser);
  parser.localSetters = new Set(declarations.filter(declaration => declaration.kind === 'state').map(declaration => declaration.setter));
  parser.localControls = parser.localSetters.size > 0;
  if (!declarations.length || !(richTagAt(source, parser.pos) || (parser.localControls && localControlTag(source, parser.pos)))) fail('Local declarations require a supported component');
  if (ranges.some(([a, z]) => a <= parser.pos && parser.pos < z && !(a === parser.pos && parser.localControls && localControlTag(source, a)))) fail('Local component is protected source');
  const ast = parser.element(), model = { declarations, ast }, evaluated = evaluateModel(model, Object.create(null), b);
  const node = { kind: 'local-widget', source: source.slice(start, parser.pos), states: evaluated.states, children: evaluated.children, inline: false };
  localWidgets.set(node, model); return { node, end: parser.pos };
}
export function parseLocalWidgetSource(source) {
  const text = String(source), b = budget(); if (text.length > RICH_LIMITS.span) fail('Local widget source limit exceeded');
  const ranges = markdownProtectedRanges(text);
  if (!text.startsWith('{@body') || ranges.some(([a, z]) => a === 0 && z > 0)) fail('Not a local widget source');
  const result = localWidgetAt(text, 0, b, ranges); if (result.end !== text.length) fail('Trailing local widget content');
  return result.node;
}
export function evaluateLocalWidget(node, stateOverrides = Object.create(null)) {
  const model = localWidgets.get(node); if (!model) fail('Unrecognized local widget model');
  return evaluateModel(model, stateOverrides, budget()).children;
}
function legacyNode(payload, raw, b) {
  tick(b);
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const keys = Object.keys(payload); if (keys.length !== 1) return null;
  const family = keys[0], data = payload[family];
  if (family === 'chart' || family === 'charts_widget_v2') {
    if (!data || typeof data !== 'object' || Array.isArray(data) || !own(data, 'content')) return null;
    if (Object.keys(data).some(k => !['content', 'language'].includes(k)) || (data.language !== undefined && data.language !== 'recharts-json')) return null;
    return { kind: 'component', tag: 'Chart', attrs: { content: data.content }, family, children: [], source: raw, inline: false };
  }
  if (family === 'citation' || family === 'refs') {
    const attrs = Array.isArray(data) ? { refs: data } : typeof data === 'string' ? { ref: data } : data;
    if (!attrs || typeof attrs !== 'object' || Array.isArray(attrs)) return null;
    validateAttributes('Cite', attrs); return { kind: 'component', tag: 'Cite', attrs, children: [], source: raw, inline: true };
  }
  if (family === 'suggest_automation' && data && Object.keys(data).length === 1 && typeof data.label === 'string') {
    return { kind: 'passive', family, text: data.label, source: raw, inline: false };
  }
  if (family === 'map_widget' && data && Object.keys(data).length === 1 && Array.isArray(data.points) && data.points.length <= 128) {
    if (data.points.some(p => !p || typeof p !== 'object' || Object.keys(p).some(k => !['ref', 'name', 'category'].includes(k)) || typeof p.name !== 'string' || (p.category !== undefined && typeof p.category !== 'string'))) return null;
    return { kind: 'passive', family, points: data.points, source: raw, inline: false };
  }
  return { kind: 'archived-widget', family, data, source: raw, inline: false };
}

function legacyMarkerNode(name, args, raw, b) {
  const component = (tag, attrs, inline = true) => ({ kind: 'component', tag, attrs: validateAttributes(tag, attrs), children: [], source: raw, inline });
  if (name === 'genui') return legacyNode(parseLiteral(args[0] || '', b), raw, b);
  if (['cite', 'memcite', 'filecite'].includes(name)) {
    const refs = args.filter(value => /^turn\d+(?:search|news|image|file|product|view|fetch|open|reddit|business)\d+$/.test(value));
    return refs.length ? component('Cite', { refs }) : null;
  }
  if (['entity', 'entity_metadata', 'product', 'product_entity'].includes(name)) {
    if (!/^\s*[[{]/.test(args[0] || '')) return null;
    const data = parseLiteral(args[0], b);
    if (name === 'product_entity' && plainRecord(data) &&
        Object.keys(data).some(key => !['name', 'title', 'category'].includes(key))) return null;
    const value = Array.isArray(data) ? data[1] : plainRecord(data) ? data.name || data.title : null;
    const category = Array.isArray(data) && typeof data[0] === 'string' ? data[0] : 'Saved entity';
    if (typeof value !== 'string') return null;
    return component('Entity', { value, category });
  }
  if (['image', 'images', 'imagegroup', 'image_group'].includes(name)) {
    if (!/^\s*\{/.test(args[0] || '')) return null;
    const data = parseLiteral(args[0], b);
    if (!plainRecord(data)) return null;
    const query = typeof data.query === 'string' ? [data.query] : data.query || data.queries;
    if (!Array.isArray(query)) return null;
    return component('AsyncImageGroup', { query }, false);
  }
  if (name === 'url' && args.length === 2) return component('Link', { title: args[0], url: args[1] });
  return null;
}
// Native ChatGPT export tokens are data, never markup or executable UI. IDs are
// carried unchanged; unknown metadata cannot be reconstructed from their order.
function nativeMarker(raw, b) {
  const fields = raw.slice(1, -1).split(/[\ue202\ue205]/), family = fields.shift();
  if (!/^[a-z][a-z0-9_]{0,63}$/.test(family) || fields.length > 65) return null;
  if (family === 'cite' || family === 'filecite') {
    const ids = [], lines = [];
    for (const part of fields) {
      if (family === 'filecite' && /^L[1-9]\d*(?:-L?[1-9]\d*)?$/.test(part)) lines.push(part);
      // eslint-disable-next-line no-control-regex -- Native reference IDs cannot contain control characters.
      else if (part.length && part.length <= 256 && !/[\s\u0000-\u001f]/.test(part)) ids.push(part);
      else return null;
    }
    if (!ids.length || ids.length > 64) return null;
    return {kind:'native-citation', tag:'Cite', family, refs:ids, lines, source:raw, inline:true};
  }
  if (['memcite', 'entity_metadata', 'product', 'product_entity', 'url', 'imagegroup', 'image', 'images', 'image_group'].includes(family)) {
    const compatible = legacyMarkerNode(family, fields, raw, b);
    if (compatible) return compatible;
  }
  if (family === 'entity' && fields.length === 1) {
    const data = parseLiteral(fields[0], b);
    if (plainRecord(data)) return legacyMarkerNode(family, fields, raw, b);
    if (!Array.isArray(data) || data.length < 2 || data.length > 3 || data.some(v => typeof v !== 'string')) return null;
    return {kind:'component',tag:'Entity',attrs:{category:data[0],value:data[1],disambig:data[2] || ''},children:[],source:raw,inline:true};
  }
  // Keep every remaining complete token inspectable, including future families.
  // Known image/navigation families gain reader-owned archived presentations.
  let data = fields;
  if (fields.length === 1 && /^[[{]/.test(fields[0])) {
    try { data = parseLiteral(fields[0], b); } catch { /* retain literal fields */ }
  }
  return {kind:'archived-widget',family,data,source:raw,inline:false};
}

function failedSpanEnd(source, start, tag, ranges = []) {
  // Recovery never interprets attributes. It only recognizes an exact balanced
  // lexical boundary, including quoted > and nested same-name components.
  let pos = start, depth = 0, rangeIndex = 0;
  while (pos < source.length && pos - start <= RICH_LIMITS.span) {
    while (rangeIndex < ranges.length && ranges[rangeIndex][1] <= pos) rangeIndex++;
    const range = ranges[rangeIndex];
    if (range && range[0] <= pos && (range[2] === 'fence' || range[2] === 'protected') && source[pos] !== '<') {
      pos = range[1]; continue;
    }
    if (source.startsWith('<!--', pos)) {
      const stop = source.indexOf('-->', pos + 4);
      if (stop < 0 || stop - start > RICH_LIMITS.span) return source.length;
      pos = stop + 3; continue;
    }
    if (source[pos] === '`') {
      let run = 1; while (source[pos + run] === '`') run++;
      // Inline code closes with a backtick run of the same length inside
      // the paragraph. An unmatched run is ordinary punctuation and cannot
      // consume the real component close or a valid sibling.
      const after = pos + run;
      const rest = source.slice(after, start + RICH_LIMITS.span);
      const closingRuns = /`+|\r?\n[ \t]*\r?\n/g;
      pos = after;
      for (const match of rest.matchAll(closingRuns)) {
        if (match[0][0] !== '`') break;
        if (match[0].length === run) { pos = after + match.index + run; break; }
      }
      continue;
    }
    if (source[pos] !== '<') { pos++; continue; }
    const head = source.slice(pos).match(/^<(\/?)([A-Za-z][A-Za-z0-9-]*)(?=[\s/>])/);
    if (!head) { pos++; continue; }
    const closing = !!head[1], current = head[2]; pos += head[0].length;
    let quote = '', braces = 0;
    let previous = '', complete = false;
    while (pos < source.length && pos - start <= RICH_LIMITS.span) {
      const c = source[pos++];
      if (quote) { if (c === '\\') pos++; else if (c === quote) quote = ''; continue; }
      if (c === '"' || c === "'") quote = c;
      else if (c === '{') braces++;
      else if (c === '}') braces = Math.max(0, braces - 1);
      else if (c === '>' && braces === 0) { complete = true; break; }
      previous = c;
    }
    if (!complete) return source.length;
    if (current === tag) {
      if (closing) depth--; else if (previous !== '/') depth++;
      if (depth <= 0) return pos;
    }
  }
  // An unclosed component has no reliable nested/sibling boundary. Preserve its
  // complete remainder, instead of making a valid-looking widget out of a child.
  return source.length;
}
function archivedFormAt(source, start, end, b) {
  if (end <= start || end - start > RICH_LIMITS.span) return null;
  const node = parseArchivedForm(source.slice(start, end), literal => parseLiteral(literal, b));
  if (node) {
    try {
      const rows = node.model.rows.length;
      tick(b, 'iterations', rows);
      tick(b, 'nodes', 15 + rows * (node.model.form === 'scorecard' ? 22 : 7));
      tick(b, 'output', end - start + rows * 128);
    } catch { return null; }
  }
  return node;
}
function recoverArchivedForm(source, start, elementStart, tag, ranges, b) {
  // Markdown can group a complete form table and its subsequent controls into
  // one raw-HTML token. Verify the exact balanced lexical span against the
  // form's declarative grammar before accepting that shorter boundary.
  const end = failedSpanEnd(source, elementStart, tag);
  const node = archivedFormAt(source, start, end, b);
  return node ? {node, end} : {node: null, end: failedSpanEnd(source, elementStart, tag, ranges)};
}
function markerFromWords(words) {
  return `TSRICH${Array.from(words, b => b.toString(16).padStart(8, '0')).join('')}END`;
}
function opaqueMarker() {
  if (!globalThis.crypto?.getRandomValues) fail('Secure placeholder randomness unavailable');
  const bytes = new Uint32Array(4); globalThis.crypto.getRandomValues(bytes);
  return markerFromWords(bytes);
}
// Simple Markdown is still handled by the normal Markdown, math and sanitizer
// pipeline. With these introducers absent there is no rich span to protect or
// transform. Retain the protected path for candidate delimiters, fenced and
// inline code markers, explicit math, images, HTML and dense markup. Indented
// ordinary code still goes through Markdown. The layout cap bounds GFM padding.
function shortOrdinaryMarkdown(source) {
  if (source.length > 2048 || /[<>{}\uE200`~!\\$]|\[\]\(/.test(source)) return false;
  let layoutMarks = 0, inlineMarks = 0;
  for (const ch of source) {
    if ('\r\n|'.includes(ch) && ++layoutMarks > 64) return false;
    if ('[]()*_#+-.'.includes(ch) && ++inlineMarks > 128) return false;
  }
  return true;
}
// A short JSON fence can occur in a longer ordinary Markdown answer. If it
// contains no rich-language introducers, a second full GFM lex cannot produce
// a rich record. Bound this admission independently, including GFM's padded
// table cells, before handing the original string to the normal Markdown path.
function boundedFencedMarkdown(source) {
  if (source.length > RICH_LIMITS.string || !/^ {0,3}(?:`{3,}|~{3,})[ \t]*json[ \t]*\r?$/im.test(source) ||
      /[<>!\uE200\\$]|::|\{@body|\[\]\(|(?:`{3,}|~{3,})[ \t]*(?:chartjs|xaitask)/i.test(source)) return false;
  const lines = source.split('\n');
  if (lines.length > 256) return false;
  let cells = 0, blockLines = 0, widest = 0, inlineMarks = 0;
  for (const line of lines) {
    if (line.length > 2048) return false;
    if (!line.trim()) {
      cells += blockLines * widest;
      blockLines = widest = 0;
      continue;
    }
    blockLines++;
    const pipes = line.match(/\|/g)?.length || 0;
    if (pipes) {
      const trimmed = line.trim();
      // The admitting grammar already excludes escaped pipes.
      const width = pipes + 1 - Number(trimmed.startsWith('|')) - Number(trimmed.endsWith('|'));
      widest = Math.max(widest, width);
    }
    if (cells + blockLines * widest > 64) return false;
    const marks = line.match(/[[\]()*_#+.~-]/g)?.length || 0;
    if (marks > 128 || (inlineMarks += marks) > 2048) return false;
  }
  return true;
}
// This distinct path accepts only complete canonical JSON records in a small
// Markdown subset. It bounds the entire workload before rendering. General
// Markdown, non-JSON literal syntax and rejected shapes stay on the timed parser.
function compactNativeData(source) {
  if (source.length > 2048 || source.includes('\\')) return null;
  let data;
  try { data = JSON.parse(source); } catch { return null; }
  let values = 0, stringWork = 0;
  function check(value, depth) {
    if (depth > RICH_LIMITS.depth) return false;
    values++;
    if (typeof value === 'string') { stringWork += value.length + 1; return true; }
    if (!value || typeof value !== 'object') return true;
    if (Array.isArray(value)) return value.length <= RICH_LIMITS.array && value.every(item => check(item, depth + 1));
    for (const key of Object.keys(value)) {
      if (FORBIDDEN.has(key)) return false;
      stringWork += key.length + 1;
      if (!check(value[key], depth + 1)) return false;
    }
    Object.setPrototypeOf(value, null);
    return true;
  }
  // Exact round-trip also excludes duplicate keys, non-finite numbers and
  // alternate numeric spellings. Other spellings keep their original parser.
  if (!check(data, 0) || JSON.stringify(data) !== source) return null;
  return {data, values, stringWork};
}
function genuiNode(payload, raw, b) {
  return legacyNode(payload, raw, b) || (plainRecord(payload) ?
    {kind:'archived-widget', family:Object.keys(payload).join(', ') || 'widget', data:payload, source:raw, inline:false} : null);
}
function boundedNativeMarkdown(source, b) {
  if (source.length > 8192 || source.includes('\uFFFC') || source.includes('\uE205')) return null;
  const hasNative = source.includes('\uE200');
  if (!hasNative && !source.includes('|')) return null;
  const lines = source.split('\n');
  if (lines.length > 128) return null;
  const slots = [];
  let at = 0, previous = '', rows = 0, width = 0, cells = 0;
  let operations = 0, values = 0, output = 0;
  for (const original of lines) {
    const offset = at;
    at += original.length + 1;
    const line = original.endsWith('\r') ? original.slice(0,-1) : original;
    if (!line) { previous = ''; cells += rows * width; rows = width = 0; continue; }
    if (line.length > 3072 || /^\s|^(?:[-+*]|\d+[.)])\s/.test(line)) return null;
    const table = line.startsWith('|') && line.endsWith('|');
    if (previous && !(table && previous === 'table')) return null;
    previous = table ? 'table' : 'paragraph';
    if (table) {
      rows++;
      width = Math.max(width, (line.match(/\|/g)?.length || 0) - 1);
      if (cells + rows * width > 64) return null;
    }
    let valid = true;
    let prose = line.replace(/\uE200([a-z][a-z0-9_]{0,39})\uE202(\{[^\uE200-\uE202\r\n]{0,2046}\})\uE201/g, (raw, family, json, start) => {
      if (!valid) return '\uFFFC';
      const end = start + raw.length;
      if (slots.length >= 32 || start && line[start-1] !== ' ' || end < line.length && line[end] !== ' ' ||
          line.startsWith('#') || ['cite', 'filecite', 'memcite', 'entity', 'entity_metadata', 'product', 'product_entity', 'url', 'imagegroup', 'image', 'images', 'image_group'].includes(family) ||
          /[`<>!\\$|]|\]\s*[([]|(?:https?|ftp):\/\/|www\.|@/i.test(raw)) { valid = false; return '\uFFFC'; }
      const literal = compactNativeData(json);
      if (!literal) { valid = false; return '\uFFFC'; }
      let node;
      try {
        node = family === 'genui' ? genuiNode(literal.data, raw, b) :
          {kind:'archived-widget', family, data:literal.data, source:raw, inline:false};
      } catch { valid = false; return '\uFFFC'; }
      if (!node) { valid = false; return '\uFFFC'; }
      const emitted = (Number(family === 'genui') + Number(node.kind === 'archived-widget')) * raw.length;
      output += emitted;
      values += literal.values;
      operations += literal.values + literal.stringWork + emitted;
      slots.push({node, start:offset + start, end:offset + end});
      return '\uFFFC';
    });
    if (!valid) return null;
    // Only wholly matched constructs free of record sentinels may be removed
    // from this admission check. The displayed Markdown is never rewritten.
    if (table) prose = prose.slice(1,-1).replace(/\|/g,' ');
    prose = prose.replace(/^#{1,6} /,'');
    if (prose.includes('[')) prose = prose.replace(/\[[A-Za-z0-9 .'-]{1,96}\]\(https?:\/\/[A-Za-z0-9._:/?&%=#~-]{1,512}\)/g,'L');
    if (prose.includes('*')) prose = prose.replace(/\*\*([A-Za-z0-9.,;:'’" ()–—-]{1,256})\*\*/g,'B');
    if (prose.includes('`')) {
      prose = prose.replace(/`[a-zA-Z0-9 _./-]{1,64}`/g, 'C');
      if (prose.includes('`')) prose = prose.replace(/`[\p{L}\p{N} _./-]{1,64}`/gu, 'C');
    }
    if ((!/^[A-Za-z0-9 \uFFFC.,;:'’"/()–—-]+$/.test(prose) &&
         !/^[\p{L}\p{M}\p{N} \uFFFC.,;:'’"/()–—-]+$/u.test(prose)) || /(?:https?|ftp):\/\/|www\./i.test(prose)) return null;
  }
  if (!hasNative) return {content:source, records:new Map(), stats:b};
  if (!slots.length || slots.length > RICH_LIMITS.fragments || values > RICH_LIMITS.values ||
      operations > RICH_LIMITS.operations || output > RICH_LIMITS.output || !globalThis.crypto?.getRandomValues) return null;
  const words = new Uint32Array(4 * slots.length), records = new Map();
  try { globalThis.crypto.getRandomValues(words); } catch { return null; }
  let content = '', last = 0;
  for (const [index, slot] of slots.entries()) {
    const id = markerFromWords(words.subarray(index * 4, (index + 1) * 4));
    if (source.includes(id) || records.has(id)) return null;
    records.set(id, slot.node);
    content += source.slice(last, slot.start) + (slot.node.inline ? id : '\n\n' + id + '\n\n');
    last = slot.end;
  }
  Object.assign(b, {operations, values, output, fragments:records.size});
  return {content:content + source.slice(last), records, stats:b};
}
/** Call before math protection so literal attribute values are never rewritten.
 * The bounded grammar excludes mathematics outside attributes. Placeholders contain 128 random
 * bits and are checked for absence from source; records never come from text. */
export function prepareRichMarkdown(content, { preserveRejected = false } = {}) {
  const source = String(content ?? ''), records = new Map(), b = budget();
  if (!lexicalPreflight(source)) return { content: source, records, stats: b, literalOnly: true };
  if (shortOrdinaryMarkdown(source) || boundedFencedMarkdown(source)) return { content: source, records, stats: b };
  const native = boundedNativeMarkdown(source, b);
  if (native) return native;
  let ranges; try { ranges = protectedRangesForAdmittedSource(source); } catch { return { content: source, records, stats: b, literalOnly: true }; }
  let output = '', last = 0, pos = 0, rangeIndex = 0;
  while (pos < source.length && records.size < RICH_LIMITS.fragments) {
    const mathEnd = protectedMathEnd(source, pos); if (mathEnd > pos) { pos = mathEnd; continue; }
    while (rangeIndex < ranges.length && ranges[rangeIndex][1] <= pos) rangeIndex++;
    let protectedSpan = null;
    if (ranges[rangeIndex] && ranges[rangeIndex][0] <= pos) {
      const range = ranges[rangeIndex];
      if (range[0] === pos && range[2] === 'saved-wrapper') protectedSpan = { node: savedWrapperNode(source, range), end: range[1] };
      else if (range[0] === pos && range[2] === 'fence') protectedSpan = grokFenceAt(source, pos, range[1]);
      if (!protectedSpan) { pos = range[1]; continue; }
    }
    if (Date.now() - b.started > RICH_LIMITS.milliseconds) break;
    const tag = !protectedSpan && !escaped(source, pos) && richTagAt(source, pos);
    let node = protectedSpan?.node || null, end = protectedSpan?.end || pos;
    if (!protectedSpan && !escaped(source, pos) && source.startsWith('{@body', pos)) {
      try { const found = localWidgetAt(source, pos, b, ranges); node = found.node; end = found.end; }
      catch {
        // A rejected local model never grants its declaration scope to nearby
        // components. Keep its exact declaration and body available as source.
        const parser = new ComponentParser(source, pos, b, ranges);
        try {
          while (source.startsWith('{@body', parser.pos)) { parser.brace(); parser.ws(); }
          const nextTag = richTagAt(source, parser.pos);
          if (nextTag) ({node, end} = recoverArchivedForm(source, pos, parser.pos, nextTag, ranges, b));
          else end = parser.pos;
        } catch { end = source.length; }
        if (!node && preserveRejected) node = { kind: 'inert-source', source: source.slice(pos, end), inline: false };
        if (!node) { pos = Math.max(pos + 1, end); continue; }
      }
    } else if (!protectedSpan && source.startsWith('::browser-complete{', pos)) {
      node = savedBrowserStatus(source, pos);
      if (node) end = pos + node.source.length;
    } else if (!protectedSpan && !escaped(source, pos) && source.startsWith('::page-preview{', pos)) {
      const match = source.slice(pos, pos + 256).match(/^::page-preview\{\s*page_id\s*=\s*(["'])(page_[A-Za-z0-9_-]{1,160})\1\s*\}/);
      if (match) { end = pos + match[0].length; node = { kind: 'page-preview', pageId: match[2], source: match[0], inline: false }; }
    } else if (tag) {
      const parser = new ComponentParser(source, pos, b, ranges);
      try { const ast = parser.element(); end = parser.pos; node = evaluate([ast], Object.create(null), b)[0]; }
      catch {
        // A failed coherent component remains exact, inert source; later siblings
        // are still considered. Never partially interpret its nested children.
        if (tag === 'box') ({node, end} = recoverArchivedForm(source, pos, pos, tag, ranges, b));
        else if (end <= pos) end = failedSpanEnd(source, pos, tag, ranges);
        if (!node && preserveRejected) node = { kind: 'inert-source', source: source.slice(pos, end), inline: false };
        if (!node) { pos = Math.max(pos + 1, end); continue; }
      }
    } else if (!escaped(source, pos) && source.startsWith('genui', pos)) {
      const stop = source.indexOf('', pos + 7);
      if (stop >= 0 && stop - pos <= RICH_LIMITS.span) {
        end = stop + 1; const raw = source.slice(pos, end);
        try {
          const payload = parseLiteral(source.slice(pos + 7, stop), b);
          node = genuiNode(payload, raw, b);
          if (node) tick(b, 'output', raw.length);
        } catch { node = null; /* malformed/non-literal/over-budget markers remain exact source */ }
        if (!node) { pos = end; continue; }
      }
    }
    if (!node && !escaped(source, pos) && source.startsWith('', pos) && !source.startsWith('genui', pos)) {
      const stop = source.indexOf('', pos + 2);
      if (stop >= 0 && stop - pos <= RICH_LIMITS.span) {
        end = stop + 1;
        try { node = nativeMarker(source.slice(pos, end), b); } catch { /* preserve invalid protocol as source */ }
        if (!node) { pos = end; continue; }
      }
    }
    if (!node && (source[pos] === '<' || source.startsWith('[](grok_render_', pos))) {
      const found = grokAt(source, pos, {protectedRanges:ranges});
      if (found) { node = found.node; end = found.end; }
    }
    if (node) {
      if (node.kind === 'inert-source') {
        try { tick(b, 'output', node.source.length); } catch { break; }
        node.inline = INLINE.has(tag);
      }
      if (node.kind === 'component' && node.tag === 'text' && !source.slice(pos, end).includes('\n')) {
        const before = source.slice(source.lastIndexOf('\n', pos - 1) + 1, pos);
        const lineEnd = source.indexOf('\n', end), after = source.slice(end, lineEnd < 0 ? source.length : lineEnd);
        // A text run in a Markdown cell/heading/paragraph must stay phrasing
        // content; only a standalone text component creates a block marker.
        if (before.trim() || after.trim()) node.inline = true;
      }
      if (node.kind === 'grok' || node.kind === 'native-citation' || node.kind === 'archived-widget' || node.kind === 'export-block') { try { tick(b, 'output', end - pos); } catch { break; } }
      let marker; try { marker = opaqueMarker(); while (source.includes(marker) || records.has(marker)) marker = opaqueMarker(); } catch { break; }
      b.fragments++; records.set(marker, node); output += source.slice(last, pos) + (node.inline ? marker : `\n\n${marker}\n\n`);
      last = end; pos = end;
    } else pos++;
  }
  // A display caller must never re-interpret an unscanned tail as Markdown
  // after a budget failure (for example as a live image or link).
  if (preserveRejected && pos < source.length) return { content: source, records: new Map(), stats: b, literalOnly: true };
  return { content: output + source.slice(last), records, stats: b };
}
