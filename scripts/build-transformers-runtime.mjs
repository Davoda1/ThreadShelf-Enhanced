#!/usr/bin/env node
// Rebuild pristine Transformers.js sources with ONNX dependencies externalized.
// No upstream prebuilt bundle is reused or edited.
import { build, version as esbuildVersion } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { applyTransformersPrivacyPatch } from './transformers-privacy-patches.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const vendor = path.join(root, 'vendor/transformers');
const source = path.resolve(process.argv[3]);
const lock = JSON.parse(await fs.readFile(path.join(vendor, 'source-lock.json')));
if (esbuildVersion !== lock.esbuild)
  throw new Error(`Expected esbuild ${lock.esbuild}, got ${esbuildVersion}`);
for (const [relative, expected] of Object.entries(lock.sourceFiles)) {
  const actual = createHash('sha256')
    .update(await fs.readFile(path.join(source, relative)))
    .digest('hex');
  if (actual !== expected) throw new Error(`Upstream source changed: ${relative}`);
}
const output = path.resolve(process.argv[2] || path.join(vendor, 'generated'));
await fs.rm(output, { recursive: true, force: true });
await fs.mkdir(output, { recursive: true });

function omitModules(names) {
  return {
    name: 'platform-only-modules',
    setup(builder) {
      builder.onResolve({ filter: /.*/ }, (args) => {
        const name = args.path.replace(/^node:/, '');
        if (names.some((item) => name === item || name.startsWith(item + '/')))
          return { path: name, namespace: 'omitted-platform-module' };
      });
      builder.onLoad({ filter: /.*/, namespace: 'omitted-platform-module' }, (args) => ({
        contents:
          args.path === 'stream'
            ? 'export default {}; export const Readable = { fromWeb() {} };'
            : args.path === 'stream/promises'
              ? 'export default {}; export const pipeline = () => {};'
              : 'export default {};',
      }));
    },
  };
}
const builds = [
  { file: 'transformers.node.mjs', format: 'esm', platform: 'node', omit: ['onnxruntime-web'] },
  { file: 'transformers.node.cjs', format: 'cjs', platform: 'node', omit: ['onnxruntime-web'] },
  {
    file: 'transformers.web.js',
    format: 'esm',
    platform: 'browser',
    omit: ['./onnx-node.js', 'sharp', 'fs', 'path', 'url', 'stream'],
  },
];
const reports = [];
const privacyPatch = {
  name: 'threadshelf-model-download-privacy',
  setup(builder) {
    builder.onLoad({ filter: /[/\\]src[/\\]utils[/\\]hub\.js$/ }, async (args) => ({
      contents: applyTransformersPrivacyPatch(
        'src/utils/hub.js',
        await fs.readFile(args.path, 'utf8'),
      ),
      loader: 'js',
    }));
  },
};
for (const item of builds) {
  const result = await build({
    absWorkingDir: path.dirname(source),
    // Pin source transforms independently of any parent checkout configuration.
    tsconfigRaw: { compilerOptions: { strict: true, target: 'ES2022' } },
    entryPoints: ['source/src/transformers.js'],
    outfile: path.join(output, item.file),
    bundle: true,
    treeShaking: true,
    packages: 'external',
    format: item.format,
    platform: item.platform,
    target: item.platform === 'browser' ? 'chrome156' : 'node24',
    plugins: [privacyPatch, omitModules(item.omit)],
    metafile: true,
    sourcemap: false,
    minify: false,
    legalComments: 'inline',
    logLevel: 'warning',
    logOverride: { 'empty-import-meta': 'silent' },
  });
  const inputs = Object.keys(result.metafile.inputs);
  if (inputs.some((input) => /(?:node_modules|\.pnpm).*onnxruntime/.test(input)))
    throw new Error('ONNX code was unexpectedly embedded');
  const bytes = await fs.readFile(path.join(output, item.file));
  if (/1\.31\.0-dev|onnxruntime[^\n]{0,100}1\.30\.0/.test(bytes.toString()))
    throw new Error('Obsolete ONNX version in output');
  if (/transformers\.js\/\$\{version\}|is_ci\/\$\{IS_CI\}/.test(bytes.toString()))
    throw new Error('Reporting metadata survived the privacy patch');
  reports.push({
    file: item.file,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    onnxEmbedded: false,
    externalImports: Object.values(result.metafile.outputs)
      .flatMap((value) => value.imports)
      .filter((value) => value.external)
      .map((value) => value.path),
    upstreamSourceFiles: inputs.filter((input) => input.startsWith('source/src/')).length,
  });
}
await fs.writeFile(
  path.join(output, 'threadshelf-build.json'),
  JSON.stringify(
    {
      upstreamVersion: lock.upstreamVersion,
      localVersion: lock.localVersion,
      onnxRuntimeVersion: lock.onnxRuntimeVersion,
      esbuild: esbuildVersion,
      bundles: reports,
      privacyPatches: [
        'Remove Transformers version/CI User-Agent metadata from requested model downloads',
      ],
    },
    null,
    2,
  ) + '\n',
);
// The installed source entry receives the same patch as the compiled exports.
await fs.writeFile(
  path.join(output, 'privacy-hub.js'),
  applyTransformersPrivacyPatch(
    'src/utils/hub.js',
    await fs.readFile(path.join(source, 'src/utils/hub.js'), 'utf8'),
  ),
);
console.log(JSON.stringify({ output, bundles: reports }, null, 2));
