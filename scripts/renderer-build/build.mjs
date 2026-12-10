// Reproduce the offline Mermaid API and the original MathJax TeX-to-SVG distribution.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.dirname(fileURLToPath(import.meta.url));
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const yamlChunk = 'node_modules/mermaid/dist/chunks/mermaid.core/chunk-HPSUCWAI.mjs';
const yamlHash = 'e5f2effb362757cea7a79ff93a62dc84ba41ed953e342b58f5742c2058aa9d15';
assert.equal(
  digest(await readFile(path.join(root, yamlChunk))),
  yamlHash,
  'Reaudit the embedded YAML module',
);
const yamlSourceMap = JSON.parse(await readFile(path.join(root, yamlChunk + '.map'), 'utf8'));
assert.ok(
  yamlSourceMap.sources.length > 0 &&
    yamlSourceMap.sources.every((source) =>
      source.includes('/js-yaml@4.3.2/node_modules/js-yaml/'),
    ),
);

const result = await build({
  absWorkingDir: root,
  stdin: {
    contents: "import mermaid from 'mermaid'; globalThis.mermaid = mermaid;",
    resolveDir: root,
    sourcefile: 'entry.mjs',
  },
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome144',
  minify: true,
  keepNames: true,
  sourcemap: false,
  write: false,
  legalComments: 'eof',
  metafile: true,
  logLevel: 'silent',
  banner: {
    js: '/* ThreadShelf Enhanced offline diagrams. Mermaid 12.4.1, DOMPurify 3.5.1, KaTeX 0.19.1, js-yaml 4.3.2. See licenses/BUNDLED-ASSET-NOTICES.md. */',
  },
  plugins: [
    {
      name: 'replace-embedded-yaml',
      setup(builder) {
        builder.onLoad({ filter: /chunk-HPSUCWAI\.mjs$/ }, (args) => {
          assert.equal(args.path, path.join(root, yamlChunk));
          return {
            contents: "export { JSON_SCHEMA, load } from 'js-yaml';",
            resolveDir: root,
            loader: 'js',
          };
        });
      },
    },
  ],
});
assert.equal(result.outputFiles.length, 1);
const output = Object.values(result.metafile.outputs)[0];
assert.equal(output.imports.length, 0, 'Offline renderer cannot have external imports');
assert.ok(
  Object.keys(output.inputs).some(
    (key) => key.startsWith('node_modules/js-yaml/') && output.inputs[key].bytesInOutput > 0,
  ),
);

const packages = new Map();
const add = (name, version) => packages.set(name + '@' + version, { name, version });
const origins = new Set();
for (const [file, contribution] of Object.entries(output.inputs)) {
  if (!contribution.bytesInOutput || !file.startsWith('node_modules/')) continue;
  const parts = file.split('/'),
    i = parts.lastIndexOf('node_modules');
  origins.add(parts.slice(0, i + (parts[i + 1].startsWith('@') ? 3 : 2)).join('/'));
  // The published modules in both Mermaid packages contain prebundled code.
  // Read *only* the maps of the retained core chunks, excluding replaced YAML.
  if (
    file === yamlChunk ||
    !/^(?:node_modules\/mermaid|node_modules\/@mermaid-js\/parser)\/dist\/.*\.mjs$/.test(file)
  )
    continue;
  const map = JSON.parse(await readFile(path.join(root, file + '.map'), 'utf8'));
  for (const source of map.sources) {
    for (const match of source.matchAll(/\/node_modules\/\.pnpm\/([^/]+)\/node_modules\//g)) {
      const id = match[1].split('_')[0].replace('+', '/');
      const sep = id.lastIndexOf('@');
      assert.ok(
        sep > 0 && /^\d+\.\d+\.\d+(?:[-+].+)?$/.test(id.slice(sep + 1)),
        'Unknown mapped package ' + id,
      );
      add(id.slice(0, sep), id.slice(sep + 1));
    }
  }
}
for (const dir of origins) {
  const { name, version } = JSON.parse(
    await readFile(path.join(root, dir, 'package.json'), 'utf8'),
  );
  add(name, version);
}
// These upstream files are already bundled. Their exact upstream locks and source
// locations are indexed in NESTED-BUNDLE-PROVENANCE.md.
const nested = [
  [
    'node_modules/d3-array/dist/d3-array.mjs',
    'b219965735dbd3c8a63fdd32ad2823a8f34f421399568f1ff6ae8391ce28df41',
    [['internmap', '2.0.3']],
  ],
  [
    'node_modules/d3-delaunay/dist/d3-delaunay.mjs',
    '7d4797aba084b4e419e9505e6cafc4e9756a8ec41be3d5278b1b0dafc772ad88',
    [
      ['delaunator', '5.1.0'],
      ['robust-predicates', '3.0.3'],
    ],
  ],
  [
    'node_modules/cytoscape/dist/cytoscape.esm.mjs',
    '8ad98d4545811dc4f4ebe4cf79d35dc153cf49ac27a1cf99c01f89e47f5dc140',
    [
      ['heap', '0.2.7'],
      ['lodash', '4.18.1'],
      ['gl-matrix', '3.4.3'],
      ['@babel/helpers', '7.29.2'],
    ],
  ],
  [
    'node_modules/elkjs/lib/elk.bundled.js',
    'f17e0d78eb2b7262907c4503376399f75a4c6e78cfbc6ad677c94a3def5cd54c',
    [
      ['web-worker', '1.4.1'],
      ['@babel/helpers', '7.29.7'],
      ['browser-pack', '6.1.0'],
    ],
  ],
  [
    'node_modules/roughjs/bundled/rough.esm.js',
    'e921535f216ebc93d422489d614da955b5286812220b3149fc70978f4cb5bd45',
    [
      ['hachure-fill', '0.5.2'],
      ['path-data-parser', '0.1.0'],
      ['points-on-curve', '0.2.0'],
      ['points-on-path', '0.2.1'],
    ],
  ],
  [
    'node_modules/@upsetjs/venn.js/build/venn.esm.js',
    '47e73982c0cf8a4e692c57a06656fc928aeced63267d9a1e6f48122c4127da30',
    [['fmin', '0.0.4']],
  ],
];
for (const [file, hash, records] of nested) {
  assert.equal(digest(await readFile(path.join(root, file))), hash);
  assert.ok(output.inputs[file]?.bytesInOutput > 0);
  for (const [name, version] of records) add(name, version);
}
assert.ok(packages.has('js-yaml@4.3.2') && !packages.has('js-yaml@4.3.0'));
const inventory = [...packages.keys()].sort().map((key) => packages.get(key));
const target = path.join(root, 'output');
await mkdir(target, { recursive: true });
const mathjax = await readFile(path.join(root, 'node_modules/mathjax/es5/tex-svg.js'));
assert.equal(
  digest(mathjax),
  'd4295dc33744836935c1399feece5159577b34c5c8ffb9f1c6324cd82e03a882',
  'Reaudit the MathJax source and its nested dependencies',
);
await writeFile(path.join(target, 'mathjax-tex-svg.js'), mathjax);
await writeFile(path.join(target, 'mermaid.min.js'), result.outputFiles[0].contents);
await writeFile(path.join(target, 'metafile.json'), JSON.stringify(result.metafile, null, 2));
await writeFile(path.join(target, 'packages.json'), JSON.stringify(inventory, null, 2) + '\n');
console.log('Verified ' + inventory.length + ' diagram package versions.');
