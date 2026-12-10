import { lstat } from 'node:fs/promises';
import { validateTurns } from '../validation.js';
import { importPaths } from './vendor/importers.mjs';

const FILE_BYTES = 2 * 1024 ** 2;
const REQUEST_BYTES = 8 * 1024 ** 2;
const providers = new Set([
  'openai',
  'anthropic',
  'google-ai-studio',
  'openrouter',
  'lm-studio',
  'grok',
  'venice',
  'gemini',
  'meta',
  'threadshelf',
  'converted',
]);

interface ParsedPreview {
  sourceFile: string;
  providers: string[];
  conversations: number;
  status: 'parsed' | 'partial' | 'invalid' | 'unsupported' | 'empty' | 'deferred';
}

let inProgress = false;

/** Optional folder-preview detail. The durable job always validates the actual snapshot. */
export async function previewExports(
  files: readonly string[],
  signal: AbortSignal,
): Promise<ParsedPreview[]> {
  // Avoid multiplying parse budgets across simultaneous folder previews.
  if (inProgress) return [];
  inProgress = true;
  try {
    const deadline = AbortSignal.timeout(3000);
    const bounded = AbortSignal.any([signal, deadline]);
    const summaries: ParsedPreview[] = [];
    let inputRemaining = REQUEST_BYTES;
    let expandedRemaining = REQUEST_BYTES;
    for (const sourceFile of files.slice(0, 12)) {
      signal.throwIfAborted();
      if (deadline.aborted) break;
      const summary: ParsedPreview = {
        sourceFile,
        providers: [],
        conversations: 0,
        status: 'deferred',
      };
      summaries.push(summary);
      try {
        const stat = await lstat(sourceFile);
        if (!stat.isFile() || stat.size > Math.min(FILE_BYTES, inputRemaining)) continue;
        inputRemaining -= stat.size;
        let deferred = false,
          invalid = false,
          unsupported = false;
        const seen = new Set<string>();
        for await (const item of importPaths([sourceFile], {
          signal: bounded,
          limits: {
            fileBytes: FILE_BYTES,
            htmlBytes: FILE_BYTES,
            zipBytes: FILE_BYTES,
            streamBytes: FILE_BYTES,
            directoryBytes: FILE_BYTES,
            expandedBytes: FILE_BYTES,
          },
          preview: {
            maxEntries: 1024,
            reserveExpanded: (bytes) => {
              if (bytes > Math.min(FILE_BYTES, expandedRemaining)) return false;
              expandedRemaining -= bytes;
              return true;
            },
          },
          onProgress: (event) => {
            if (event.phase === 'deferred') deferred = true;
          },
        })) {
          if ('error' in item) {
            if (item.kind === 'unsupported') unsupported = true;
            else invalid = true;
            continue;
          }
          if (summary.conversations === 500) {
            deferred = true;
            break;
          }
          validateTurns(item.turns);
          summary.conversations++;
          seen.add(providers.has(item.provider) ? item.provider : 'other');
        }
        summary.providers = [...seen].sort();
        if (deferred) summary.status = 'deferred';
        else if (summary.conversations) summary.status = invalid ? 'partial' : 'parsed';
        else summary.status = invalid ? 'invalid' : unsupported ? 'unsupported' : 'empty';
      } catch {
        signal.throwIfAborted();
        summary.status = deadline.aborted ? 'deferred' : 'invalid';
      }
    }
    return summaries;
  } finally {
    inProgress = false;
  }
}
