# Transformers.js 4.3.2 with stable ONNX Runtime 1.31.1

ThreadShelf Enhanced uses an Apache-2.0 integration build identified as
`4.3.2+threadshelf.onnx.1.31.1`. Its Node ESM, Node CommonJS and browser
entry points use external ONNX packages. The package pins the Node, Web and
Common runtimes to 1.31.1. The Enhanced application owns and pins all
external dependencies, including platform-specific native packages. A small source patch removes the library-version
and CI-state User-Agent fields from model downloads.

`source-lock.json` identifies the official npm source archive by SHA-512 and
records the SHA-256 of every selected upstream source, declaration and licence.
The build consumes only these files and omits upstream generated bundles.
`package-template.json` defines the derived package metadata.
`build-report.json` records bundle inputs, dependencies and output hashes.

From the repository root, validate the local package and install the locked
dependencies. Rebuild with Python 3 and the project-local Node runtime on PATH.

```sh
python3 scripts/check-transformers-runtime.py
npm ci
python3 scripts/rebuild-transformers.py
```

The rebuild retrieves the integrity-pinned upstream archive. For an offline
rebuild, pass its local path with `--source-archive`. Temporary verified sources
are removed after the build. The generated archive contains the upstream
licence, source and declaration files, patched request-header logic and all
three entry points. Release verification compares its digest to the lockfile.
