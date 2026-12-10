# Conversation display

Open **Settings → Server → Conversation display**. Changes apply immediately and
are saved for the current browser. Each option has its own explanatory panel.
These settings affect reading presentation; original conversation data remains
available to storage, search, speech, copying and exports.

The default offline icon catalogue contains 2,280 shapes verified against Lucide and the
OpenAI Apps SDK UI. Saved names and aliases select the matching geometry. A
recognized name without bundled artwork is displayed as text, including when
the export requests a light variant with no matching shape. See the [icon source
records](../client/src/enhanced-renderer/licenses/ICON-SOURCES.md).

## Optional complete icon catalogue

The public client includes 2,280 verified shapes. An installation with the
recognized complete `official-icon-data.js` can build a separate local client
with 2,457 shapes. The name-resolution check covers 6,749 spellings across
canonical names, aliases, namespaced, short and PascalCase forms. Both clients
resolve those spellings consistently.
The complete catalogue supplies the remaining geometry, including supported
light variants. It changes how a saved icon appears when reading a message.

Use a catalogue you already hold and are entitled to use. The builder checks
a readable regular file of at most 3 MiB against one of these two SHA-256
digests. Both files describe the
same shapes and mappings. Their introductory comments differ.

```text
293330e6cde87a69c34a352b08600afae3df584aca50143a9fd0929b4627479d
a554549e2b24b2a65894b454e8c21fb1055b73286b81fd6a65524ca4ce3e4dfc
```

### Create the catalogue from a supported viewer

Start in the 1.5.0 source checkout. If you have the supported standalone
`index.html` titled **Your Privacy Export**, use Python 3.9 or newer and the
included [viewer extractor](../scripts/extract-viewer-icons.py). It reads the
shipped 2,280-shape base and the local viewer as data. It does not execute
viewer scripts, contact a network service or read conversation files.

The viewer must be a regular file of at most 32 MiB. The supported revision
contains a 17,345,922-byte inline module with SHA-256
`c3500746555483fbac7ae928ad21c876c47865c2b7cf1d760ed5ed27ca929a0e`.
The title or filename alone cannot identify it. A different viewer revision
or a conversation `chat.html` is rejected.

Choose an existing, writable local directory outside the checkout and a new
destination filename. The extractor publishes the output using a hard link on
Unix and a no-overwrite rename on Windows. The Unix destination must support
hard links. Run one
of the following commands with the paths to your viewer and output directory.

```bash
python3 scripts/extract-viewer-icons.py /path/to/export-viewer/index.html /path/to/local-icons/official-icon-data.js
```

```powershell
py -3 .\scripts\extract-viewer-icons.py 'C:\export-viewer\index.html' 'C:\local-icons\official-icon-data.js'
```

Extraction produces the second catalogue digest listed above
(`a554549e…ce3e4dfc`). Use the resulting file as the build input. If you
already hold a catalogue with either accepted digest, skip extraction.

### Build and select the client

The examples use the 1.5.0 setup runtime for x64. Adjust the runtime directory
for ARM64 or another installed version. Run the commands from the software
installation directory after completing setup, including the locked development
dependencies and the server build. Replace the sample path with the absolute path
to your accepted catalogue outside the checkout. Stop the existing server before
starting the selected client.

**Linux (Bash)**

```bash
export PATH="$PWD/.local/node-v26.15.0-linux-x64/bin:$PATH"
export THREADSHELF_LOCAL_ICON_CATALOGUE=/path/to/local-icons/official-icon-data.js
npm run build:local-icons --workspace client
```

After the local build succeeds, start the installation:

```bash
THREADSHELF_LOCAL_ICON_CLIENT=1 ./threadshelf-enhanced
```

**Windows (PowerShell)**

```powershell
$tsRuntime = (Resolve-Path .\.local\node-v26.15.0-win-x64).Path
$env:Path = "$tsRuntime;$env:Path"
$env:THREADSHELF_LOCAL_ICON_CATALOGUE = 'C:\local-icons\official-icon-data.js'
npm.cmd run build:local-icons --workspace client
```

After the local build succeeds, start the installation:

```powershell
$env:THREADSHELF_LOCAL_ICON_CLIENT = '1'
& "$tsRuntime\node.exe" .\dist\src\server.js
```

The build writes `.local/icon-client/` for this installation. Keep `.local`
and `icon-client` as ordinary writable directories. The regular
client build continues to use the bundled catalogue in `public/`. Local builds
need no network access once the locked dependencies and catalogue are present.
Keep the external catalogue for rebuilding the local client after a software
update.

For repeated starts, set `THREADSHELF_LOCAL_ICON_CLIENT=1` in the server
environment or its active `.env` file (beside the setup scripts in a standard
source installation). To switch back, remove that
setting from the startup environment and `.env`, stop the server and restart
normally. When the local client is explicitly selected, startup requires the
build produced for this application version. If it is missing or stale, rebuild
it or remove the selection before restarting. You can reopen the same conversations without importing them again.

## JSON-only responses

**Response visibility** applies to AI responses that contain only JSON:

| Setting | Behavior |
| --- | --- |
| Show all | Keep all JSON-only responses visible. |
| Hide empty (default) | Hide recognized empty export metadata. Meaningful values such as `0` and `false`, unknown structures, malformed JSON and duplicate-key content remain visible. |
| Hide all | Hide JSON-only AI responses from the reader. |

**Render JSON as code** is on by default. Visible JSON-only responses appear as
JSON code blocks; turn it off to retain their original formatting. Formatting
preserves numeric tokens, including large integers, and duplicate keys.

Messages with separate reasoning content and messages containing assets retain
their existing visibility safeguards. These display options never delete messages.

**Hide intermediate JSON-only AI responses** is off by default. When enabled,
it hides an eligible complete JSON response if another assistant answer follows
before the next user message. A final JSON answer and an explicit code example
remain visible under this setting. The separate response-visibility control
still applies. Turn it off to inspect an intermediate response. Whole-turn
copy, conversation export, speech and search still use the stored messages.

## Read wide and long messages

Tables and columns adapt to the available message width. A wide table can scroll
inside the reader. Use **Show more** to expand a long message, including trailing
cards or captions. The rich-rendering switches for user prompts, thinking and
responses operate independently of role visibility and expansion.

On first opening, eligible bounded messages keep their Markdown structure and
saved widgets across a scheduling pause. Dense or unsupported content still
uses the parser's time and complexity limits and can fall back to source.

Image and product cards use their own message's saved resources and order.
A repeated label in a neighboring answer cannot supply a missing image. When
a resource is absent or fails to load, its available caption or fallback stays
in the message. Images follow the existing click-to-load, automatic-loading
and collection cache settings. Supported charts read saved values and labels.
Bar, line, area, pie, doughnut and scatter charts can expose exact values. Hover
or focus a chart item to inspect it. Use the arrow keys to move among items. An unsupported chart or archived
action remains inspectable.

## Code blocks

| Setting | Default | Behavior |
| --- | --- | --- |
| Show code download button | On | Download the code's original text using the registered language or alias extension; plain text and unknown labels use `.txt`. |
| Wrap long code lines | Off | Off uses horizontal scrolling; on wraps long lines within the code block. |
| Show code line numbers | Off | Add a reading gutter that is excluded from selection, copied code, downloads and conversation exports. |

Automatically formatted JSON downloads use the displayed JSON text. Mermaid
downloads use the selected original or repaired source. See the complete
[language and filename extension catalog](CODE-DOWNLOAD-EXTENSIONS.md).

Copy stays at the far right of the toolbar. When enabled, Download sits immediately
to its left. Padding keeps text and controls clear of the code-block edges.

## Standalone SVG

Eligible code blocks offer **Render/Code** views. The block must be untagged,
`svg` or `xml` and contain a valid standalone SVG, with only whitespace or comments
outside it. Supported Base64 SVG is validated after decoding. HTML containing an
embedded SVG and malformed documents remain code.

The preview is displayed as an inert image. Copy and Download keep the original
source, and existing rich/basic rendering preferences continue to apply.

## HTML documents

An eligible HTML code block starts in **Code**. Choose **Render** to inspect a
restricted document in a sandboxed frame. Supported controls can change the
preview locally. External requests, navigation and arbitrary archived scripts
are blocked. Use **Code** to return to the original document. Copy and Download
keep its source. Inline HTML in ordinary messages has a separate, smaller set of
formatting rules.

## Provider markers and HTML formatting

Supported ChatGPT and Grok markers receive archived presentations in rich mode,
with original source retained for copying and exports. Unsupported widgets and
unresolved sources stay readable; saved card actions never execute. Existing
image-loading and cache settings continue to control archived images.

VeniceAI markers such as `^1^` appear as soft-square citation labels in basic and
rich mode. A number alone cannot identify a source URL, so its label remains
inert. Code, escaped markers and protected math retain their original text.

User and response bubbles also accept an inert HTML formatting subset and
allowlisted text CSS. Unsupported tags, attributes or styles remain visible
source. See [provider rendering](RENDERING-1.4.2.md) and
[safe HTML formatting](SAFE-HTML-RENDERING.md) for the supported scope and limits.
