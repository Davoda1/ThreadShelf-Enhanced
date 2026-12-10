import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { catalogueModule, localIconBuild } from '../client/local-icon-catalogue.mjs';
import { clientAssetPath } from '../src/paths.ts';

const sample = [
  '// Synthetic local data.',
  'export const iconShapes = [\n[8,false,["svg",{"viewBox":"0 0 8 8"}]],\n];',
  'export const nativeRoutes = {"sample":0};',
  'export const lucideRoutes = {};',
  'export const vendorRoutes = {};',
  'export const lightRoutes = {};',
  'export const nativeAliases = {};',
  'export const vendorShortNames = {};',
].join('\n');

test('local catalogue conversion accepts only the seven literal data declarations', () => {
  const serialized = catalogueModule(sample);
  assert.match(serialized, /export const nativeRoutes = \{"sample":0\};/);
  assert.match(serialized, /\[8,false,\["svg",\{"viewBox":"0 0 8 8"\}\]\]/);
  assert.equal(serialized.includes('Synthetic'), false);
  assert.throws(() => catalogueModule(sample.replace('8,false', '4 + 4,false')));
  assert.throws(() => catalogueModule(sample.replace('const nativeAliases', 'const different')));
  assert.throws(() => catalogueModule(sample + '\nexport const extras = {};'));
});

test('local build rejects missing, in-tree and unrecognized external inputs before building', async (t) => {
  const temp = await mkdtemp(join(tmpdir(), 'threadshelf-icon-input-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const root = join(temp, 'installation');
  await mkdir(root);
  const external = join(temp, 'catalogue.js'),
    internal = join(root, 'catalogue.js');
  await Promise.all([writeFile(external, sample), writeFile(internal, sample)]);
  assert.throws(() => localIconBuild(root, undefined, '1.0.0'), /absolute file path/);
  assert.throws(() => localIconBuild(root, 'relative.js', '1.0.0'), /absolute file path/);
  assert.throws(() => localIconBuild(root, internal, '1.0.0'), /readable external file/);
  assert.throws(
    () => localIconBuild(root, external, '1.0.0'),
    /Unsupported local icon catalogue SHA-256/,
  );
});

test('server uses only its fixed public or explicitly selected version-matched local client', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'threadshelf-icon-client-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const local = join(root, '.local', 'icon-client');
  const marker = join(local, '.threadshelf-local-client');
  assert.equal(clientAssetPath(root, false), join(root, 'public'));
  assert.throws(() => clientAssetPath(root, true), /Build the local icon client/);
  await mkdir(local, { recursive: true });
  await writeFile(join(root, 'package.json'), '{"version":"1.0.0"}');
  await writeFile(join(local, 'index.html'), '<title>Sample</title>');
  await writeFile(marker, '0.9.9');
  assert.throws(() => clientAssetPath(root, true), /Build the local icon client/);
  await writeFile(marker, '1.0.0');
  assert.equal(clientAssetPath(root, true), local);
  assert.equal(clientAssetPath(root, false), join(root, 'public'));
});
