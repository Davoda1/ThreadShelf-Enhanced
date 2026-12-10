/** Presentation adapters for archived ChatGPT message wrappers. The Markdown
 * lexer decides which openings are markup. Wrapper contents stay message data. */
function startsBlock(source, at) {
  const from = Math.max(0, at - 4);
  const before = source.slice(from, at);
  return (from === 0 && /^ {0,3}$/.test(before)) || /\n {0,3}$/.test(before);
}

function endsBlock(source, at) {
  while (source[at] === ' ' || source[at] === '\t') at++;
  return at === source.length || source[at] === '\n' || (source[at] === '\r' && source[at + 1] === '\n');
}

export function savedWrapperOpening(source, at) {
  if (!source.startsWith('<MemoryCite', at) && !source.startsWith('<CodeBlock', at) && !source.startsWith('<WritingBlock', at)) return null;
  const head = source.slice(at, at + 320);
  const memory = /^<MemoryCite[ \t]*\/>/.exec(head);
  if (memory) return { type: 'memory', at, bodyStart: at + memory[0].length };

  if (!startsBlock(source, at)) return null;
  const opening = /^<(CodeBlock|WritingBlock)(?=[\s>])([^<>\r\n]*)>/.exec(head);
  if (!opening) return null;
  const attributes = Object.create(null);
  let rest = opening[2].trimEnd();
  while (rest) {
    const item = /^[ \t]+([a-z]+)[ \t]*=[ \t]*(?:"([^"]*)"|'([^']*)')/.exec(rest);
    if (!item || Object.hasOwn(attributes, item[1])) return null;
    attributes[item[1]] = item[2] ?? item[3];
    rest = rest.slice(item[0].length);
  }

  const tag = opening[1], bodyStart = at + opening[0].length;
  if (tag === 'CodeBlock') {
    if (Object.keys(attributes).some(key => key !== 'language')) return null;
    if (attributes.language !== undefined && !/^[a-zA-Z0-9_#+.-]{1,48}$/.test(attributes.language)) return null;
    return { type: 'code', tag, at, bodyStart, language: attributes.language || '' };
  }
  if (attributes.variant !== 'document' || Object.keys(attributes).some(key => key !== 'variant' && key !== 'id')) return null;
  if (attributes.id !== undefined && !/^[a-zA-Z0-9_-]{1,80}$/.test(attributes.id)) return null;
  return { type: 'document', tag, at, bodyStart };
}

/** Complete each direct wrapper before the rich scanner visits its children.
 * Document Markdown can quote a closing tag in fenced code, an inline code
 * span, or an HTML example. CodeBlock bodies are opaque program text. */
export function savedWrapperRanges(source, openings, protectedRanges, closingAt, spanLimit) {
  const ranges = [];
  let consumed = 0, protectedIndex = 0;
  for (const open of openings) {
    if (open.at < consumed) continue;
    while (protectedIndex < protectedRanges.length && protectedRanges[protectedIndex][1] <= open.at) protectedIndex++;
    const enclosing = protectedRanges[protectedIndex];
    if (enclosing && enclosing[0] <= open.at && open.at < enclosing[1]) continue;
    let stop = open.bodyStart, bodyEnd = stop;
    if (open.tag) {
      const closeLength = open.tag.length + 3;
      const firstClose = closingAt(open.tag, open.bodyStart);
      let close = firstClose, closeRangeIndex = protectedIndex;
      while (close >= 0 && close + closeLength - open.at <= spanLimit) {
        while (closeRangeIndex < protectedRanges.length && protectedRanges[closeRangeIndex][1] <= close) closeRangeIndex++;
        const covering = protectedRanges[closeRangeIndex];
        const quotedClose = open.type === 'document' && covering && covering[0] < close && close < covering[1];
        if (!quotedClose && endsBlock(source, close + closeLength)) break;
        close = closingAt(open.tag, quotedClose ? covering[1] : close + closeLength);
      }
      if (close < 0 || close + closeLength - open.at > spanLimit) {
        // Use the same inert span as an unrecognized HTML token. An incomplete
        // wrapper can coexist with a well-formed card in the next paragraph.
        consumed = Math.max(open.tokenEnd, firstClose >= 0 && firstClose + closeLength - open.at <= spanLimit ? firstClose + closeLength : open.bodyStart);
        ranges.push([open.at, consumed, 'protected']);
        continue;
      }
      protectedIndex = closeRangeIndex;
      bodyEnd = close;
      stop = close + closeLength;
    }
    ranges.push([open.at, stop, 'saved-wrapper', { ...open, bodyEnd }]);
    consumed = stop;
  }
  return ranges;
}

export function savedWrapperNode(source, range) {
  const [start, end, , open] = range;
  return {
    kind: 'export-block', type: open.type, text: source.slice(open.bodyStart, open.bodyEnd),
    language: open.language, source: source.slice(start, end), inline: open.type === 'memory',
  };
}

export function savedBrowserStatus(source, at) {
  if (!source.startsWith('::browser-complete{', at) || !startsBlock(source, at)) return null;
  // eslint-disable-next-line no-control-regex -- Do not accept control characters in archive labels.
  const result = /^::browser-complete\{[ \t]*title[ \t]*=[ \t]*(?:"([^"\u0000-\u001f]{1,240})"|'([^'\u0000-\u001f]{1,240})')[ \t]*\}/.exec(source.slice(at, at + 320));
  if (!result || !endsBlock(source, at + result[0].length)) return null;
  return { kind: 'export-block', type: 'status', text: result[1] ?? result[2], source: result[0], inline: false };
}

function fencedSource(body, language) {
  // A delimiter longer than every possible closing fence keeps literal code,
  // including embedded Markdown or TeX, on the normal highlighted-code path.
  let length = 3;
  for (const m of body.matchAll(/^ {0,3}(~{3,})[ \t]*\r?$/gm)) length = Math.max(length, m[1].length + 1);
  const fence = '~'.repeat(length);
  return fence + language + '\n' + body + '\n' + fence;
}

export function renderExportBlock(node, { document, renderMarkdown, t }) {
  if (node.type === 'memory') {
    const chip = document.createElement('span');
    chip.className = 'rich-citation rich-citation-unresolved';
    chip.textContent = t('Memory reference');
    chip.title = t('Source unavailable');
    return chip;
  }
  if (node.type === 'status') {
    const note = document.createElement('aside');
    note.className = 'rich-passive rich-browser-status';
    note.textContent = node.text;
    return note;
  }
  if (node.type === 'code') {
    const template = document.createElement('template');
    template.innerHTML = renderMarkdown(fencedSource(node.text, node.language));
    return template.content;
  }
  const article = document.createElement('article');
  article.className = 'rich-writing-document';
  article.innerHTML = renderMarkdown(node.text);
  return article;
}
