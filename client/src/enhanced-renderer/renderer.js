// Rendering pipeline adapted from ThreadShelf Local Reader 3.3.0 (MIT).
// See ATTRIBUTION.md. Source messages are never rewritten by these adapters.
import { marked } from 'marked';
import { highlighter, normalizeCodeLanguage, getCodeLanguageLabel } from './highlight.js';
import { tr } from './locale.js';
import { prepareRichMarkdown } from './rich-parser.js';
import { renderRichHtml, appendSavedMessageReferences, placeBoundRichImages, mountLocalWidgetInteractions } from './rich-renderer.js';
import { normalizeSavedRasterAssets } from './saved-raster-assets.js';
import { addHtmlPreview } from './html-preview.js';
import { referencesFor, createRichContextResolver } from './rich-context.js';
import { mountChartInteractions } from './rich-chart-interactions.js';
import { buildMermaidRepairCandidates } from './mermaid-repair.js';
import { discardMathRecords, protectMathInMarkdown, restoreMathPlaceholders, renderMathPlaceholders } from './math.js';
import { createImageSlot, safeImageUrl, mountImages, configureImages } from './images.js';
import { codeDownloadFileName } from './code-downloads.js';
import { applyCodeBlockPresentation, codeTokenText } from './code-presentation.js';
import { parseSvgPreview } from './svg-preview.js';
import { createVeniceCitationExtension } from './venice-citations.js';
import { createFileCitationExtension } from './file-citations.js';
import { renderSafeHtml, SAFE_HTML_TAGS, safeHtmlAttribute } from './safe-html.js';
marked.use(createVeniceCitationExtension({ t: tr }));
marked.use({ extensions: [createFileCitationExtension({ style: 'tagged', title: () => tr('File reference only. This link does not open a file.') })] });
marked.setOptions({
  breaks: true,
  gfm: true,
});

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractLanguageFromClassName(className = '') {
  const match = String(className).match(/(?:^|\s)(?:language|lang)-([^\s]+)/i);
  return match ? match[1] : '';
}

function createMarkedRenderer() {
  const renderer = new marked.Renderer();
  const defaultLink = renderer.link.bind(renderer);

  renderer.code = function code(token) {
    const text = codeTokenText(token);
    const lang = typeof token === 'object' ? token?.lang || '' : '';
    const language = normalizeCodeLanguage(lang);
    return `<pre class="language-${language}" data-language="${escapeHtml(getCodeLanguageLabel(language, lang))}" data-fence-language="${escapeHtml(lang)}"><code class="language-${language}" data-language="${language}">${escapeHtml(text)}</code></pre>\n`;
  };

  renderer.link = function link(token) {
    const html = defaultLink(token);
    return html.replace(/^<a /, '<a target="_blank" rel="noopener noreferrer" ');
  };

  renderer.image = function image(token) {
    const url = safeImageUrl(token.href) || '';
    return `<span class="archived-image-source" data-image-url="${escapeHtml(url)}" data-image-source="${escapeHtml(token.href || '')}" data-image-label="${escapeHtml(token.text || '')}"></span>`;
  };

  // Reconstruct only allowlisted inert formatting. Unsupported tags/attributes
  // remain visible source; archive content cannot borrow application classes.
  renderer.html = function html(token) {
    const raw = typeof token === 'string' ? token : token?.raw || token?.text || '';
    return renderSafeHtml(raw);
  };

  return renderer;
}

const markedRenderer = createMarkedRenderer();

function markCodeBlockLanguage(block, language) {
  const pre = block.closest('pre');
  const className = `language-${language}`;

  block.className = Array.from(block.classList)
    .filter((name) => !/^(?:language|lang)-/i.test(name) && name !== 'hljs')
    .join(' ');
  block.classList.add(className);
  block.dataset.language = language;

  if (pre) {
    pre.classList.remove(...Array.from(pre.classList).filter((name) => /^(?:language|lang)-/i.test(name)));
    pre.classList.add(className);
    if (!pre.dataset.language) pre.dataset.language = getCodeLanguageLabel(language);
  }
}

function highlightCodeBlock(block) {
  const hljs = highlighter;
  // data-language is already canonical. Reinterpreting it as a fence alias would
  // turn the canonical Shell Session grammar into the generic shell/Bash alias.
  const language = block.dataset.language && hljs.getLanguage(block.dataset.language)
    ? block.dataset.language : normalizeCodeLanguage(extractLanguageFromClassName(block.className));
  const rawCode = block.textContent || '';
  block.dataset.originalCode = rawCode;

  markCodeBlockLanguage(block, language);

  // Mermaid fences are rendered as diagrams after the sanitized Markdown is
  // inserted into the document. Preserve their source verbatim here.
  if (language === 'mermaid') return;

  // Highlighting a huge generated source file can monopolize the browser. Its
  // complete source remains readable/copyable without running grammar regexes.
  if (rawCode.length <= 100_000 && hljs && typeof hljs.highlightElement === 'function') {
    try {
      delete block.dataset.highlighted;
      block.removeAttribute('data-highlighted');
      hljs.highlightElement(block);
      block.dataset.highlighted = 'true';
      return;
    } catch (error) {
      console.warn(`Syntax highlighting failed for ${language}; using plain text.`, error);
    }
  }

  block.textContent = rawCode;
  block.classList.add('hljs');
  block.dataset.highlighted = 'true';
}

function sanitizeRenderedHtml(html) {
  const template = document.createElement('template');
  template.innerHTML = html;

  const allowedTags = new Set([
    ...[...SAFE_HTML_TAGS].map(tag => tag.toUpperCase()),
    'P', 'BR', 'HR', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
    'BLOCKQUOTE', 'UL', 'OL', 'LI', 'STRONG', 'B', 'EM', 'I', 'U', 'INS', 'DEL', 'S', 'MARK',
    'CODE', 'PRE', 'A', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD',
    'SPAN', 'DIV', 'SUP', 'SUB', 'KBD', 'INPUT',
  ]);
  const globalAttrs = new Set(['class', 'title']);
  const perTagAttrs = {
    A: new Set(['href', 'target', 'rel']),
    PRE: new Set(['data-language', 'data-fence-language']),
    CODE: new Set(['data-language', 'data-highlighted', 'data-original-code']),
    SPAN: new Set(['data-chatgpt-math-id', 'data-image-url', 'data-image-source', 'data-image-label', 'aria-label', 'role', 'aria-disabled', 'aria-hidden']),
    DIV: new Set(['data-chatgpt-math-id']),
    TH: new Set(['align', 'colspan', 'rowspan']),
    TD: new Set(['align', 'colspan', 'rowspan']),
    OL: new Set(['start']),
    INPUT: new Set(['type', 'checked', 'disabled']),
  };

  for (const element of [...template.content.querySelectorAll('*')]) {
    if (!allowedTags.has(element.tagName)) {
      element.replaceWith(document.createTextNode(element.textContent || ''));
      continue;
    }

    for (const attr of [...element.attributes]) {
      const name = attr.name.toLowerCase();
      // Safe archived formatting gets a second validation after HTML parsing.
      // App-generated classes/data attributes still use the existing allowlist.
      const safeFormatting = safeHtmlAttribute(element.tagName, name, attr.value);
      if (safeFormatting !== null) {
        element.setAttribute(name, safeFormatting);
        continue;
      }
      const allowed = globalAttrs.has(name) || perTagAttrs[element.tagName]?.has(name);
      if (!allowed || name.startsWith('on') || name === 'style') {
        element.removeAttribute(attr.name);
      }
    }

    if (element.tagName === 'A') {
      const href = element.getAttribute('href') || '';
      const safe = /^(?:https?:\/\/|mailto:|#)/i.test(href);
      if (!safe) element.removeAttribute('href');
      element.setAttribute('target', '_blank');
      element.setAttribute('rel', 'noopener noreferrer');
    }
    if (element.tagName === 'INPUT') {
      element.setAttribute('type', 'checkbox');
      element.setAttribute('disabled', '');
    }
  }

  template.content.querySelectorAll('pre code').forEach((block) => highlightCodeBlock(block));
  return template.innerHTML;
}

function createDownloadButton() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'code-action-button code-download-button';
  button.dataset.downloadCode = '1';
  button.textContent = tr('Download');
  button.setAttribute('aria-label', tr('Download code block'));
  return button;
}

function addSvgPreview(pre, code, controls, signal) {
  if (!pre.hasAttribute('data-fence-language')) return;
  const imageSource = parseSvgPreview(code.dataset.originalCode ?? code.textContent ?? '', pre.dataset.fenceLanguage);
  if (!imageSource) return;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'code-action-button code-svg-toggle';
  toggle.dataset.toggleSvg = '1';
  toggle.textContent = tr('Render');
  toggle.setAttribute('aria-pressed', 'false');
  toggle.setAttribute('aria-label', tr('Show SVG preview'));
  toggle.title = tr('Show SVG preview');
  const preview = document.createElement('span');
  preview.className = 'code-svg-preview';
  preview.hidden = true;
  // The SVG is always an image, never application markup or a navigable document.
  for (const event of ['click', 'auxclick', 'contextmenu', 'dragstart']) {
    preview.addEventListener(event, action => action.preventDefault(), { signal });
  }
  const image = document.createElement('img');
  image.alt = tr('SVG preview');
  image.draggable = false;
  image.addEventListener('error', () => {
    preview.hidden = true;
    code.hidden = false;
    toggle.disabled = true;
    toggle.textContent = tr('Render');
    toggle.setAttribute('aria-pressed', 'false');
    toggle.setAttribute('aria-label', tr('SVG preview unavailable'));
    toggle.title = tr('SVG preview unavailable');
  }, { once: true, signal });
  preview.append(image);
  pre.svgPreviewSource = imageSource;
  pre.append(preview);
  controls.append(toggle);
}

function toggleSvgPreview(button) {
  const pre = button.closest('pre');
  const code = pre?.querySelector('code');
  const preview = pre?.querySelector('.code-svg-preview');
  const image = preview?.querySelector('img');
  if (!code || !preview || !image || !pre.svgPreviewSource || button.disabled) return;
  const show = preview.hidden;
  if (show && !image.hasAttribute('src')) image.src = pre.svgPreviewSource;
  preview.hidden = !show;
  code.hidden = show;
  button.textContent = tr(show ? 'Code' : 'Render');
  button.setAttribute('aria-pressed', String(show));
  const label = tr(show ? 'Show SVG code' : 'Show SVG preview');
  button.setAttribute('aria-label', label);
  button.title = label;
}

function addCodeBlockControls(container, options, signal) {
  container.querySelectorAll('pre').forEach((pre) => {
    if (pre.classList.contains('has-code-controls')) return;
    const code = Array.from(pre.children).find((child) => child.tagName?.toLowerCase() === 'code') || pre.querySelector('code');
    if (!code) return;

    const languageLabel = pre.dataset.language || getCodeLanguageLabel(
      normalizeCodeLanguage(code.dataset.language || extractLanguageFromClassName(code.className)),
    );

    const titlebar = document.createElement('span');
    titlebar.className = 'code-block-titlebar';

    const label = document.createElement('span');
    label.className = 'code-block-language';
    label.textContent = languageLabel;

    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'code-action-button code-copy-button';
    copyButton.textContent = tr('Copy');
    copyButton.setAttribute('aria-label', tr('Copy code block to clipboard'));

    const controls = document.createElement('span');
    controls.className = 'code-block-actions';
    if (options.rich) {
      addSvgPreview(pre, code, controls, signal);
      addHtmlPreview(pre, code, controls, signal);
    }
    if (options.codeDownloads) controls.append(createDownloadButton());
    controls.append(copyButton);
    titlebar.append(label, controls);
    pre.insertBefore(titlebar, pre.firstChild);
    pre.classList.add('has-code-controls');
    applyCodeBlockPresentation(pre, options);
  });
}

function upgradeMermaidBlocks(container, options) {
  const blocks = [];

  container.querySelectorAll('pre.language-mermaid').forEach((pre) => {
    const code = pre.querySelector('code');
    if (!code) return;

    const figure = document.createElement('figure');
    figure.className = 'mermaid-block';
    figure.dataset.mermaidState = 'pending';
    figure.mermaidSource = code.textContent || '';
    figure.mermaidRepairSource = '';
    figure.mermaidRenderSource = figure.mermaidSource;
    figure.mermaidDisplayMode = 'original';
    figure.mermaidOriginalError = null;
    figure.dataset.codeIndex = pre.dataset.codeIndex;
    figure.dataset.fenceLanguage = pre.dataset.fenceLanguage || 'mermaid';
    figure.mermaidCodePresentation = options;

    const titlebar = document.createElement('figcaption');
    titlebar.className = 'code-block-titlebar mermaid-titlebar';

    const label = document.createElement('span');
    label.className = 'code-block-language';
    label.textContent = 'Mermaid';

    const rightControls = document.createElement('span');
    rightControls.className = 'mermaid-titlebar-right';

    const versionToggle = document.createElement('button');
    versionToggle.type = 'button';
    versionToggle.className = 'code-action-button code-copy-button mermaid-copy-button mermaid-version-toggle';
    versionToggle.dataset.toggleMermaidVersion = '1';
    versionToggle.textContent = tr('Repaired');
    versionToggle.hidden = true;
    versionToggle.setAttribute('aria-pressed', 'true');
    versionToggle.setAttribute('aria-label', tr('Showing repaired Mermaid; click to show original'));
    versionToggle.title = tr('Showing repaired version; click to show original');

    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'code-action-button code-copy-button mermaid-copy-button';
    copyButton.dataset.copyMermaid = '1';
    copyButton.dataset.defaultLabel = tr('Copy');
    copyButton.textContent = tr('Copy');
    copyButton.setAttribute('aria-label', tr('Copy displayed Mermaid source to clipboard'));

    const diagram = document.createElement('div');
    diagram.className = 'mermaid-diagram';
    diagram.setAttribute('aria-busy', 'true');
    diagram.setAttribute('aria-label', tr('Mermaid diagram'));

    const loading = document.createElement('span');
    loading.className = 'mermaid-loading';
    loading.textContent = tr('Rendering diagram…');

    rightControls.append(versionToggle);
    if (options.codeDownloads) rightControls.append(createDownloadButton());
    rightControls.append(copyButton);
    titlebar.append(label, rightControls);
    diagram.appendChild(loading);
    figure.append(titlebar, diagram);
    pre.replaceWith(figure);
    blocks.push(figure);
  });

  return blocks;
}

function effectiveMermaidTheme() {
  if (document.documentElement.classList.contains('high-contrast') || document.documentElement.dataset.contrast === 'high') return 'dark';
  const explicit = document.documentElement.dataset.theme;
  if (explicit === 'dark' || explicit === 'light') return explicit;
  return 'dark';
}

function configureMermaid() {
  const mermaid = window.mermaid;
  if (!mermaid || typeof mermaid.initialize !== 'function' || typeof mermaid.render !== 'function') {
    return null;
  }

  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    suppressErrorRendering: true,
    theme: effectiveMermaidTheme() === 'dark' ? 'dark' : 'default',
    htmlLabels: false,
    maxTextSize: 50000,
    maxEdges: 500,
    flowchart: { htmlLabels: false },
    secure: [
      'secure',
      'securityLevel',
      'startOnLoad',
      'suppressErrorRendering',
      'theme',
      'themeVariables',
      'themeCSS',
      'fontFamily',
      'htmlLabels',
      'maxTextSize',
      'maxEdges',
    ],
  });
  return mermaid;
}

function mermaidErrorMessage(error) {
  const text = error instanceof Error ? error.message : String(error || 'Unknown Mermaid error');
  return text.replace(/\s+/g, ' ').trim().slice(0, 500);
}

function currentMermaidSource(block) {
  if (block?.mermaidDisplayMode === 'repaired' && block.mermaidRepairSource) {
    return block.mermaidRepairSource;
  }
  return block?.mermaidSource || '';
}

function updateMermaidVersionToggle(block, visible = Boolean(block?.mermaidRepairSource)) {
  const button = block?.querySelector('[data-toggle-mermaid-version]');
  if (!button) return;

  button.hidden = !visible;
  if (!visible) return;

  const repaired = block.mermaidDisplayMode === 'repaired';
  button.textContent = repaired ? tr('Repaired') : tr('Original');
  button.setAttribute('aria-pressed', String(repaired));
  button.setAttribute(
    'aria-label',
    repaired
      ? tr('Showing repaired Mermaid; click to show original')
      : tr('Showing original Mermaid; click to show repaired'),
  );
  button.title = repaired
    ? tr('Showing repaired version; click to show original')
    : tr('Showing original version; click to show repaired');
}

function replaceDiagramLabels(root) {
  const boxes = root.querySelectorAll('foreignObject');
  if (!boxes.length) return;
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const context = document.createElement('canvas').getContext('2d');
  for (const box of boxes) {
    const [x, y, width, height] = ['x', 'y', 'width', 'height'].map(key => Number(box.getAttribute(key)));
    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
      box.remove();
      continue;
    }
    const label = box.cloneNode(true);
    for (const node of label.querySelectorAll('style,template')) node.remove();
    for (const node of label.querySelectorAll('br')) node.replaceWith('\n');
    for (const node of label.querySelectorAll('p,div,li')) node.append('\n');
    const paragraphs = label.textContent.split('\n').map(value => value.trim()).filter(Boolean);
    if (!paragraphs.length) { box.remove(); continue; }
    const weight = label.querySelector('b,strong') ? 'bold' : 'normal';
    const size = 16;
    if (context) context.font = weight + ' ' + size + 'px sans-serif';
    const measure = value => context ? context.measureText(value).width : value.length * size * 0.55;
    const lines = [];
    for (const paragraph of paragraphs) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? line + ' ' + word : word;
        if (line && measure(next) > width) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
    }
    const lineHeight = Math.min(size * 1.2, height / lines.length);
    const fontSize = Math.min(size, lineHeight / 1.2);
    const text = document.createElementNS(svgNamespace, 'text');
    text.setAttribute('font-family', 'sans-serif');
    text.setAttribute('font-size', String(fontSize));
    text.setAttribute('font-weight', weight);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'central');
    for (const [index, line] of lines.entries()) {
      const span = document.createElementNS(svgNamespace, 'tspan');
      span.setAttribute('x', String(x + width / 2));
      span.setAttribute('y', String(y + height / 2 + (index - (lines.length - 1) / 2) * lineHeight));
      if (measure(line) * fontSize / size > width) {
        span.setAttribute('textLength', String(width));
        span.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
      span.textContent = line;
      text.append(span);
    }
    box.replaceWith(text);
  }
}

function showMermaidSvg(block, svg, mode) {
  const diagram = block.querySelector('.mermaid-diagram');
  if (!diagram) return;
  const template = document.createElement('template');
  template.innerHTML = svg;
  replaceDiagramLabels(template.content);
  diagram.replaceChildren(template.content);
  diagram.removeAttribute('aria-busy');
  block.mermaidDisplayMode = mode;
  block.mermaidRenderSource = mode === 'repaired'
    ? block.mermaidRepairSource || block.mermaidSource || ''
    : block.mermaidSource || '';
  block.dataset.mermaidState = mode === 'repaired' ? 'repaired' : 'rendered';
  updateMermaidVersionToggle(block, Boolean(block.mermaidRepairSource));
}

function showMermaidError(block, error, source = block?.mermaidSource || '', { repairAvailable = false } = {}) {
  const diagram = block.querySelector('.mermaid-diagram');
  if (!diagram) return;

  const message = document.createElement('p');
  message.className = 'mermaid-error-message';
  message.textContent = `${tr('Could not render this Mermaid diagram')}: ${mermaidErrorMessage(error)}`;

  const sourceElement = document.createElement('pre');
  sourceElement.className = 'mermaid-error-source';
  sourceElement.dataset.language = tr('Mermaid source');

  const code = document.createElement('code');
  code.className = 'language-mermaid';
  code.textContent = source;
  code.dataset.originalCode = source;

  sourceElement.appendChild(code);
  applyCodeBlockPresentation(sourceElement, block.mermaidCodePresentation);
  diagram.replaceChildren(message, sourceElement);
  diagram.removeAttribute('aria-busy');
  block.dataset.mermaidState = repairAvailable ? 'original-error' : 'error';
  block.mermaidDisplayMode = 'original';
  block.mermaidRenderSource = block.mermaidSource || '';
  updateMermaidVersionToggle(block, repairAvailable);
}

function copyTextFallback(text) {
  const previousFocus = document.activeElement;
  const selection = document.getSelection();
  const previousRanges = selection ? Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index).cloneRange()) : [];
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    if (!document.execCommand('copy')) throw new Error('Copy command rejected');
  } finally {
    textarea.remove();
    previousFocus?.focus?.({ preventScroll: true });
    if (selection && previousRanges.length) {
      selection.removeAllRanges();
      previousRanges.forEach(range => selection.addRange(range));
    }
  }
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Offline previews may deny the async API while still allowing a user-initiated copy command.
    }
  }
  copyTextFallback(text);
}

function showCopyButtonStatus(button, statusText) {
  window.clearTimeout(button.copyStatusTimer);
  button.textContent = statusText;
  button.copyStatusTimer = window.setTimeout(() => {
    button.textContent = button.dataset.defaultLabel || tr('Copy');
  }, 1400);
}


let renderQueue = Promise.resolve();
let renderSequence = 0;

class MermaidRenderer {
  constructor() { this.renderGeneration = ++renderSequence; this.mermaidSequence = 0; }
  async renderMermaidBlocks(blocks, generation) {
    if (generation !== this.renderGeneration) return;
    const mermaid = configureMermaid();
    if (!mermaid) {
      blocks.forEach((block) => {
        block.mermaidRepairSource = '';
        block.mermaidOriginalError = 'The bundled Mermaid renderer did not load.';
        showMermaidError(block, block.mermaidOriginalError);
      });
      return;
    }

    for (const block of blocks) {
      if (generation !== this.renderGeneration || !block.isConnected) return;
      const diagram = block.querySelector('.mermaid-diagram');
      if (!diagram) continue;

      // Respect an explicit Original selection across theme/high-contrast rerenders.
      if (block.mermaidRepairSource && block.mermaidDisplayMode === 'original') {
        showMermaidError(
          block,
          block.mermaidOriginalError || 'The original Mermaid source did not render.',
          block.mermaidSource || '',
          { repairAvailable: true },
        );
        continue;
      }

      // A previously proven repair can be rerendered directly for a theme change.
      if (block.mermaidRepairSource && block.mermaidDisplayMode === 'repaired') {
        const id = `threadshelf-mermaid-repaired-${generation}-${++this.mermaidSequence}`;
        try {
          const { svg } = await mermaid.render(id, block.mermaidRepairSource);
          if (generation !== this.renderGeneration || !block.isConnected) continue;
          showMermaidSvg(block, svg, 'repaired');
        } catch (error) {
          if (generation !== this.renderGeneration || !block.isConnected) continue;
          console.warn('Previously repaired Mermaid failed during rerender; showing original.', error);
          block.mermaidDisplayMode = 'original';
          showMermaidError(
            block,
            block.mermaidOriginalError || error,
            block.mermaidSource || '',
            { repairAvailable: true },
          );
        }
        continue;
      }

      const originalSource = block.mermaidSource || '';
      if (originalSource.length > 50000 || /%%\s*\{|^\s*---|@import|url\s*\(|<\s*(?:script|iframe|object|embed|img|image|foreignObject)\b/i.test(originalSource)) {
        showMermaidError(block, 'Archived configuration or external content is displayed as source.');
        continue;
      }
      const originalId = `threadshelf-mermaid-${generation}-${++this.mermaidSequence}`;
      try {
        const { svg } = await mermaid.render(originalId, originalSource);
        if (generation !== this.renderGeneration || !block.isConnected) continue;
        block.mermaidRepairSource = '';
        block.mermaidOriginalError = null;
        showMermaidSvg(block, svg, 'original');
        updateMermaidVersionToggle(block, false);
        continue;
      } catch (originalError) {
        if (generation !== this.renderGeneration || !block.isConnected) continue;
        block.mermaidOriginalError = originalError;

        const candidates = buildMermaidRepairCandidates(originalSource);
        let repaired = false;
        for (const candidate of candidates) {
          const repairId = `threadshelf-mermaid-auto-repair-${generation}-${++this.mermaidSequence}`;
          try {
            const { svg } = await mermaid.render(repairId, candidate);
            if (generation !== this.renderGeneration || !block.isConnected) return;
            block.mermaidRepairSource = candidate;
            block.mermaidDisplayMode = 'repaired';
            showMermaidSvg(block, svg, 'repaired');
            repaired = true;
            break;
          } catch (repairError) {
            console.debug('Mermaid repair candidate did not render.', repairError);
          }
        }

        if (!repaired) {
          console.warn('Mermaid rendering failed; no deterministic repair succeeded.', originalError);
          block.mermaidRepairSource = '';
          showMermaidError(block, originalError, originalSource, { repairAvailable: false });
        }
      }
    }
  }

  async toggleMermaidVersion(block) {
    if (!block?.mermaidRepairSource) return;

    if (block.mermaidDisplayMode === 'repaired') {
      block.mermaidDisplayMode = 'original';
      showMermaidError(
        block,
        block.mermaidOriginalError || 'The original Mermaid source did not render.',
        block.mermaidSource || '',
        { repairAvailable: true },
      );
      return;
    }

    const mermaid = configureMermaid();
    if (!mermaid) return;
    const diagram = block.querySelector('.mermaid-diagram');
    if (!diagram) return;

    diagram.setAttribute('aria-busy', 'true');
    const id = `threadshelf-mermaid-toggle-repair-${++this.mermaidSequence}`;
    try {
      const { svg } = await mermaid.render(id, block.mermaidRepairSource);
      if (!block.isConnected) return;
      block.mermaidDisplayMode = 'repaired';
      showMermaidSvg(block, svg, 'repaired');
    } catch (error) {
      if (!block.isConnected) return;
      console.warn('Stored Mermaid repair failed to rerender.', error);
      block.mermaidDisplayMode = 'original';
      showMermaidError(
        block,
        block.mermaidOriginalError || error,
        block.mermaidSource || '',
        { repairAvailable: true },
      );
    }
  }

}

let mathAssetsReady;
let mermaidAssetsReady;
function loadScript(name) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `/renderer/${name}`;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Bundled renderer asset could not load: ${name}`));
    document.head.append(script);
  });
}
function loadAssets({ math, mermaid }) {
  const required = [];
  if (math) {
    mathAssetsReady ??= (async () => {
      window.MathJax = {
        options: { enableMenu: false },
        startup: { typeset: false },
        svg: { fontCache: 'local' },
        // These packages are already bundled. Archived TeX cannot download
        // extensions or run HTML/link commands.
        tex: { packages: ['base', 'ams', 'newcommand', 'noundefined', 'configmacros'] },
      };
      await loadScript('mathjax-tex-svg.js');
      await window.MathJax?.startup?.promise;
    })().catch(error => { mathAssetsReady = undefined; throw error; });
    required.push(mathAssetsReady);
  }
  // The self-contained showcase embeds the bundled Mermaid runtime up front.
  if (mermaid && !(typeof window.mermaid?.render === 'function' && typeof window.mermaid?.initialize === 'function')) {
    mermaidAssetsReady ??= loadScript('mermaid.min.js').catch(error => { mermaidAssetsReady = undefined; throw error; });
    required.push(mermaidAssetsReady);
  }
  return Promise.all(required);
}

// The keyed thread may retain references that were never copied into a legacy turn.
// Build the message-ID index lazily and reuse only within this thread instance.
export function archiveContextFor(raw) {
  let resolver;
  const cache = new WeakMap();
  return turn => {
    if (!resolver) resolver = createRichContextResolver({raw});
    if (!cache.has(turn)) cache.set(turn, resolver(turn));
    return cache.get(turn);
  };
}

export function mountMarkdown(container, text, { metadata, raw, archiveContext, assets = [], unavailableAssets = false, imageMode = 'click', resolveImage, rich = true, collection, codeDownloads = true, codeWrap = false, codeLineNumbers = false } = {}) {
  let active = true;
  const mathIds = [];
  const plainMarkdown = value => {
    const math = protectMathInMarkdown(value);
    mathIds.push(...math.ids);
    return restoreMathPlaceholders(sanitizeRenderedHtml(marked.parse(math.content, { renderer: markedRenderer })), math.ids);
  };
  const direct = rich ? referencesFor({ metadata, raw, id: raw?.id, author: raw?.author }, { ai: text }) : {};
  const original = rich && raw && !metadata ? referencesFor(raw) : {};
  const context = { assets };
  // Keep each group bound to one message. Prefer exact archived identities;
  // normalized-only turns can still supply their own metadata and Pages.
  for (const family of ['references', 'pages', 'grokCards', 'products', 'imageGroups', 'sourceList']) {
    const archived = archiveContext?.[family];
    context[family] = archived && Object.keys(archived).length ? archived :
      direct[family] && Object.keys(direct[family]).length ? direct[family] : original[family];
  }
  try {
    if (rich) {
      const prepared = prepareRichMarkdown(text, { preserveRejected: true });
      container.innerHTML = prepared.literalOnly
        ? `<pre class="rich-original-source">${escapeHtml(text)}</pre>`
        : renderRichHtml(plainMarkdown(prepared.content), prepared.records, { renderMarkdown: plainMarkdown, t: tr, context });
    } else {
      container.innerHTML = plainMarkdown(text);
      // Preserve every equation delimiter verbatim, without loading MathJax or
      // retaining its pending records. Basic mode still renders normal Markdown.
      for (const source of container.querySelectorAll('[data-chatgpt-math-id]')) {
        source.classList.remove('chatgpt-math-placeholder');
        source.classList.add('chatgpt-math-source');
        source.removeAttribute('data-chatgpt-math-id');
      }
      discardMathRecords(mathIds);
      mathIds.length = 0;
    }
  } catch {
    discardMathRecords(mathIds);
    container.textContent = text;
  }
  // Rich query binding is restricted to unique, validated copies of archived
  // pixels. Explicit URL attachments continue to use the existing server proxy.
  const candidates = Array.isArray(assets) ? assets.slice(0, 256) : [];
  const dataAssets = candidates.filter(asset => typeof asset?.url === 'string' && /^data:/i.test(asset.url));
  const saved = normalizeSavedRasterAssets(dataAssets);
  const urls = candidates.filter(asset => typeof asset?.url === 'string' && !/^data:/i.test(asset.url) && safeImageUrl(asset.url));
  const available = [...saved.images, ...urls];
  const makeImage = asset => createImageSlot(document, {
    url: asset.url, label: asset.label || asset.source || tr('Saved attachment'),
  });
  for (const marker of container.querySelectorAll('.archived-image-source')) {
    const matches = available.filter(item => item.source === marker.dataset.imageSource);
    const hasExactSource = matches.length && matches.every(item => item.url === matches[0].url);
    const asset = hasExactSource ? matches[0] : undefined;
    marker.replaceWith(createImageSlot(document, { url: asset?.url || marker.dataset.imageUrl, label: marker.dataset.imageLabel || asset?.label }));
  }
  if (rich && assets.length <= 64) {
    // An external or unsupported candidate can make a saved query ambiguous,
    // even when exactly one local raster passed the image decoder.
    const bound = saved.images.map(image => {
      const query = image.query && !candidates.some(
        asset => asset?.query && ((asset.query === image.query) !== (asset.url === image.url)),
      ) ? image.query : undefined;
      const refs = image.refs?.filter(ref => !candidates.some(
        asset => asset && asset.url !== image.url && (asset.ref === ref || asset.ref_id === ref),
      ));
      return {...image, query, refs};
    });
    placeBoundRichImages(container, bound, makeImage);
  }
  if (rich) {
    appendSavedMessageReferences(container, context, asset => createImageSlot(container.ownerDocument, {
      url: asset.contentUrl || asset.thumbnailUrl,
      label: asset.title || tr('Saved image'),
    }), tr);
  }
  const referencedUrls = new Set([...container.querySelectorAll('[data-image-url]')].map(node => node.dataset.imageUrl));
  const attachments = document.createElement('div');
  attachments.className = 'archived-image-attachments';
  attachments.setAttribute('aria-label', tr('Saved image attachments'));
  for (const asset of available) {
    if (referencedUrls.has(asset.url)) continue;
    referencedUrls.add(asset.url);
    attachments.append(makeImage(asset));
  }
  if (saved.unavailable || unavailableAssets) {
    const missing = document.createElement('span');
    missing.textContent = tr('Image unavailable');
    attachments.append(missing);
  }
  if (attachments.childNodes.length) container.append(attachments);
  for (const table of container.querySelectorAll('table')) {
    if (table.closest('.rich-chart, .rich-table-scroll')) continue;
    const viewport = document.createElement('div');
    viewport.className = 'markdown-table-scroll'; viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region'); viewport.setAttribute('aria-label', tr('Scrollable table'));
    table.replaceWith(viewport); viewport.append(table);
  }
  const options = { rich, codeDownloads, codeWrap, codeLineNumbers };
  let codeIndex = 0;
  for (const pre of container.querySelectorAll('pre')) {
    if (pre.querySelector('code')) pre.dataset.codeIndex = String(++codeIndex);
  }
  const controller = new AbortController();
  const blocks = rich ? upgradeMermaidBlocks(container, options) : [];
  addCodeBlockControls(container, options, controller.signal);
  const renderer = new MermaidRenderer();
  const disposeWidgets = rich ? mountLocalWidgetInteractions(container, {
    renderMarkdown: plainMarkdown, t: tr, copyText: copyTextToClipboard, context,
  }) : () => {};
  const disposeCharts = rich ? mountChartInteractions(container) : () => {};
  const disposeImages = mountImages(container, { mode: imageMode, collection, resolveImage });
  const downloads = new Map();
  container.addEventListener('click', async event => {
    const button = event.target.closest?.('.code-action-button');
    if (!button || !container.contains(button)) return;
    event.preventDefault();
    const diagram = button.closest('.mermaid-block');
    if (button.hasAttribute('data-toggle-mermaid-version')) {
      renderQueue = renderQueue.catch(() => {}).then(() => active && renderer.toggleMermaidVersion(diagram));
      return;
    }
    if (button.hasAttribute('data-toggle-svg')) {
      toggleSvgPreview(button);
      return;
    }
    const code = button.closest('pre')?.querySelector('code');
    const source = diagram ? currentMermaidSource(diagram) : code?.dataset.originalCode ?? code?.textContent ?? '';
    if (button.hasAttribute('data-download-code')) {
      const block = diagram || button.closest('pre');
      const href = URL.createObjectURL(new window.Blob([source], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = href;
      link.download = codeDownloadFileName(block?.dataset.fenceLanguage, Number(block?.dataset.codeIndex) || 1);
      link.hidden = true;
      container.append(link);
      link.click();
      link.remove();
      downloads.set(href, window.setTimeout(() => {
        URL.revokeObjectURL(href);
        downloads.delete(href);
      }, 1000));
      return;
    }
    try { await copyTextToClipboard(source); if (active) showCopyButtonStatus(button, tr('Copied')); }
    catch { if (active) showCopyButtonStatus(button, tr('Copy failed')); }
  }, { signal: controller.signal });

  const renderAsync = (math = false) => {
    const generation = renderer.renderGeneration;
    renderQueue = renderQueue.catch(() => {}).then(async () => {
      if (!active || generation !== renderer.renderGeneration) return;
      try { await loadAssets({ math: math && mathIds.length > 0, mermaid: blocks.length > 0 }); } catch { /* Individual renderers preserve source on failure. */ }
      if (!active || generation !== renderer.renderGeneration) return;
      if (math) await renderMathPlaceholders(container);
      if (active) await renderer.renderMermaidBlocks(blocks, generation);
    });
  };
  if (mathIds.length || blocks.length) renderAsync(true);
  const themeObserver = new MutationObserver(() => {
    if (!blocks.length) return;
    renderer.renderGeneration = ++renderSequence;
    renderAsync();
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => {
    active = false; renderer.renderGeneration = -1;
    controller.abort(); themeObserver.disconnect(); disposeWidgets(); disposeCharts(); disposeImages();
    for (const [href, timer] of downloads) {
      window.clearTimeout(timer);
      URL.revokeObjectURL(href);
    }
    downloads.clear();
    discardMathRecords(mathIds);
    container.querySelectorAll('.code-copy-button').forEach(button => window.clearTimeout(button.copyStatusTimer));
  };
}

export function configureMarkdownImages(container, options = {}) {
  configureImages(container, options);
}
