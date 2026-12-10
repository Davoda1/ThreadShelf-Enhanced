// Some converted ChatGPT replies retain an image request as fenced JSON.
// Only an unambiguous provider record from the same assistant message can
// promote that otherwise ordinary example to a carousel.
export function soleGeneratedImageGroup(message, records, own) {
  if (own(own(message, 'author'), 'role') !== 'assistant') return undefined;
  let group;
  for (let index = 0; index < records.length; index++) {
    const item = Object.getOwnPropertyDescriptor(records, String(index));
    if (!item || !Object.hasOwn(item, 'value')) return undefined;
    if (own(item.value, 'type') !== 'image_group') continue;
    if (group) return undefined;
    group = item.value;
  }
  if (own(group, 'prefix') !== 'genui') return undefined;
  // A record carrying its own anchor is not the unanchored export variant.
  for (const key of ['start_idx', 'end_idx', 'matched_text']) {
    if (own(group, key) != null) return undefined;
  }
  return group;
}

function isCarouselRequest(text) {
  if (!text || text.length > 32_768 || !text.includes('"async_image_group"')) return false;
  let data;
  try { data = JSON.parse(text); } catch { return false; }
  if (data === null || typeof data !== 'object' || Object.keys(data).length !== 1) return false;
  const request = data.async_image_group;
  if (!request || request.layout !== 'carousel' || !Array.isArray(request.query)) return false;
  if (request.query.length < 1 || request.query.length > 32 ||
      !request.query.every(query => typeof query === 'string' && query.length <= 4096 && query.trim())) return false;
  if (Object.hasOwn(request, 'numPerQuery') && (!Number.isSafeInteger(request.numPerQuery) ||
      request.numPerQuery < 1 || request.numPerQuery > 64)) return false;
  return Object.keys(request).every(key => ['query', 'layout', 'numPerQuery'].includes(key));
}

export function findImageRequest(root) {
  // A second image marker, even inside an unsupported/nested layout, leaves
  // the intended destination ambiguous. Keep the independently saved strip.
  if (root.querySelector('.rich-image-group-unavailable, [data-archive-family="image_group"], ' +
      '[data-archive-family="i"], [data-archive-family="images"], [data-archive-family="image"]')) return null;
  let request;
  for (const node of root.querySelectorAll('pre[data-fence-language="json" i], [data-archive-family="async_image_group"]')) {
    const native = node.dataset.archiveFamily === 'async_image_group';
    const source = native ? node.querySelector('.rich-archive-source pre')?.textContent :
      node.firstElementChild?.dataset.originalCode ?? node.firstElementChild?.textContent;
    if (!native && !isCarouselRequest(source)) continue;
    if (request || node.parentNode !== root) return null;
    request = {node, source: source || ''};
  }
  return request;
}

// Replacement characters have already lost the original bytes. Prefer an
// intact label stored on this item, then its verified source hostname.
export function savedImageTitle(labels, source) {
  for (const label of labels) {
    if (typeof label === 'string' && label.length <= 2048 && label.trim() &&
        !label.includes('\uFFFD')) return label;
  }
  return source ? new URL(source).hostname : '';
}
