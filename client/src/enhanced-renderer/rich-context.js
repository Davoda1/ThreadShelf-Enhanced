import { archivedMessageMapping } from '../archived-message-mapping.js';
import {savedImageTitle, soleGeneratedImageGroup} from './image-request.js';
import {createGrokContextResolver, collectGrokCards} from './grok-renderer.js';
import {marked} from 'marked';
import {savedProducts} from './rich-products.js';
// Transient, message-scoped citation bindings. Never changes archived turns/raw.
// Bind only explicit saved identities; never infer references from array order.
const plain = value => value !== null && typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const own = (value, key) => {
  if (!plain(value) || ['__proto__', 'prototype', 'constructor'].includes(key)) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && 'value' in descriptor ? descriptor.value : undefined;
};
// Metadata arrays must be dense own data properties. Never invoke imported
// accessors or an overridden iterator, even when a future caller supplies JS.
function dataArray(value, max) {
  if (!Array.isArray(value) || Object.getOwnPropertySymbols(value).length) return null;
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value;
  if (!Number.isSafeInteger(length) || length < 0 || length > max) return null;
  const values = [];
  for (let index = 0; index < length; index++) {
    const item = Object.getOwnPropertyDescriptor(value, String(index));
    if (!item || !Object.hasOwn(item, 'value')) return null;
    values.push(item.value);
  }
  return values;
}
const bounded = (value, max) => typeof value === 'string' && value.length > 0 && value.length <= max;
const empty = Object.freeze({ references: Object.freeze(Object.create(null)) });
function safeUrl(value) {
  // eslint-disable-next-line no-control-regex -- Reject control characters in archive URLs.
  if (!bounded(value, 4096) || !/^https?:\/\//i.test(value) || /[\\\u0000-\u0020\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? value : null;
  } catch { return null; }
}
const arrayItem = (items, index) => Object.getOwnPropertyDescriptor(items, String(index))?.value;

function imageSize(value) {
  const width = own(value, 'width'), height = own(value, 'height');
  return Number.isSafeInteger(width) && width > 0 && width <= 65535 &&
    Number.isSafeInteger(height) && height > 0 && height <= 65535 ? Object.freeze({width, height}) : undefined;
}

// The exported view state describes layout and can still be loading. Only
// populated, typed records in the same saved message describe actual images.
export function savedImageGroups(message, charge = () => true) {
  const metadata = own(message, 'metadata'), records = own(metadata, 'content_references');
  const id = own(message, 'id');
  if (!Array.isArray(records) || records.length > 1024) return [];
  const widgets = own(own(metadata, 'view_state'), 'widgets');
  const generated = soleGeneratedImageGroup(message, records, own);
  const groups = [];
  let imageCount = 0, remaining = 4096;
  for (let index = 0; index < records.length && groups.length < 16 && imageCount < 64; index++) {
    if (--remaining < 0 || !charge()) break;
    const record = arrayItem(records, index);
    if (own(record, 'type') !== 'image_group') continue;
    const entries = own(record, 'images') ?? (record === generated ? [] : undefined);
    if (!Array.isArray(entries) || entries.length > 256) continue;
    const images = [];
    for (let i = 0; i < entries.length && imageCount < 64; i++) {
      if (--remaining < 0 || !charge()) break;
      const entry = arrayItem(entries, i), result = own(entry, 'image_result');
      if (!plain(result)) continue;
      const contentUrl = safeUrl(own(result, 'content_url')), thumbnailUrl = safeUrl(own(result, 'thumbnail_url'));
      const source = safeUrl(own(result, 'url'));
      const title = savedImageTitle([own(result, 'title'), own(result, 'caption'), own(result, 'alt_text'),
        own(result, 'alt'), own(entry, 'caption'), own(entry, 'alt_text')], source);
      if (!contentUrl && !thumbnailUrl && !title && !source) continue;
      images.push(Object.freeze({contentUrl, thumbnailUrl, title, source, size: imageSize(own(result, 'content_size')),
        thumbnailSize: imageSize(own(result, 'thumbnail_size'))}));
      imageCount++;
    }
    const view = bounded(id, 256) ? own(widgets, id + ':' + index) : undefined, ratio = own(view, 'aspect_ratio');
    const layout = own(view, 'layout');
    const requestCandidate = record === generated && (layout == null || layout === 'carousel');
    if (!images.length && !requestCandidate) continue;
    const match = typeof ratio === 'string' && ratio.match(/^([1-9]\d{0,2}):([1-9]\d{0,2})$/);
    const width = own(view, 'item_width');
    const pixels = typeof width === 'string' && /^\d{1,3}px$/.test(width) ? Number.parseInt(width, 10) : 0;
    groups.push(Object.freeze({images: Object.freeze(images), carousel: layout === 'carousel',
      ...(requestCandidate ? {requestCandidate: true} : {}),
      aspectRatio: match && Number(match[1]) / Number(match[2]) >= .2 && Number(match[1]) / Number(match[2]) <= 5 ? match[1] + ' / ' + match[2] : '',
      itemWidth: pixels >= 64 && pixels <= 640 ? pixels : 0}));
  }
  return Object.freeze(groups);
}

function savedSourceList(records) {
  const sources = new Map();
  let remaining = 4096;
  for (let i = 0; i < records.length && remaining > 0 && sources.size < 64; i++) {
    const record = arrayItem(records, i);
    if (own(record, 'type') !== 'sources_footnote') continue;
    const list = own(record, 'sources');
    if (!Array.isArray(list) || list.length > 256) continue;
    for (let j = 0; j < list.length && --remaining >= 0 && sources.size < 64; j++) {
      const item = arrayItem(list, j), url = safeUrl(own(item, 'url'));
      if (!url || sources.has(url)) continue;
      const title = own(item, 'title'), attribution = own(item, 'attribution');
      sources.set(url, Object.freeze({url, title: bounded(title, 2048) ? title : url,
        attribution: bounded(attribution, 256) ? attribution : ''}));
    }
  }
  return Object.freeze([...sources.values()]);
}

function chatgptReferencesFor(message) {
  const metadata = own(message, 'metadata');
  const records = dataArray(own(metadata, 'content_references'), 1024);
  if (!records) return empty;
  const references = Object.create(null), conflicts = new Set();
  let budget = 4096;
  function put(id, value) {
    if (--budget < 0) throw new RangeError('Citation metadata budget');
    // eslint-disable-next-line no-control-regex -- Reference IDs are inert bounded text.
    if (!bounded(id, 256) || /[\s\u0000-\u001f]/.test(id) || ['__proto__','prototype','constructor'].includes(id) || conflicts.has(id)) return;
    const previous = references[id];
    if (previous && (previous.url !== value.url || previous.filename !== value.filename)) { delete references[id]; conflicts.add(id); return; }
    references[id] = Object.freeze(value);
  }
  function add(item, file = false) {
    const url = safeUrl(own(item, 'url'));
    const filenameValue = own(item, 'filename') ?? own(item, 'file_name');
    const filename = bounded(filenameValue, 2048) ? filenameValue : undefined;
    if (!url && !(file && filename)) return;
    const titleValue = own(item, 'title'), title = bounded(titleValue, 2048) ? titleValue : filename || url;
    const value = {url, title, ...(filename ? {filename} : {})};
    // Direct identities are accepted only when present in saved metadata.
    const direct = own(item, 'ref_id'); if (direct !== undefined) put(direct, value);
    const refs = dataArray(own(item, 'refs'), 256);
    if (!refs) return;
    for (const ref of refs) {
      if (--budget < 0) throw new RangeError('Citation metadata budget');
      if (typeof ref === 'string') { put(ref, value); continue; }
      const turn = own(ref, 'turn_index'), index = own(ref, 'ref_index'), type = own(ref, 'ref_type');
      if (!Number.isSafeInteger(turn) || turn < 0 || !Number.isSafeInteger(index) || index < 0 || !['search', 'news', 'image', 'file', 'product', 'view', 'fetch', 'open', 'reddit', 'business'].includes(type)) continue;
      put(`turn${turn}${type}${index}`, value);
    }
  }
  try {
    for (const record of records) {
      const type = own(record, 'type');
      if (type === 'grouped_webpages' || type === 'grouped_files') {
        const items = dataArray(own(record, 'items'), 256);
        if (!items) continue;
        for (const item of items) { if (--budget < 0) return empty; add(item, type === 'grouped_files'); }
      } else if (['webpage', 'webpage_extended', 'file', 'file_citation'].includes(type)) add(record, type === 'file' || type === 'file_citation');
    }
  } catch { return empty; }
  const products = savedProducts(records, own, dataArray);
  const imageGroups = savedImageGroups(message), sourceList = savedSourceList(records);
  return products || imageGroups.length || sourceList.length || Object.keys(references).length
    ? Object.freeze({references: Object.freeze(references), ...(products ? {products} : {}),
      ...(imageGroups.length ? {imageGroups} : {}), ...(sourceList.length ? {sourceList} : {})}) : empty;
}
// Page links are presentation metadata, scoped to this original message. A
// saved link label is not asserted to be the Page's exact title or contents.
// Markdown's lexer keeps links in code fences/inline code out of this map.
function pageLinksFor(message, turn) {
  const pages = Object.create(null), conflicts = new Set();
  let count = 0;
  function add(urlValue, titleValue, titleSource) {
    if (++count > 1024) throw new RangeError('Page metadata budget');
    const url = safeUrl(urlValue);
    if (!url) return;
    const parsed = new URL(url);
    if (parsed.hostname !== 'chatgpt.com' || parsed.port) return;
    const match = /^\/(?:space|s)\/(page_[A-Za-z0-9_-]{1,128})\/?$/.exec(parsed.pathname);
    if (!match || conflicts.has(match[1])) return;
    const id = match[1], title = bounded(titleValue, 2048) ? titleValue : undefined;
    const previous = pages[id];
    if (previous && previous.url !== url) { delete pages[id]; conflicts.add(id); return; }
    if (previous?.titleSource === 'saved-metadata' || previous?.title && titleSource === 'saved-link') return;
    pages[id] = Object.freeze({url, ...(title ? {title, titleSource} : {})});
  }
  try {
    const metadata = own(message, 'metadata'), records = dataArray(own(metadata, 'content_references'), 1024);
    if (records) for (const record of records) {
      const type = own(record, 'type');
      if (['link_title', 'webpage', 'webpage_extended'].includes(type)) add(own(record, 'url'), own(record, 'title'), 'saved-metadata');
      if (type === 'grouped_webpages') {
        const items = dataArray(own(record, 'items'), 256);
        if (items) for (const item of items) add(own(item, 'url'), own(item, 'title'), 'saved-metadata');
      }
    }
    const parts = own(own(message, 'content'), 'parts');
    const sources = [];
    if (Array.isArray(parts) && parts.length <= 256) for (let i = 0; i < parts.length; i++) {
      const descriptor = Object.getOwnPropertyDescriptor(parts, String(i));
      if (descriptor && 'value' in descriptor && typeof descriptor.value === 'string') sources.push(descriptor.value);
    }
    // Server-only adapters can retain the complete text without the original
    // message object. Resolve only a link literally saved in that same turn.
    if (!sources.length) for (const key of ['ai', 'human', 'user', 'thinking']) {
      const source = own(turn, key); if (typeof source === 'string') sources.push(source);
    }
    let length = 0, tokens = 0;
    for (const source of sources) {
      length += source.length; if (length > 2 * 1024 * 1024) return Object.freeze(Object.create(null));
      if (!source.includes('page_')) continue;
      marked.walkTokens(marked.lexer(source, {gfm: true}), token => {
        if (++tokens > 20000) throw new RangeError('Page token budget');
        if (token.type === 'link') add(token.href, token.text, 'saved-link');
      });
    }
  } catch { return Object.freeze(Object.create(null)); }
  return Object.freeze(pages);
}
export function referencesFor(message, turn) {
  const context = chatgptReferencesFor(message);
  const grokCards = collectGrokCards(message);
  const pages = pageLinksFor(message, turn);
  return Object.freeze({
    ...context,
    ...(Object.keys(grokCards).length ? {grokCards} : {}),
    ...(Object.keys(pages).length ? {pages} : {}),
  });
}
function createChatGPTContextResolver(thread) {
  const mapping = archivedMessageMapping(own(thread, 'raw'));
  if (!plain(mapping)) return turn => referencesFor(undefined, turn);
  const ids = Object.keys(mapping);
  if (ids.length > 20000) return () => empty;
  const messages = new Map(), duplicates = new Set(), cache = new WeakMap();
  for (const id of ids) {
    const message = own(own(mapping, id), 'message'), messageId = own(message, 'id');
    if (!bounded(messageId, 256)) continue;
    if (messages.has(messageId)) duplicates.add(messageId);
    else messages.set(messageId, message);
  }
  return turn => {
    const messageId = own(turn, 'source_message_id'), nodeId = own(turn, 'source_node_id');
    if (!bounded(messageId, 256)) return referencesFor(undefined, turn);
    let message;
    if (bounded(nodeId, 256)) {
      message = own(own(mapping, nodeId), 'message');
      if (own(message, 'id') !== messageId) return empty;
    } else {
      if (duplicates.has(messageId)) return empty;
      message = messages.get(messageId);
    }
    if (!plain(message)) return empty;
    if (!cache.has(message)) cache.set(message, referencesFor(message, turn));
    return cache.get(message);
  };
}

export function createRichContextResolver(thread) {
  const chatgpt=createChatGPTContextResolver(thread),grok=createGrokContextResolver(thread);
  return turn => {
    const context=chatgpt(turn),extra=grok(turn);
    return Object.keys(extra.grokCards || {}).length ? Object.freeze({...context,...extra}) : context;
  };
}
