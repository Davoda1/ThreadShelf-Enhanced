import {
  iconShapes, nativeRoutes, nativeAliases, lucideRoutes, vendorRoutes, vendorShortNames, lightRoutes,
} from './official-icon-data.js';

const SVG = 'http://www.w3.org/2000/svg';
const XLINK = 'http://www.w3.org/1999/xlink';
const brandOverrides = new Set(['apple', 'facebook', 'github', 'instagram', 'slack', 'youtube']);
const widgetAliases = {
  keys: 'api-keys', profile: 'avatar-profile', 'profile-card': 'builder-profile-card',
  write: 'writing', wreath: 'featured-wreath',
};

function unqualified(name) {
  if (brandOverrides.has(name)) return 'lucide:' + name;
  if (Object.hasOwn(nativeRoutes, name)) return name;
  if (Object.hasOwn(nativeAliases, name)) return nativeAliases[name];
  if (Object.hasOwn(vendorShortNames, name)) return vendorShortNames[name];
  if (Object.hasOwn(lucideRoutes, name)) return 'lucide:' + name;
  return null;
}

/** Recognize only the public routes in the saved export. Names never become URLs or markup. */
export function resolveOfficialIcon(name) {
  if (typeof name !== 'string' || !name || name.length > 128) return null;
  if (name.startsWith('vendor:')) return Object.hasOwn(vendorRoutes, name) ? name : null;
  if (name.startsWith('lucide:')) return Object.hasOwn(lucideRoutes, name.slice(7)) ? name : null;
  const direct = unqualified(name);
  if (direct || !/^[A-Z][A-Za-z0-9]*$/.test(name)) return direct;
  const normalized = name.replace(/([a-z\d])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .replace(/([A-Za-z])(\d)/g, '$1-$2').replace(/(\d)x-(\d)/gi, '$1x$2').toLowerCase();
  return unqualified(normalized);
}

let instanceId = 0;
let instanceNamespace;
function instancePrefix() {
  if (!instanceNamespace) {
    const bytes = new Uint32Array(2);
    globalThis.crypto.getRandomValues(bytes);
    instanceNamespace = 'ts-icon-' + bytes[0].toString(36) + '-' + bytes[1].toString(36);
  }
  return instanceNamespace + '-' + (++instanceId) + '-';
}

function drawElement(document, [tag, attrs, ...children], prefix) {
  const element = document.createElementNS(SVG, tag);
  for (const [key, raw] of Object.entries(attrs)) {
    const value = prefix && raw.includes('@@instance@@') ? raw.replaceAll('@@instance@@', prefix) : raw;
    if (key === 'xlink:href') element.setAttributeNS(XLINK, key, value);
    else element.setAttribute(key, value);
  }
  for (const child of children) {
    element.append(typeof child === 'string' ? document.createTextNode(child) : drawElement(document, child, prefix));
  }
  return element;
}

/** The exported widget has a short-alias layer above the namespace resolver. */
export function widgetIconName(name) {
  return Object.hasOwn(widgetAliases, name) ? widgetAliases[name] : name;
}

/** Build an instance of the resolved static geometry with its original paint. */
export function createOfficialIcon(document, name, weight, budget) {
  const route = resolveOfficialIcon(name);
  if (!route) return null;
  let index;
  if (route.startsWith('vendor:')) index = vendorRoutes[route];
  else if (route.startsWith('lucide:')) index = lucideRoutes[route.slice(7)];
  else if (weight === 'light' && Object.hasOwn(lightRoutes, route)) index = lightRoutes[route];
  else index = nativeRoutes[route];
  // The route still reserves its original name and precedence when public geometry is unavailable.
  if (index === -1) {
    const label = document.createElement('span');
    label.className = 'rich-icon-source-label';
    label.textContent = name;
    return label;
  }
  const [cost, hasIds, tree] = iconShapes[index];
  // Charge the complete geometry to the existing per-message rendering budget.
  if (budget && cost > budget.remaining) {
    const label = document.createElement('span');
    label.className = 'rich-icon-budget';
    label.textContent = name;
    return label;
  }
  if (budget) budget.remaining -= cost;
  const svg = drawElement(document, tree, hasIds ? instancePrefix() : '');
  svg.classList.add('rich-icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('data-icon-route', route);
  return svg;
}
