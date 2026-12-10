import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it } from 'node:test';
import { loadWithCacheRetry, seedPinnedModelCache } from '../src/embedding-cache.ts';

it('seeds only complete, hash-matched legacy model inputs and preserves rollback files', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'threadshelf-revision-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const digest = (value) => createHash('sha256').update(value).digest('hex');
  const hashes = { 'config.json': digest('config'), 'onnx/weights': digest('weight') };
  const seed = () => seedPinnedModelCache(root, 'commit', hashes);
  await seed();
  await writeFile(join(root, 'config.json'), 'config');
  await seed();
  assert.deepEqual(await readdir(root), ['config.json']);
  await mkdir(join(root, 'onnx'));
  await writeFile(join(root, 'onnx/weights'), 'corrupt');
  await seed();
  assert.deepEqual((await readdir(root)).sort(), ['config.json', 'onnx']);
  await writeFile(join(root, 'onnx/weights'), 'weight');
  await Promise.all([seed(), seed()]);
  assert.equal(await readFile(join(root, 'commit/onnx/weights'), 'utf8'), 'weight');
  await writeFile(join(root, 'onnx/weights'), 'later legacy update');
  await seed();
  assert.equal(await readFile(join(root, 'commit/onnx/weights'), 'utf8'), 'weight');
  assert.equal(await readFile(join(root, 'onnx/weights'), 'utf8'), 'later legacy update');
});

it('bounds retries to Windows file-access errors inside the model cache', async () => {
  const root = join(tmpdir(), 'synthetic-cache');
  const error = (code, path) => Object.assign(new Error('synthetic file lock'), { code, path });
  const retry = error('EPERM', join(root, 'weights'));
  let delays = [];
  const wait = async (ms) => {
    delays.push(ms);
  };
  const load = async () => {
    if (!delays.length) throw retry;
    return 'loaded';
  };
  assert.equal(await loadWithCacheRetry(root, load, 'win32', wait), 'loaded');
  assert.deepEqual(delays, [500]);
  delays = [];
  await assert.rejects(
    loadWithCacheRetry(
      root,
      async () => {
        throw retry;
      },
      'win32',
      wait,
    ),
    retry,
  );
  assert.deepEqual(delays, [500, 2000, 5000]);
  for (const [platform, fault] of [
    ['linux', retry],
    ['win32', error('EPERM', root + '-other')],
    ['win32', error('EBADMSG', root)],
    ['win32', error('EACCES')],
  ]) {
    await assert.rejects(
      loadWithCacheRetry(
        root,
        async () => {
          throw fault;
        },
        platform,
        async () => {
          assert.fail('Unexpected retry');
        },
      ),
      fault,
    );
  }
});
