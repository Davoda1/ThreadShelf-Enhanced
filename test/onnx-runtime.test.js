import { it } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

// ModelProto IR 9, opset 13: input FLOAT[2] -> Identity -> result FLOAT[2].
const modelHex =
  '08093a500a190a05696e7075741206726573756c7422084964656e7469747912086964656e746974795a130a05696e707574120a0a08080112040a02080262140a06726573756c74120a0a08080112040a0208024202100d';

for (const [name, backend] of [
  ['onnxruntime-node', 'cpu'],
  ['onnxruntime-web', 'wasm'],
]) {
  it(`runs a local graph with the installed ${backend} payload`, async () => {
    const { stdout } = await promisify(execFile)(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
      import * as ort from '${name}';
      ort.env.wasm.numThreads = 1;
      const model = Buffer.from('${modelHex}', 'hex');
      const session = await ort.InferenceSession.create(model, { executionProviders: ['${backend}'], intraOpNumThreads: 1 });
      try {
        const { result } = await session.run({ input: new ort.Tensor('float32', [5.5, -2.25], [2]) });
        console.log(JSON.stringify({version: ort.env.versions.${backend === 'wasm' ? 'web' : 'node'}, result: Array.from(result.data)}));
      } finally { await session.release(); }
    `,
      ],
      { timeout: 30000 },
    );
    assert.deepEqual(JSON.parse(stdout.trim()), { version: '1.31.1', result: [5.5, -2.25] });
  });
}
