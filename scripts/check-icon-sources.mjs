/** Compare the bundled icon geometry with two unpacked, hash-verified public packages. */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseFragment } from 'parse5';
import ts from 'typescript';
import {
  iconShapes,
  lightRoutes,
  lucideRoutes,
  nativeRoutes,
  vendorRoutes,
} from '../client/src/enhanced-renderer/official-icon-data.js';

const [lucide, sdk] = process.argv.slice(2);
if (!lucide || !sdk)
  throw new Error(
    'Provide the unpacked lucide-static and @openai/apps-sdk-ui package directories.',
  );
for (const [dir, name, version] of [
  [lucide, 'lucide-static', '0.456.0'],
  [sdk, '@openai/apps-sdk-ui', '0.2.2'],
]) {
  const pkg = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
  assert.equal(pkg.name, name);
  assert.equal(pkg.version, version);
}

// Compare every ordered child, path, paint and viewBox. Presentation size and class
// on the SVG root are supplied by Enhanced when the icon is mounted.
function canonical(shape, root = true) {
  if (!Array.isArray(shape)) return shape;
  const [tag, attributes, ...children] = shape;
  const attrs = Object.fromEntries(
    Object.entries(attributes)
      .filter(([name]) => !root || !['width', 'height', 'xmlns', 'class'].includes(name))
      .sort(([a], [b]) => a.localeCompare(b)),
  );
  return [tag, attrs, ...children.map((child) => canonical(child, false))];
}
const key = (shape) => JSON.stringify(canonical(shape));

function svgElement(node) {
  const attrs = Object.fromEntries(node.attrs.map((a) => [a.name, a.value]));
  return [node.tagName, attrs, ...node.childNodes.filter((child) => child.tagName).map(svgElement)];
}

const names = {
  fillRule: 'fill-rule',
  clipRule: 'clip-rule',
  fillOpacity: 'fill-opacity',
  strokeWidth: 'stroke-width',
  strokeLinecap: 'stroke-linecap',
  strokeLinejoin: 'stroke-linejoin',
  strokeOpacity: 'stroke-opacity',
  stopColor: 'stop-color',
  stopOpacity: 'stop-opacity',
  xlinkHref: 'href',
  clipPath: 'clip-path',
  maskType: 'mask-type',
  className: 'class',
  strokeDasharray: 'stroke-dasharray',
  strokeDashoffset: 'stroke-dashoffset',
};

// The published SDK contains static JSX-runtime calls. Read literal syntax without
// loading its React modules or executing the source being compared.
function sdkValue(expression) {
  if (ts.isParenthesizedExpression(expression)) return sdkValue(expression.expression);
  if (ts.isStringLiteral(expression) || ts.isNumericLiteral(expression)) return expression.text;
  assert.ok(
    ts.isCallExpression(expression) && ['_jsx', '_jsxs'].includes(expression.expression.text),
  );
  const [tag, object] = expression.arguments;
  assert.ok(ts.isStringLiteral(tag) && ts.isObjectLiteralExpression(object));
  const attributes = {};
  let children = [];
  for (const prop of object.properties) {
    if (ts.isSpreadAssignment(prop) && prop.expression.text === 'props') continue;
    assert.ok(ts.isPropertyAssignment(prop));
    const name = prop.name.text;
    const value = prop.initializer;
    if (name === 'children') {
      children = ts.isArrayLiteralExpression(value)
        ? value.elements.map(sdkValue)
        : [sdkValue(value)];
    } else {
      attributes[names[name] ?? name] = sdkValue(value);
    }
  }
  return [tag.text, attributes, ...children];
}

async function sourceKeys(directory, extension, parse) {
  const keys = new Set();
  for (const name of (await readdir(directory)).filter((n) => n.endsWith(extension))) {
    keys.add(key(parse(await readFile(join(directory, name), 'utf8'), name)));
  }
  return keys;
}
const lucideKeys = await sourceKeys(join(lucide, 'icons'), '.svg', (text) =>
  svgElement(parseFragment(text).childNodes.find((node) => node.tagName === 'svg')),
);
const sdkKeys = await sourceKeys(join(sdk, 'dist/es/components/Icon/svg'), '.js', (text, name) => {
  const module = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const statement = module.statements.find(ts.isVariableStatement);
  const component = statement?.declarationList.declarations[0].initializer;
  assert.ok(component && ts.isArrowFunction(component));
  return sdkValue(component.body);
});

const keys = iconShapes.map(([, , tree]) => key(tree));
const coverage = (routes, archive) =>
  Object.values(routes).filter((index) => archive.has(keys[index])).length;
const summary = {
  storedShapes: keys.length,
  publicMatches: keys.filter(k => sdkKeys.has(k) || lucideKeys.has(k)).length,
  lucideRoutes: coverage(lucideRoutes, lucideKeys),
  uniqueLucideRouteShapes: new Set(Object.values(lucideRoutes)).size,
  nativeRoutes: coverage(nativeRoutes, sdkKeys),
  sdkMatchedStoredShapes: keys.filter((k) => sdkKeys.has(k)).length,
  vendorRoutes: coverage(vendorRoutes, sdkKeys) + coverage(vendorRoutes, lucideKeys),
  lightRoutes: coverage(lightRoutes, sdkKeys) + coverage(lightRoutes, lucideKeys),
};
assert.deepEqual(summary, {
  storedShapes: 2280,
  publicMatches: 2280,
  lucideRoutes: 1737,
  uniqueLucideRouteShapes: 1535,
  nativeRoutes: 743,
  sdkMatchedStoredShapes: 745,
  vendorRoutes: 0,
  lightRoutes: 0,
});
console.log(JSON.stringify(summary, null, 2));
