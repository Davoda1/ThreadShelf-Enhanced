// Run with the portable Node executable before npm installs lifecycle scripts.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url));
const manifest = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));
const packages = ['onnxruntime-node', 'onnxruntime-common', 'onnxruntime-web'];
const stable = manifest.dependencies['onnxruntime-node'];
if (!/^\d+\.\d+\.\d+$/.test(stable) || !lock.packages) {
  throw new Error('Expected a stable, exactly pinned ONNX runtime and a complete npm lockfile.');
}
for (const name of packages) {
  const matches = Object.entries(lock.packages).filter(([path]) => path.endsWith('/' + name));
  if (
    manifest.dependencies[name] !== stable ||
    lock.packages[''].dependencies[name] !== stable ||
    !matches.length ||
    matches.some(
      ([, pkg]) =>
        pkg.version !== stable ||
        pkg.resolved !==
          'https://registry.npmjs.org/' + name + '/-/' + name + '-' + stable + '.tgz' ||
        !pkg.integrity?.startsWith('sha512-'),
    )
  ) {
    throw new Error('Inconsistent stable runtime in manifest or lockfile: ' + name);
  }
}
for (const [location, pkg] of Object.entries(lock.packages)) {
  for (const group of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    for (const [name, spec] of Object.entries(pkg[group] || {})) {
      if (
        (packages.includes(name) && spec !== stable) ||
        /^npm:(?:onnxruntime-(?:node|web|common)|@huggingface\/transformers)@/.test(spec)
      ) {
        throw new Error('Unverified runtime dependency at ' + location + ': ' + name);
      }
    }
  }
}
const archive = 'vendor/transformers/transformers-4.3.2-onnx-' + stable + '.tgz';
const expected = 'file:' + archive;
const transformers = Object.entries(lock.packages).filter(([path]) =>
  path.endsWith('/@huggingface/transformers'),
);
const digest = 'sha512-' + createHash('sha512').update(read(archive)).digest('base64');
if (
  manifest.dependencies['@huggingface/transformers'] !== expected ||
  lock.packages[''].dependencies['@huggingface/transformers'] !== expected ||
  transformers.length !== 1 ||
  transformers[0][1].resolved !== expected ||
  transformers[0][1].integrity !== digest
) {
  throw new Error(
    'Expected the verified external-runtime Transformers archive in the npm lockfile.',
  );
}
console.log('Verified stable ONNX ' + stable + ' and external-runtime Transformers archive.');
