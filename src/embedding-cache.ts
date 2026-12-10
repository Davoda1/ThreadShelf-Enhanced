import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, mkdtemp, rename, rm, stat } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

export const MODEL_REVISION = '2c4055b12046f11709e9df2c122e59ffbdc2f900';

// Immutable model inputs in the Xenova/paraphrase-multilingual-MiniLM-L12-v2 release.
export const MODEL_DIGESTS = {
  'config.json': '05b570bff786faa5c4604152aa16f19f77ed6dfc31e47dd0f3dd987078693ac7',
  'tokenizer_config.json': '3f5961b9ac86288cccdb97f32fb848d6187c78e1603958c53f3ea1f296b7d8a2',
  'tokenizer.json': 'b60b6b43406a48bf3638526314f3d232d97058bc93472ff2de930d43686fa441',
  'onnx/model_quantized.onnx': '66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc',
};

export async function seedPinnedModelCache(
  legacy: string,
  revision = MODEL_REVISION,
  digests: Readonly<Record<string, string>> = MODEL_DIGESTS,
) {
  const pinned = join(legacy, revision);
  try {
    await stat(pinned);
    return;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  // Existing versions kept verified model assets directly beneath the model id.
  // Leave them available for rollback and publish the verified copy as one directory.
  let temp: string | undefined;
  try {
    await stat(join(legacy, 'config.json'));
    temp = await mkdtemp(join(legacy, '.pinned-'));
    for (const [member, digest] of Object.entries(digests)) {
      const file = join(temp, member);
      await mkdir(dirname(file), { recursive: true });
      await copyFile(join(legacy, member), file);
      const hash = createHash('sha256');
      for await (const chunk of createReadStream(file)) hash.update(chunk);
      if (hash.digest('hex') !== digest) return;
    }
    try {
      await rename(temp, pinned);
      temp = undefined;
    } catch (error) {
      // Windows can return EPERM when another process wins the directory rename.
      // Retry a real lock failure unless the destination now exists.
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'EPERM' || !(await stat(pinned).catch(() => undefined))?.isDirectory())
        throw error;
    }
  } catch (error) {
    // An empty/partial old cache uses the normal revision-pinned download path.
    // Other starters may already have published the same directory.
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT' && code !== 'EEXIST' && code !== 'ENOTEMPTY') throw error;
  } finally {
    if (temp) await rm(temp, { recursive: true, force: true });
  }
}

export async function loadWithCacheRetry<T>(
  cache: string,
  load: () => Promise<T>,
  platform = process.platform,
  wait: (ms: number) => Promise<void> = delay,
): Promise<T> {
  const backoff = [500, 2000, 5000];
  for (let attempt = 0; ; attempt++) {
    try {
      return await load();
    } catch (error) {
      const fsError = error as NodeJS.ErrnoException;
      const member = fsError?.path ? relative(resolve(cache), resolve(fsError.path)) : undefined;
      if (
        platform !== 'win32' ||
        attempt === backoff.length ||
        !['EPERM', 'EBUSY', 'EACCES'].includes(fsError?.code ?? '') ||
        member === undefined ||
        isAbsolute(member) ||
        member === '..' ||
        member.startsWith('..' + sep)
      )
        throw error;
      await wait(backoff[attempt]!);
    }
  }
}
