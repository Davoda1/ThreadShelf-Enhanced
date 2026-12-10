# Changelog

## ThreadShelf Enhanced 1.5.0 — 2026-12-10

- The conversation reader supports responsive columns, rich tables, 2,280 source-verified icon shapes, typed charts and local display controls. Expand long messages and resize the reader while retaining access to the full message, its original Unicode text and code. Icon names with no bundled artwork remain readable. An optional offline extractor reads the supported standalone export viewer. A separate local-client build uses the resulting catalogue, or a recognized existing file, to render all 2,457 shapes. The public source archives retain the verified default set. [Local build instructions](https://github.com/Davoda1/ThreadShelf-Enhanced/blob/v1.5.0/docs/CONVERSATION-DISPLAY.md#optional-complete-icon-catalogue).
- Archived product and image cards use resources from the same message and preserve card order and carousel placement. Failed images retain a readable fallback and retry control. Existing image-loading preferences and public-address restrictions continue to apply.
- Preview supported HTML and SVG locally, inspect the original markup and copy or download source. Intermediate chart or layout JSON can be hidden from the display while remaining available in original messages and exports.
- Bounded first-open rendering tolerates scheduling pauses while retaining its size and complexity limits. Unsupported layouts and code fences remain accessible as source.
- Official ChatGPT ZIP imports prefer a supported JSON representation over the matching HTML export. HTML-only exports remain supported. Import previews summarize supported content within a fixed inspection budget. Google AI Studio imports can associate a saved raster companion with its matching Drive ID.
- The embedding runtime uses Transformers.js 4.3.2 with external, stable ONNX Runtime 1.31.1 for Node, Web and Common. Model loading uses a pinned revision of multilingual MiniLM and bounded retries for transient Windows cache contention. Follow the migration guide when upgrading an existing index.
- Keep model catalogue controls reachable while a download notification is visible. The model picker wraps its toolbar to keep translated search text readable in narrow windows.
- Portable setup uses Node 26.15.0 LTS and npm 12.2.3. Dependency and renderer checks cover locked packages, shipped bundles and their provenance. The source distribution retains the launcher, migration and manual-import tools.

## ThreadShelf Enhanced 1.4.2 — 2026-11-10

- Expand bounded Grok rendering for saved card families and their observed
  transports, with explicit same-message card-ID binding, safe saved links,
  controlled image loading and passive presentations for archived actions.
  Missing or conflicting references never become guessed URLs.
- Support literal Chart.js chart and task fences while preserving ordinary code,
  escaped syntax and math. Unsupported chart semantics remain saved data.
- Expand ChatGPT native citation metadata, navigation lists and file-citation
  chips. Keep exact reference IDs and line ranges, preserve source for unknown
  widgets and add supported area and doughnut chart presentations.
- Render VeniceAI `^number^` citation markers as theme-aware soft-square labels
  in basic and rich mode. Preserve escaped markers, code and math; a citation
  number without a saved source remains an inert label.
- Expand inert HTML formatting and allowlisted text CSS in user and response
  bubbles. Reject active elements, unsupported attributes, event handlers,
  application classes, CSS resource URLs and arbitrary layout styles.
- Add provider, literal-source, hostile-input and production-browser regression
  coverage. Preserve original messages for storage, search, speech, whole-message
  copying and conversation exports.

Existing archives, vectors, identities, Reader APIs, installation and migration
behavior remain compatible. No reimport or re-embedding is required. See
[provider rendering](docs/RENDERING-1.4.2.md) and
[safe HTML formatting](docs/SAFE-HTML-RENDERING.md).

## ThreadShelf Enhanced 1.4.1 — 2026-11-05

- Add browser-persisted **Conversation display** settings for JSON response
  visibility, JSON code formatting, code downloads, wrapping and line numbers.
  The new explanations use recessed panels in both themes.
- Keep JSON handling conservative: **Hide empty** hides only recognized empty
  export metadata; meaningful values, unknown structures, malformed JSON and
  duplicate keys remain visible. Formatting preserves large numeric tokens and
  duplicate keys. Stored messages, search, speech, copying and exports retain
  their original content.
- Add source-preserving code downloads with extensions for every registered
  language and alias. Keep Copy at the far right and Download immediately left;
  line numbers remain a display aid and never enter copied or downloaded text.
- Add validated standalone SVG **Render/Code** previews for eligible untagged,
  SVG and XML code blocks, including supported Base64 SVG. Preview uses an inert
  image and leaves the original code intact.
- Place **Local voices** exclusively under **Providers & voices**, retaining
  provider drafts, download reviews and active installation progress across tabs.
- Improve the **Target collection** selector and reject stale destinations and
  import previews after collections change. Retain Chunks folder naming and
  existing initial-selection and clear-first behavior.

Existing archives, vectors, identities, Reader APIs, dependencies, installation
and migration behavior remain compatible. No reimport or re-embedding is required.
See [conversation display](docs/CONVERSATION-DISPLAY.md) and
[import jobs](docs/IMPORT-JOBS.md).

## ThreadShelf Enhanced 1.4.0 — 2026-11-02

- Add independent hybrid lexical/semantic search, complete candidate filtering and
  a rebuildable local lexical cache without changing the Reader pagination API.
- Add bounded archive tools, live Markdown vaults with revision/history safeguards,
  scoped writes and explicit browser approval for chat-driven note changes.
- Add Strata and configurable OpenAI-compatible providers, opt-in API vision and
  streaming controls; private chats, drafts and recovery remain in memory.
- Add optional server text-to-speech with reviewed Pocket/Kokoro installation,
  streaming and buffered playback, selected API providers, encrypted saved keys,
  pinned recordings and cache preferences. Missing CPU voices cannot be tested.
- Add independent `ALLOW_LAN_AI` and `ALLOW_LAN_TTS` environment flags, off by
  default, with unchanged host/origin checks and separate model-API key policy.
- Refresh settings into AI Models, Server and Text-to-Speech tabs; improve
  localized controls, speaker icons, search-row sizing and stable playback layout.
- Add `scripts/migrate-installation.mjs` with required explicit paths, verified
  copying, rollback on failure and a read-only old-directory dependency audit.
  The audit resolves Windows short names and directory aliases even when a
  configured cache, model or vault folder has not been created yet.
- Update local setup to Node 26.13.0 LTS and npm 12.2.1; apply dependency fixes,
  bounded provider transport and exact browser-origin validation.
- Refresh README screenshots using isolated, synthetic demonstration content.

Existing public launchers, importer, Linux/Windows release gates and the single
checksum manifest are retained. Upgrade all writers together and keep the complete
stopped backup until archive, media, model, note and speech checks pass.

## ThreadShelf Enhanced 1.3.0 — 2026-10-26

### Imports and storage

- Stream supported exports into bounded disk staging instead of retaining a whole folder or constructing a single collection-sized fingerprint string.
- Publish matching archive and search-index generations atomically. Keep the previous collection readable while a replacement is prepared; preserve it on recognized corruption, cancellation or failed preparation.
- Reuse embeddings only when content and the loaded model/runtime identity match. Preserve conversation identities, original raw content and local continuations.
- Skip unrelated, unsupported and empty auxiliary files with diagnostics. Include supported image companions in browser folder uploads.
- Persist accepted import jobs, progress, cancellation, retry and checked input snapshots. Browser disconnection after acceptance no longer cancels processing.
- Fix import checkpoint flushing on Windows by writing and syncing through the same writable file handle before publication.
- Allow individual or collection/all finished-job history removal, including completed, failed and cancelled records, while protecting queued, running, paused and interrupted jobs. Removal leaves imported conversations and published source files intact.
- Record successful completion at 100% and display older completed jobs at 100% even when their last progress event stopped below completion.
- Add a **Manage uploads** dialog on Add data with per-collection file paths, sizes, selected-file deletion and collection-wide cleanup. Protect imports that still need those files; retain indexed conversations while making the possible loss of original media and source fallbacks explicit.
- Coordinate web, CLI, watcher and recovery indexing; reject a second HTTP server on the same store. Collection deletion cancels queued jobs and blocks active import conflicts.
- Monitor heap, resident/native memory and effective host/container headroom, with bounded batches and controlled pressure handling.
- Update the public manual importer to a 4 GiB default old-space ceiling and bounded startup-headroom checks, retaining its existing flags and interactive workflow.

### Reading and settings

- Add independent animated rich-rendering switches for user prompts, thinking and responses. Off retains basic Markdown; visibility controls remain separate.
- Add Hungarian, German, Japanese, French and Russian interface languages alongside default English.
- Defer expensive formatting while preserving reading position, source copy/export and narrow-window layouts.
- Load images inline on click or automatically, with compact and wide placeholders for unavailable, pending and failed images.
- Add an optional server-only image cache, separated by collection with size limits, usage statistics and independent clearing. Validate public image destinations, redirects and returned image bytes.

### Upgrade and compatibility

Existing HTTP/MCP contracts, role and identity keys, the embedding model and vector dimensions are retained. The internal archive/index publication layout changes. Stop and upgrade every process sharing a writable store, keep a complete stopped backup and do not open a 1.3.0-written store with an older server. Previous releases remain unchanged.

See [background jobs and recovery](docs/IMPORT-JOBS.md), [compatibility](docs/ENHANCED_COMPATIBILITY.md) and [validation](docs/ENHANCED_VALIDATION.md).

## ThreadShelf Enhanced 1.2.0 — 2026-10-22

Correctness release addressing the three independently reproduced storage and
path-handling defects. Previous version tags, commits and release assets remain
unchanged.

### Fixed

- Serialize complete conversation mutations across server, MCP and CLI processes
  sharing a local store. Operating-system locks are released when a process exits;
  failed, cancelled or timed-out acquisition never proceeds without a lock.
- Protect legacy chat normalization and migration against concurrent appends,
  including rechecking an existing primary conversation before migration.
- Serialize collection-registry read-modify-write operations within and between
  processes, then publish synced JSON through an atomic rename. Preserve corrupt
  or unreadable registries and report the failure instead of replacing them with
  an apparently empty registry. Retry transient Windows replacement failures for
  up to five seconds without deleting the previous registry.
- Resolve the uploads directory consistently for ingestion and collection
  deletion, including custom data directories, explicit overrides and launches
  from an unrelated working directory.
- Propagate collection database deletion failures before uploaded originals are
  removed; a genuinely absent empty collection remains deletable.

### Validation and compatibility

Add deterministic multiprocess, process-termination, registry-publication,
custom-path and legacy-chat regression tests. Existing LanceDB tables, collection
JSON, API contracts, conversation identities and embedding vectors retain their
formats. No reimport or index rebuild is required. All concurrent writers must
be upgraded together; older processes do not participate in the new locks.

See [validation](docs/ENHANCED_VALIDATION.md) and the
[compatibility contract](docs/ENHANCED_COMPATIBILITY.md) for tested scope.

## ThreadShelf Enhanced 1.1.0 — 2026-10-21

Security maintenance release. The original Enhanced 1.0.0 tag and release assets
are preserved; 1.1.0 uses its own version tag and source archives.

### Fixed

- Update affected upload, HTTP parsing, serialization, image-processing, archive
  and development-tool dependencies inherited from upstream v1.3.0.
- Remove the vulnerable legacy logging dependency chain from the ONNX installer
  while preserving the native inference runtime and embedding model.
- Review and update affected components embedded in the offline rendering
  libraries, including nested dependencies not covered by the application lockfile.

### Added

- A required dependency-security gate for the application and renderer-build
  lockfiles and bundled renderer inventory, including asset-integrity checks. Unavailable or invalid
  advisory data fails the check rather than producing a clean result.
- Scheduled dependency auditing within the existing CI workflow, retaining the
  existing Dependabot maintenance configuration and release permissions.
- Focused upload lifecycle and dependency compatibility regressions alongside
  the existing Linux/Windows, browser, API, import and packaging checks.

### Compatibility

The server API, source identities, database format, embedding model and Local
Suite compatibility contract remain unchanged. No archive reimport is required
for this dependency update. Original licenses and copyright notices are retained;
changed browser bundles include updated dependency provenance and notices.

See [validation](docs/ENHANCED_VALIDATION.md) for the release gate and its status.
The known import limitations documented for 1.0.0 still apply.

## ThreadShelf Enhanced 1.0.0

Initial source release of the Enhanced fork, based on ThreadShelf v1.3.0
(commit `3430dd04f50218fdea916b104709d24a651017fc`).

### Added

- Rich conversation rendering adapted from ThreadShelf Local Reader, including
  math, diagrams, citations, code controls and safe source fallbacks.
- Expanded native and converted JSON/HTML/ZIP import support, with conversation
  raw data, message metadata and exact unsafe integer identifiers preserved.
- Checked local image resolution and explicit remote image loading.
- Integrated Reader pagination and released Local Suite HTTP adapter fixtures.
- Project-local setup for Node 24.22.1 LTS and npm 12.2.1 on Linux and Windows.
- A general Linux launcher for the compiled server, runtime checks and folder
  indexing, with configurable installation location and controlled Ctrl+C shutdown
  that permits subsequent shell commands.
- Granular Linux/Windows CI, bounded test-server cleanup and failure diagnostics,
  and cross-platform source archive exclusion and reproducibility regressions.

### Changed

- Bounded viewport layouts, scrollable navigation and responsive dialogs keep
  controls reachable in short and narrow windows.
- The sidebar logo matches the favicon.
- Releases use source ZIP and TAR.GZ archives; the npm package is private.
- Default host configuration is loopback-only. Source archives exclude user data,
  local configuration, credentials and generated runtime files.

### Compatibility and known limitations

Legacy API routes, stored identity keys, path/environment names and MIT licensing
are retained. See the [compatibility contract](docs/ENHANCED_COMPATIBILITY.md) and
[validation record](docs/ENHANCED_VALIDATION.md) for scope and release-gate status.

A ZIP containing both `conversations.json` and `chat.html` can import duplicate
conversations. Browser folder uploads omit image companions; use a server-local
folder or a ZIP with one conversation JSON representation and its images.
Encrypted Venice backups and JSONL inputs are unsupported.

---

## Upstream ThreadShelf history

The entries below are retained from upstream ThreadShelf. Their version numbers
and npm publication notes describe upstream releases, not Enhanced releases.

## 1.3.0 — 2026-10-02

### Added

- **Local model API**: the GGUF models ThreadShelf manages
  are now served over the OpenAI- and Anthropic-compatible HTTP API that LM
  Studio and Ollama use, at `http://localhost:3000/v1`. It covers
  `GET /v1/models`, `POST /v1/chat/completions`, `/v1/completions`,
  `/v1/responses`, `/v1/messages` and `/v1/messages/count_tokens`, all with
  streaming. The requested model loads on demand. Requests are relayed
  unchanged to the managed `llama-server`, so tools, sampling parameters and
  structured output behave as llama.cpp implements them. Errors come back in
  each SDK's own format. The API accepts requests only from this machine, and
  API calls are never archived. Settings shows the base URL, model ids and
  copyable examples. See [docs/LOCAL_API.md](docs/LOCAL_API.md).
- **Local model API access settings.** The defaults match LM Studio and Ollama
  (on, this computer only, no key). Optional: an API key, required as
  `Authorization: Bearer` or `x-api-key` once set (also `THREADSHELF_API_KEY`);
  **Serve on the local network**, a separate port (3001 by default) that serves
  only `/v1` to other devices, with Host/Origin checks when no key is set; and
  an off switch.
- **Model memory controls.** `POST /v1/models/unload` frees the loaded model,
  `GET /v1/models` reports which model is `loaded`, and **Unload model from
  memory** (`LLAMA_CPP_IDLE_UNLOAD_MINUTES`) unloads an unused model after an
  idle time, like Ollama's `keep_alive`. The default stays "never".
- **In-app guide** for the local model API: what is on right now, step-by-step
  setup for Claude Code, Codex CLI and DeepSeek Harness, and a plain-language
  explanation of every generation setting.
- **[docs/PERFORMANCE.md](docs/PERFORMANCE.md)**: measured speeds on an
  RTX 3090 Ti (short and long context, Q8 vs Q4 KV cache, DFlash drafting),
  recommended settings, and how to benchmark your own machine.

### Changed

- **Conversation generation is no longer marked Experimental Beta.** The
  labels, the chat's "alpha" note and the `experimentalAlpha` config field are
  gone; `docs/GENERATION_BETA.md` is now
  [docs/GENERATION.md](docs/GENERATION.md). Context sizes above 64K are no
  longer called experimental: the note now states the real cost (slower
  generation as the context fills, more VRAM).

### Fixed

- Switching models now waits for a `llama-server` that had to be force-killed
  to exit before the next model starts, so its VRAM is free first.
- `ingest --watch` on a missing folder now exits with an error on Node 24,
  where recursive `fs.watch` no longer throws for it. This failed the 1.2.3
  publish run, so 1.2.3 never reached npm.
- API/MCP end-to-end tests now isolate the model download directory
  (`THREADSHELF_MODELS_PATH`), so models a developer has downloaded no longer
  leak into test servers.

## 1.2.3 — 2026-09-20

### Fixed

- Stop `test/packaging.test.js` asserting that `dist/` is built. `npm test`
  runs before `build:client` in `npm run check`, and a fresh clone has no
  `dist/` at all, so the check failed on CI and on any machine that had not
  already built. The emitted-file assertions moved into the suite that skips
  when `dist/` is absent, and the `process.cwd()` guard is now scoped by
  extension per tree (`.ts` under `src/` and `mcp/`, `.js` under `bin/`) so
  stale build output cannot fail it.

The published package is unchanged from 1.2.2: both fixes are to test files,
which the `files` allow-list does not ship.

## 1.2.2 — 2026-09-20

### Packaging review follow-ups

- Resolve the package root by looking for the manifest rather than for a
  directory named `dist`, so a repository cloned into a directory called `dist`
  no longer anchors every path one level too high. `dist/` must stay free of a
  stray `package.json` for this, which `test/packaging.test.js` now asserts.
- Detect a checkout by the presence of `src/` rather than of `src/server.ts`,
  so renaming or splitting an entry point cannot silently move a developer's
  archive out of the repository.
- Add `npx threadshelf mcp` next to the existing `threadshelf-mcp` executable.
  It starts the server explicitly instead of relying on the MCP module's own
  entry-point detection, which compares URLs in a way that is fragile on
  Windows.
- Widen the `process.cwd()` guard in `test/packaging.test.js` to cover `bin/`
  (the npx entry point) and `src/paths.ts`. It previously scanned only `.ts`
  files and exempted `paths.ts` outright, so it would have passed while the two
  files most able to break every path did the wrong thing.
- Exercise the compiled `dist/src/paths.js` from `npm test`, and the `mcp`
  subcommand from `npm run pack:verify`. Both were previously covered only by
  the five-minute packaging run, or not at all.

## 1.2.1 — 2026-09-20

### Install with `npx threadshelf`

- Publish ThreadShelf to npm as the unscoped `threadshelf` package, with the
  prebuilt web UI included. `npx threadshelf` downloads, starts and serves on
  <http://localhost:3000> with no clone and no build step.
- Add the `threadshelf` and `threadshelf-mcp` executables. Both are plain
  JavaScript and run the compiled server in `dist/`, so the published package
  needs neither `tsx` nor `typescript` at runtime.
- Compile the server and MCP server to distributable JavaScript
  (`tsconfig.build.json`), wired into `prepack` so a published tarball can never
  contain a stale build. `files` is an allow-list: no sources, tests, docs
  screenshots, `.env` or user data are published.
- Separate application files from persistent data. Package assets now resolve
  against the installed module instead of `process.cwd()`, which was wrong for
  any `npx` run, and persistent data moves out of the disposable install
  directory into a per-user location: `%LOCALAPPDATA%\ThreadShelf` on Windows,
  `~/.threadshelf` on macOS and Linux. Clearing the npm cache or upgrading no
  longer risks the archive.
- Cache the downloaded embedding model with the user's data rather than inside
  `node_modules`, so an `npx` upgrade does not re-download it.
- Add `THREADSHELF_DATA_DIR` / `--data-dir` to relocate everything, and
  `--where` to print the resolved package and data directories. The existing
  narrower overrides (`LANCEDB_PATH`, `UPLOADS_DIR`, `COLLECTIONS_PATH`,
  `MASTER_PROMPTS_PATH`, …) continue to take precedence.
- A repository checkout keeps the previous repo-local layout, so development and
  the existing test harness are unchanged.
- Add `npm run pack:verify`: packs the tarball, installs it into a temporary
  directory, boots the CLI from an unrelated working directory and asserts that
  the UI is served, data lands in the data directory, and nothing is written
  into the package or the working directory.
- Add `.github/workflows/publish.yml`: tag-driven release on `v*` that runs the
  test suite and publishes through npm Trusted Publishing (OIDC), with no npm
  token stored in the repository.
- Reach the bundled CLIs from an installed package:
  `npx threadshelf search|ingest|parse`. They were compiled into the tarball but
  had no entry point, so only a clone could run them. Their usage messages now
  name the invocation that applies — `npm run search --` from a checkout,
  `npx threadshelf search` from an install.

## 1.2.0 — 2026-09-13

### Archive durability

- Replace imported and ThreadShelf-authored rows with a single LanceDB merge
  commit instead of delete-then-add, so a failed write no longer leaves a thread
  or collection half-deleted.
- Keep local continuations when an export is imported again, including branches
  whose conversation key disappeared or was rewritten; exports that parse to zero
  conversations are skipped and never delete archived rows.
- `clearFirst` stages the whole folder and its embeddings before committing. An
  invalid or empty file, or a cancellation, keeps the old collection and reports
  `replacementSkipped` ("Nothing was saved…") instead of an empty collection.
- Track pending index work durably in `__threads.indexPending`. The HTTP server,
  the MCP server and the `ingest`/`search` CLIs recover it on start, with
  15 s–1 h backoff, a pause after 8 failures, and quarantine of undecodable rows
  that keeps their raw data.
- Embed outside the global thread-table lock and re-check the snapshot before
  committing, so a long import no longer blocks saving a chat answer elsewhere.
- Rename changes only the title, and appending an answer reads the current turns
  under the lock, so neither can overwrite the other.
- Open LanceDB with `readConsistencyInterval: 0`, so the server, MCP and CLIs see
  each other's commits.
- Share one embedding model load between concurrent callers and log its progress
  to stderr, keeping the MCP stdout protocol clean.
- Report embedding progress per batch during indexing instead of stalling at 100%.

### llama.cpp performance tuning

- New Settings for the KV cache (Quality Q8 / Memory saver Q4 / F16), MTP
  speculative decoding (Auto draft 2 / Aggressive draft 3 / Off) and reasoning
  effort. Each option is applied only when `llama-server --help` and the GGUF
  header support it, and is otherwise logged as skipped with a reason.
- Read GGUF metadata (architecture, native context, NextN/MTP layers) with a
  bounded, cached header parser instead of guessing from file names.
- Run a single server slot (`--parallel 1`) so concurrent local chats queue.
- Show the effective runtime profile in the llama.cpp log and the Settings
  status badge, with skip reasons in its tooltip; warn above 64K context.
- `setup:llama --check` compares an installed managed build with the latest
  stable release and prints the update command for the installed variant.

### Tests

- Archive recovery regressions (`test/archive-recovery.test.js`), a fake
  `llama-server` E2E for launch flags, diagnostics and restart on settings
  change, GGUF parser hardening and cache tests, `setup:llama --check` output,
  and Playwright coverage for the tuning settings and runtime badge.

## 1.1.0 — 2026-08-22

### Guided setup and model catalog

- Resolve `llama.cpp` and a fitting GGUF model in one plan, showing every URL,
  digest, size, and destination before a single confirmation runs it.
- Browse Hugging Face GGUF repositories read-only over the public API: search,
  popularity, per-quantization sizes, shard grouping, and multimodal projectors.
  No account or token is needed for public repositories.
- Judge memory fit server-side from detected VRAM/RAM, so the catalog, the setup
  plan, and the UI agree on one fits/tight/too-large verdict per quantization.
- Detect gated repositories up front and mark them in the UI, reporting a missing
  `HF_TOKEN` before a download starts rather than as a 401 midway.
- Download models into `downloadDirectory` (default `.threadshelf/models`,
  override `THREADSHELF_MODELS_PATH`), always part of the searched model roots so
  a new model appears without further configuration.
- Open the catalog from Settings or the chat model menu; a freshly downloaded
  model is selected automatically.

### llama.cpp release resolution

- Follow the upstream `nightly-tag.txt` pointer to the release that actually
  carries binaries. Upstream's move to semver releases had made every install and
  `--check` fail with "No official binary exists in release v0.2.0".
- Pin an exact upstream build with `--release bNNNNN`.
- Sort accelerator assets by toolkit version, so `cuda-13.3` wins over
  `cuda-12.4` instead of losing an alphabetical comparison.
- Raise the anonymous GitHub API rate limit with `GITHUB_TOKEN`/`GH_TOKEN`, and
  report clearly when the limit is hit.
- Treat reinstalling an identical build as a no-op instead of an error.

### Downloads and consent

- Share one resumable, hash-verifying downloader between runtime archives and
  models, computing the digest in the same pass as the write instead of reading a
  large archive back off disk. Range-based resume, retry with backoff, and a
  stall timeout are built in; a digest mismatch deletes the partial file so it
  can never poison a later resume.
- Make Cancel actually cancel. The streamed routes now watch the response's
  `close` as well as the request's `aborted`, so a cancelled browser fetch stops
  the transfer instead of leaving the server downloading in the background.
- Keep the `.part` file of a cancelled transfer so the next attempt resumes;
  only a genuine failure deletes it. Interrupted runtime installs resume too.
- Bind a setup run to the plan the user approved. Plans carry a fingerprint of
  versions, digests, and sizes; the server re-resolves everything itself and
  returns `409` with the replacement plan when that fingerprint moved.
- Report an already-installed model as reuse rather than offering it as a fresh
  multi-gigabyte download.

### Fixes

- Restore model roots on other Windows drives: `path.relative()` between drives
  returns an absolute path with no `..` prefix, which the containment check read
  as nested and silently dropped.
- Rank automatic quantization choice by quality tier rather than size, so a
  legacy `Q4_1` no longer beats `Q4_K_M`, and `Q8_0` is no longer misread as
  legacy.
- Read the `gated` flag from expanded Hub responses; list responses omit it,
  which would have left the gating warning permanently invisible.
- Match runtime data roots by glob in `.gitignore` and `check-repo-hygiene.ts`. A
  130 MB `.threadshelf-demo/` LanceDB tree had reached the index because the rule
  was exactly `.threadshelf/`.
- Point the repository, homepage, issue, and CI badge links at
  `ChrystianSchutz/ThreadShelf`.

## 1.0.0 — 2026-07-26

Initial public release.

### Archive and search

- Normalize exports from Google AI Studio, ChatGPT/OpenAI, Claude/Anthropic,
  OpenRouter, LM Studio, and Grok/xAI.
- Generate multilingual embeddings locally and store vectors plus normalized
  thread snapshots in LanceDB.
- Search semantically or by exact substring, filter roles/dates/models/origin,
  browse complete conversations, pin threads, and save searches.
- Ingest from the UI or CLI, including cancellable runs and watch-folder mode.
- Query the same local index through the HTTP API, CLI, or MCP stdio server.

### Experimental generation

- Start local chats or continue imported threads through managed, loopback-only
  `llama.cpp` with streamed output and runtime diagnostics.
- Optionally use the clearly marked external OpenRouter provider with live model
  discovery and routing controls.
- Persist completed chats locally by default; provide a separate tab-scoped
  private mode and unsaved recovery cards for failed/stopped streams.

### Safety and quality

- Keep generation control, filesystem browsing, and saved-chat routes
  loopback-only.
- Store OpenRouter session keys in process memory and exclude archived thinking
  from provider context.
- Cover parser, API, MCP, production UI, repository hygiene, and documentation
  links in the automated test gate.
