// The archive can contain a provider export, an Enhanced thread envelope,
// or a single-conversation JSON file exported by Reader. Only unwrap those
// known paths; callers still resolve each turn by its saved node/message IDs.
const record = value => value !== null && typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const field = (value, key) => record(value) ? Object.getOwnPropertyDescriptor(value, key)?.value : undefined;

export function archivedMessageMapping(raw) {
  const direct = field(raw, 'mapping');
  if (record(direct)) return direct;

  const enhanced = field(field(field(raw, 'thread'), 'raw'), 'mapping');
  if (record(enhanced)) return enhanced;

  if (field(raw, 'provider') === 'openai' && ['local', 'server'].includes(field(raw, 'mode')) &&
      Array.isArray(field(raw, 'turns'))) {
    const reader = field(field(raw, 'raw'), 'mapping');
    if (record(reader)) return reader;
  }
  return undefined;
}
