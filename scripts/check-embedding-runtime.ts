// Exercise the same native embedding path used for ingestion and search.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { join } from 'node:path';
import { embed, embedOne } from '../src/embedding.js';
import { MODEL_DIGESTS, MODEL_REVISION } from '../src/embedding-cache.js';
import { dataPath } from '../src/paths.js';

const texts = [
  'Water the tomato plants regularly so that the vegetables can grow.',
  'Levure, beurre et farine sont les ingrédients de cette brioche.',
  'Im Bahnhof kauft man die Fahrkarte für die nächste Zugreise.',
];
const queries = [
  'Mikor kell öntözni a paradicsomot a kertben?',
  'Which ingredients are needed to bake the bread?',
  'Where can I buy a train ticket?',
];
const vectors = await embed([...texts, ...queries]);
assert.equal(vectors.length, texts.length + queries.length);
for (const vector of vectors) {
  assert.equal(vector.length, 384);
  assert.ok(vector.every(Number.isFinite));
  assert.ok(Math.abs(Math.hypot(...vector) - 1) < 0.0001);
}
for (const [index, query] of vectors.slice(texts.length).entries()) {
  const scores = vectors
    .slice(0, texts.length)
    .map((vector) => vector.reduce((sum, value, dim) => sum + value * query[dim]!, 0));
  assert.equal(scores.indexOf(Math.max(...scores)), index, 'Multilingual nearest passage changed.');
}
const prefix = 'garden '.repeat(540);
const first = await embedOne(prefix + 'railway');
const second = await embedOne(prefix + 'pastry');
assert.ok(
  first.every((v, i) => Math.abs(v - second[i]!) < 0.00001),
  'Long input changed past the token limit.',
);
const cache = process.env.THREADSHELF_MODEL_CACHE || dataPath('modelCache');
const model = join(cache, 'Xenova', 'paraphrase-multilingual-MiniLM-L12-v2', MODEL_REVISION);
for (const [name, expected] of Object.entries(MODEL_DIGESTS)) {
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(join(model, name))) digest.update(chunk);
  assert.equal(digest.digest('hex'), expected, 'Unexpected model bytes: ' + name);
}
console.log(
  'Verified pinned q8 model and tokenizer, normalized 384-dimensional embeddings, multilingual retrieval and long input.',
);
