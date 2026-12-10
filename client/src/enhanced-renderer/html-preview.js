import { parsePreviewPage } from './html-preview-validation.js';
import { eventRegistrations, inlineActions, installPreviewControls } from './html-preview-actions.js';
import { tr } from './locale.js';

const html = 'http://www.w3.org/1999/xhtml';
const svg = 'http://www.w3.org/2000/svg';
const words = value => new Set(value.split(/\s+/));
const elements = words('html head body title style a abbr address article aside b bdi bdo blockquote br button caption cite code col colgroup data datalist dd del details dfn div dl dt em fieldset figcaption figure footer h1 h2 h3 h4 h5 h6 header hgroup hr i img input ins kbd label legend li main mark menu meter nav ol optgroup option output p picture pre progress q rp rt ruby s samp section select small span strong sub summary sup table tbody td textarea tfoot th thead time tr u ul var wbr');
const voidElements = words('br col hr img input wbr');
const svgElements = words('svg g defs symbol use path text tspan line rect circle ellipse polygon polyline image title desc linearGradient radialGradient stop clipPath mask pattern marker filter feGaussianBlur feOffset feBlend feColorMatrix feFlood feComposite feMerge feMergeNode');
const ignoreSubtree = words('base link iframe frame frameset object embed portal template noscript noembed noframes plaintext xmp meta audio video source track canvas math');
const globalAttrs = words('id class style title lang dir role hidden');
const htmlAttrs = words('alt width height open colspan rowspan scope headers span start reversed value checked selected disabled readonly multiple min max step rows cols maxlength size type placeholder for datetime label low high optimum list');
const svgAttrs = words('viewBox preserveAspectRatio x y x1 x2 y1 y2 cx cy r rx ry width height d fill fill-rule fill-opacity stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray opacity transform points text-anchor dominant-baseline font-size font-family font-weight dx dy offset stop-color stop-opacity gradientUnits gradientTransform spreadMethod clip-path clip-rule mask maskUnits marker-start marker-mid marker-end markerWidth markerHeight markerUnits refX refY orient patternUnits patternTransform filter filterUnits stdDeviation in in2 result mode values flood-color flood-opacity operator');
const inputTypes = words('button checkbox color date datetime-local email month number password radio range search tel text time url week');
const raster = /^data:image\/(?:png|jpeg|gif|webp|avif);base64,[A-Za-z0-9+/]+={0,2}$/i;
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function attributes(node, ns, state) {
  const output = [];
  let slot;
  for (const attr of node.attrs) {
    let { name, value } = attr;
    if (ns === html && ['onclick', 'oninput', 'onchange'].includes(name) && state.plans.length < 256) {
      const steps = inlineActions(value);
      if (steps) {
        if (slot === undefined) {
          slot = state.nextSlot++;
          output.push(' data-preview-slot="' + slot + '"');
        }
        state.plans.push({ event: name.slice(2), slot, steps });
      }
      continue;
    }
    if (attr.namespace && !(ns === svg && name === 'href' && attr.prefix === 'xlink')) continue;
    if (ns === html && node.tagName === 'img' && name === 'src') {
      if (!raster.test(value)) continue;
    } else if (ns === svg && name === 'href') {
      if (!(node.tagName === 'image' && raster.test(value)) &&
          !(node.tagName === 'use' && /^#[\w-]{1,128}$/.test(value))) continue;
    } else if (!globalAttrs.has(name) && !/^aria-[a-z-]+$/.test(name) &&
               !(ns === html ? htmlAttrs.has(name) : svgAttrs.has(name))) continue;
    if (ns === html && name === 'type' && node.tagName === 'input' && !inputTypes.has(value.toLowerCase())) value = 'text';
    if (name === 'style' && value.length > 32768) continue;
    output.push(' ' + name + '="' + escape(value) + '"');
  }
  return output.join('');
}

function project(node, state) {
  if (node.nodeName === '#text') return escape(node.value);
  const name = node.tagName;
  const ns = node.namespaceURI;
  if (!name || (ns !== html && ns !== svg)) return '';
  if (ns === html && name === 'script') {
    if (state.plans.length < 256 && !node.attrs.some(a => a.name === 'src' ||
        (a.name === 'type' && !['', 'text/javascript', 'application/javascript'].includes(a.value.trim().toLowerCase())))) {
      state.plans.push(...eventRegistrations(node.childNodes.map(child => child.value ?? '').join('')).slice(0, 256 - state.plans.length));
    }
    return '';
  }
  if (ns === html && ignoreSubtree.has(name) || ns === svg && !svgElements.has(name)) return '';
  if (ns === html && !elements.has(name)) return node.childNodes.map(child => project(child, state)).join('');
  const open = '<' + name + attributes(node, ns, state) + '>';
  if (ns === html && voidElements.has(name)) return open;
  // Raw-text element contents cannot introduce HTML syntax during serialization.
  const children = name === 'style' ? node.childNodes.map(child => (child.value || '').replace(/</g, '\\3c ')).join('') :
    node.childNodes.map(child => project(child, state)).join('');
  return open + children + '</' + name + '>';
}

const strings = {
  title: ['HTML preview', 'HTML-előnézet', 'HTML-Vorschau', 'Aperçu HTML', 'HTML プレビュー', 'Предпросмотр HTML'],
  description: ['Embedded layout and supported local controls. External resources and other scripts are disabled.',
    'Beágyazott elrendezés és támogatott helyi vezérlők. A külső erőforrások és más szkriptek le vannak tiltva.',
    'Eingebettetes Layout und unterstützte lokale Bedienelemente. Externe Ressourcen und sonstige Skripte sind deaktiviert.',
    'Mise en page intégrée et commandes locales prises en charge. Les ressources externes et les autres scripts sont désactivés.',
    '埋め込みレイアウトと対応するローカル操作を表示します。外部リソースとその他のスクリプトは無効です。',
    'Встроенная разметка и поддерживаемые локальные элементы управления. Внешние ресурсы и другие сценарии отключены.'],
};
function local(key, doc) {
  const locale = doc.documentElement.lang.split('-')[0];
  return strings[key][['en', 'hu', 'de', 'fr', 'ja', 'ru'].indexOf(locale)] || strings[key][0];
}

export function prepareHtmlPreview(source, language) {
  const tree = parsePreviewPage(source, language);
  if (!tree) return null;
  const state = { plans: [], nextSlot: 0 };
  const doc = tree.childNodes.find(node => node.tagName === 'html');
  const head = doc.childNodes.find(node => node.tagName === 'head');
  const body = doc.childNodes.find(node => node.tagName === 'body');
  return { html: attributes(doc, html, state), head: attributes(head, html, state),
    styles: head.childNodes.map(child => project(child, state)).join(''),
    body: attributes(body, html, state), markup: body.childNodes.map(child => project(child, state)).join(''), plans: state.plans };
}

export function previewDocument(page) {
  const nonce = Array.from(globalThis.crypto.getRandomValues(new Uint8Array(18)), n => n.toString(16).padStart(2, '0')).join('');
  const script = page.plans.length ? "'nonce-" + nonce + "'" : "'none'";
  const policy = "default-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-src 'none'; connect-src 'none'; worker-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src " + script;
  const rules = JSON.stringify(page.plans).replace(/</g, '\\u003c');
  const controls = page.plans.length ? '<script nonce="' + nonce + '">(' + installPreviewControls.toString() + ')(' + rules + ')</script>' : '';
  return '<!doctype html><html' + page.html + '><head' + page.head + '><meta http-equiv="Content-Security-Policy" content="' + escape(policy) + '"><meta name="referrer" content="no-referrer">' +
    page.styles + '</head><body' + page.body + '>' + page.markup + controls + '</body></html>';
}

export function addHtmlPreview(pre, code, controls, signal) {
  if (!pre.hasAttribute('data-fence-language')) return;
  const page = prepareHtmlPreview(code.dataset.originalCode ?? code.textContent ?? '', pre.dataset.fenceLanguage);
  if (!page) return;
  const doc = pre.ownerDocument;
  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.className = 'code-action-button code-html-toggle';
  toggle.dataset.toggleHtml = '1';
  toggle.setAttribute('aria-pressed', 'false');
  toggle.textContent = tr('Render');
  toggle.title = local('title', doc);
  const accessibleLabel = () => toggle.setAttribute('aria-label', toggle.textContent + ' · HTML');
  accessibleLabel();
  controls.append(toggle);
  let frame, note;
  function close() {
    frame?.remove();
    note?.remove();
    frame = note = null;
    code.hidden = false;
    toggle.textContent = tr('Render');
    toggle.setAttribute('aria-pressed', 'false');
    accessibleLabel();
    pre.classList.remove('has-open-html-preview');
  }
  toggle.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    if (frame) { close(); return; }
    frame = doc.createElement('iframe');
    frame.className = 'code-html-preview';
    frame.title = local('title', doc);
    frame.setAttribute('sandbox', page.plans.length ? 'allow-scripts' : '');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.srcdoc = previewDocument(page);
    note = doc.createElement('span');
    note.className = 'code-html-preview-note';
    note.textContent = local('description', doc);
    code.hidden = true;
    toggle.textContent = tr('Code');
    toggle.setAttribute('aria-pressed', 'true');
    accessibleLabel();
    pre.classList.add('has-open-html-preview');
    pre.append(frame, note);
  }, { signal });
  signal.addEventListener('abort', close, { once: true });
}
