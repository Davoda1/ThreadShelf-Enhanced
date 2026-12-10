// Applied only after the complete pristine upstream source inventory is verified.
// Keep downloaded content and authentication intact; remove library/CI reporting.
export function applyTransformersPrivacyPatch(relative, source) {
  if (relative !== 'src/utils/hub.js') return source;
  const original =
    '        const IS_CI = !!process.env?.TESTING_REMOTELY;\n' +
    '        const version = env.version;\n' +
    "        headers.set('User-Agent', `transformers.js/${version}; is_ci/${IS_CI};`);";
  if (source.split(original).length !== 2)
    throw new Error('Unexpected Transformers request-header source; review the privacy patch');
  return source.replace(
    original,
    '        // ThreadShelf: model downloads do not report library version or CI state.',
  );
}
