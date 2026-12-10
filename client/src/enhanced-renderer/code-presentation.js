// Keep syntax-highlighted source separate from presentation-only line numbers.
// Splitting a multiline token clones its element ancestry rather than flattening
// HTML or re-highlighting lines independently (which loses multiline grammars).
import { tr } from './locale.js';

export const MAX_NUMBERED_CODE_LINES = 10_000;

// Marked normalizes Markdown line endings and container indentation. Its code
// tokens can include the newline that introduces a closing fence, or omit the
// last newline at EOF. Use the actual token boundaries for copy and display.
export function codeTokenText(token) {
  if (typeof token === 'string') return token;
  const text = token?.text || '', raw = token?.raw || '';
  if (token?.codeBlockStyle === 'indented' || (!text.endsWith('\n') && !raw.endsWith('\n'))) return text;

  const opening = /^ {0,3}(`{3,}|~{3,})/.exec(raw);
  const start = raw.indexOf('\n') + 1;
  if (!opening || !start) return text;
  let end = raw.length;
  while (end > start && raw[end - 1] === '\n') end--;
  const lastLine = raw.lastIndexOf('\n', end - 1) + 1;
  const closing = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(raw.slice(lastLine, end));
  const closed = lastLine >= start && closing?.[1].startsWith(opening[1]);
  const body = raw.slice(start, closed ? Math.max(start, lastLine - 1) : raw.length);

  // The lexer already removed blockquote/list prefixes from raw. It also
  // adjusts indentation inside an indented fence in text, including tabs.
  if (!raw.startsWith(' ')) return body;
  let difference = 0;
  for (const ch of body) if (ch === '\n') difference++;
  for (const ch of text) if (ch === '\n') difference--;
  if (difference === 1) return text + '\n';
  if (difference === -1 && text.endsWith('\n')) return text.slice(0, -1);
  return text;
}

function exceedsLineLimit(source) {
  let lines = 1;
  let offset = source.indexOf('\n');
  while (offset !== -1) {
    if (++lines > MAX_NUMBERED_CODE_LINES) return true;
    offset = source.indexOf('\n', offset + 1);
  }
  return false;
}

function highlightedLines(code) {
  const doc = code.ownerDocument;
  const lines = [doc.createDocumentFragment()];
  const ancestors = [];
  let copies = [];
  const parent = () => copies.at(-1) || lines.at(-1);
  const nextLine = () => {
    lines.push(doc.createDocumentFragment());
    copies = [];
    for (const ancestor of ancestors) {
      const clone = ancestor.cloneNode(false);
      parent().append(clone);
      copies.push(clone);
    }
  };
  const visit = node => {
    if (node.nodeType === 3) {
      const pieces = (node.nodeValue || '').split('\n');
      pieces.forEach((piece, index) => {
        if (index) nextLine();
        if (piece) parent().append(doc.createTextNode(piece));
      });
    } else if (node.nodeType === 1) {
      const clone = node.cloneNode(false);
      parent().append(clone);
      ancestors.push(node);
      copies.push(clone);
      for (const child of node.childNodes) visit(child);
      ancestors.pop();
      copies.pop();
    }
  };
  for (const child of code.childNodes) visit(child);
  return lines;
}

export function applyCodeBlockPresentation(pre, { codeWrap = false, codeLineNumbers = false } = {}) {
  pre.classList.toggle('code-wrap', codeWrap);
  const code = pre.querySelector('code');
  if (!code || !codeLineNumbers || pre.classList.contains('code-line-numbers')) return;
  // Do not turn a generated file with hundreds of thousands of lines into
  // hundreds of thousands of extra DOM elements. Source remains complete.
  if (exceedsLineLimit(code.dataset.originalCode ?? code.textContent ?? '')) {
    const note = code.ownerDocument.createElement('span');
    note.className = 'code-block-note';
    note.textContent = tr('Line numbers unavailable for this large block');
    const titlebar = pre.querySelector('.code-block-titlebar');
    if (titlebar) titlebar.querySelector('.code-block-language')?.after(note);
    else pre.prepend(note);
    pre.dataset.lineNumbersLimited = 'true';
    return;
  }
  const lines = highlightedLines(code);
  const fragment = code.ownerDocument.createDocumentFragment();
  lines.forEach((content, index) => {
    const line = code.ownerDocument.createElement('span');
    line.className = 'code-line';
    const number = code.ownerDocument.createElement('span');
    number.className = 'code-line-number';
    number.setAttribute('aria-hidden', 'true');
    number.setAttribute('role', 'presentation');
    // The numeral is CSS generated content on an empty, unselectable element.
    // It cannot enter textContent, clipboard source, or conversation exports.
    number.dataset.lineNumber = String(index + 1);
    const source = code.ownerDocument.createElement('span');
    source.className = 'code-line-source';
    source.append(content);
    // A visually empty block is omitted by native browser text selection. An
    // explicit break retains an internal empty source line without adding text
    // (or a placeholder character) to the canonical code. The final empty row
    // already represents the preceding newline and must not add a second one.
    if (!source.textContent && index < lines.length - 1) {
      source.append(code.ownerDocument.createElement('br'));
    }
    line.append(number, source);
    fragment.append(line);
    if (index < lines.length - 1) fragment.append(code.ownerDocument.createTextNode('\n'));
  });
  code.replaceChildren(fragment);
  pre.classList.add('code-line-numbers');
  pre.style.setProperty('--code-line-digits', String(String(lines.length).length));
}
