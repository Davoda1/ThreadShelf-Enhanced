import { archivedMessageMapping } from './archived-message-mapping.js';

// Selected-branch view policy adapted from ThreadShelf Local Reader (MIT).
// Positions always refer to the original thread bytes supplied by the server.
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const thoughtsKeys = new Set(['content_type', 'source_analysis_msg_id', 'thoughts']);
const thoughtKeys = new Set(['chunks', 'content', 'finished', 'summary']);

// This classification uses original source only. Parsed JSON is discarded;
// source strings (including duplicate keys and large integers) are never replaced.
const aiRole = (role) => ['assistant', 'ai', 'thinking', 'reasoning', 'analysis'].includes(role);
function nonempty(value) {
  return (
    value !== undefined &&
    value !== null &&
    value !== '' &&
    (!Array.isArray(value) || value.length > 0)
  );
}
function hasOtherOutput(value) {
  if (!record(value)) return false;
  return [
    'attachments',
    'attachment',
    'images',
    'image',
    'audio',
    'video',
    'files',
    'assets',
    'tool_calls',
    'outputs',
  ].some((key) => nonempty(value[key]));
}
function sourceText(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value))
    return value.length === 1 && typeof value[0] === 'string' ? value[0] : null;
  if (!record(value) || hasOtherOutput(value)) return null;
  if (Array.isArray(value.parts)) {
    if (value.content_type && value.content_type !== 'text') return null;
    if (Object.keys(value).some((key) => !['parts', 'content_type'].includes(key))) return null;
    return sourceText(value.parts);
  }
  if (
    (value.type === 'text' || value.content_type === 'text') &&
    typeof value.text === 'string' &&
    Object.keys(value).every((key) => ['type', 'content_type', 'text'].includes(key))
  )
    return value.text;
  return null;
}
function validJsonObjectSource(source) {
  if (typeof source !== 'string' || source.length > 1024 * 1024) return false;
  const firstLine = source.match(/^[^\S\r\n]*\S[^\r\n]*/m)?.[0] || '';
  if (/^(?: {4}| {0,3}\t)/.test(firstLine)) return false;
  const text = source.trim();
  if (!(
    (text.startsWith('{') && text.endsWith('}')) ||
    (text.startsWith('[') && text.endsWith(']'))
  ))
    return false;
  try {
    const value = JSON.parse(text);
    return value !== null && typeof value === 'object';
  } catch {
    return false;
  }
}
function originalJsonOnly(entry, displayedContent) {
  if (
    !record(entry) ||
    entry.unavailableAssets ||
    hasOtherOutput(entry) ||
    hasOtherOutput(entry.metadata)
  )
    return false;
  const sourceRole =
    entry.raw?.message?.author?.role ??
    entry.raw?.author?.role ??
    entry.source_role ??
    entry.author?.role ??
    entry.role;
  if (sourceRole && !aiRole(sourceRole)) return false;
  if (
    ['user', 'thinking', 'ai'].filter((key) => entry[key] !== undefined && entry[key] !== null)
      .length > 1
  )
    return false;
  const raw = record(entry.raw?.message)
    ? entry.raw.message
    : record(entry.raw) && Object.hasOwn(entry.raw, 'content')
      ? entry.raw
      : entry;
  if (
    hasOtherOutput(raw) ||
    hasOtherOutput(raw.metadata) ||
    (Object.hasOwn(raw, 'parts') && Object.hasOwn(raw, 'content'))
  )
    return false;
  const content =
    raw === entry
      ? (entry.content ?? entry.parts ?? entry.ai ?? entry.thinking ?? displayedContent)
      : raw.content;
  const original = sourceText(content);
  if (original !== null) return validJsonObjectSource(original);
  // ChatGPT serializes a complete thoughts envelope as JSON. Only its known
  // data fields qualify; unknown structured output stays visible.
  if (
    record(content) &&
    content.content_type === 'thoughts' &&
    Array.isArray(content.thoughts) &&
    Object.keys(content).every((key) => thoughtsKeys.has(key)) &&
    content.thoughts.every(
      (item) =>
        record(item) &&
        Object.keys(item).every((key) => thoughtKeys.has(key)) &&
        (item.content == null || typeof item.content === 'string') &&
        (item.summary == null || typeof item.summary === 'string') &&
        (item.finished === undefined || typeof item.finished === 'boolean') &&
        (item.chunks === undefined ||
          (Array.isArray(item.chunks) && item.chunks.every((chunk) => typeof chunk === 'string'))),
    )
  ) {
    return validJsonObjectSource(displayedContent);
  }
  return false;
}
/** A tool/system turn neither counts as an answer nor breaks a response sequence. */
export function intermediateJsonTurnPositions(turns, enabled = false) {
  const hidden = new Set();
  if (!enabled) return hidden;
  let laterResponse = false;
  for (let index = turns.length - 1; index >= 0; index--) {
    const turn = turns[index];
    // Normalized turns are already in selected-branch order. System and tool
    // output may occupy an AI text field without constituting a later answer.
    if (turn.user !== undefined) {
      laterResponse = false;
      continue;
    }
    const sourceRole = turn.source_role ?? turn.raw?.author?.role ?? turn.raw?.role;
    if (sourceRole === 'tool' || sourceRole === 'system') continue;
    if (laterResponse && originalJsonOnly(turn, turn.ai ?? turn.thinking ?? '')) hidden.add(index);
    laterResponse = true;
  }
  return hidden;
}

// Display only the native reasoning that corresponds to this exact normalized
// turn. A JSON example in the assistant's ordinary text stays ordinary text.
export function createReasoningReader(raw) {
  const mapping = archivedMessageMapping(raw);
  const cache = new WeakMap();
  let byId;
  function original(turn) {
    if (!record(mapping) || typeof turn.source_message_id !== 'string' || !turn.source_message_id) return null;
    const id = turn.source_message_id;
    if (typeof turn.source_node_id === 'string') {
      const node = Object.hasOwn(mapping, turn.source_node_id) ? mapping[turn.source_node_id] : null;
      return node?.message?.id === id ? node.message : null;
    }
    if (!byId) {
      byId = new Map();
      const keys = Object.keys(mapping);
      if (keys.length <= 20000) for (const key of keys) {
        const message = mapping[key]?.message;
        if (typeof message?.id === 'string') byId.set(message.id, byId.has(message.id) ? null : message);
      }
    }
    return byId.get(id);
  }
  function displayFor(turn) {
    const text = turn.thinking ?? turn.ai;
    if (turn.user !== undefined || typeof text !== 'string' || text.length > 1024 * 1024) return null;
    const message = original(turn);
    const body = message?.content;
    if (message?.author?.role !== 'assistant' || !record(body)) return null;
    let display;
    if (body.content_type === 'reasoning_recap' && typeof body.content === 'string' &&
        Object.keys(body).every(key => key === 'content_type' || key === 'content')) {
      display = body.content;
    } else if (body.content_type === 'thoughts' && Array.isArray(body.thoughts) && body.thoughts.length <= 1024 &&
        Object.keys(body).every(key => thoughtsKeys.has(key)) &&
        (body.source_analysis_msg_id == null || typeof body.source_analysis_msg_id === 'string')) {
      const sections = [];
      let remaining = 1024 * 1024;
      for (const thought of body.thoughts) {
        if (!record(thought) || !Object.keys(thought).every(key => thoughtKeys.has(key)) ||
            (thought.content != null && typeof thought.content !== 'string') ||
            (thought.summary != null && typeof thought.summary !== 'string') ||
            (thought.finished != null && typeof thought.finished !== 'boolean')) return null;
        const chunks = thought.chunks ?? [];
        if (!Array.isArray(chunks) || chunks.length > 8192) return null;
        remaining -= (thought.content?.length ?? 0) + (thought.summary?.length ?? 0);
        for (const chunk of chunks) {
          if (typeof chunk !== 'string') return null;
          remaining -= chunk.length;
        }
        if (remaining < 0) return null;
        const joined = chunks.join('');
        if (thought.content && joined && joined !== thought.content) return null;
        const passage = thought.content || joined;
        if (passage.trim()) sections.push(passage);
      }
      display = sections.join('\n\n');
    }
    if (!display?.trim() || display.length > 1024 * 1024) return null;
    return text === display || text === JSON.stringify(body, null, 2) || text === JSON.stringify(body)
      ? display : null;
  }
  return turn => {
    if (!cache.has(turn)) cache.set(turn, displayFor(turn));
    return cache.get(turn);
  };
}
