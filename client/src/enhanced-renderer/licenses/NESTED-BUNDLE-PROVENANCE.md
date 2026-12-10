# Nested renderer provenance and corresponding source

The esbuild recipe counts installed modules with nonzero contributions and scans
published source maps from each retained Mermaid and @mermaid-js/parser module.
Their pnpm paths identify additional FastDom, Langium, Chevrotain and Language
Server Protocol code. The recipe fingerprints Mermaid's embedded js-yaml 4.3.2
module and checks its map before resolving its two named exports from the
separately locked js-yaml 4.3.2. The browser build has no external imports.

Each prebuilt input audited below has a SHA-256 assertion in the build. The
registry archives, retained license texts and final asset hashes are listed in
[build and source records](BUNDLED-ASSET-PROVENANCE.md).

## D3

D3's ESM distribution contains bundled dependencies. The release source locks
identify internmap 2.0.3 in d3-array, and delaunator 5.1.0 and robust-predicates
3.0.3 in d3-delaunay. A source map from a separate build traces emitted code to
these input files, including the triangulation module's initializers. The
dependency versions describe the included sources across tree shaking.

[d3-array release lock](https://github.com/d3/d3-array/blob/24c015e4d894ee44af6cf6a2cc9e300b1885b0d9/pnpm-lock.yaml) ·
[d3-delaunay release lock](https://github.com/d3/d3-delaunay/blob/ab2aeceb50cd446034d310151319217ea18ce2ef/pnpm-lock.yaml)

## Cytoscape

Cytoscape 3.35.1 ships its own ESM build. Its source, retained module contents
and release lock identify gl-matrix 3.4.3, heap 0.2.7, Lodash 4.18.1 and Babel
helpers 7.29.2. Embedded source notices for the Thenable by Ralf S.
Engelschall, Bézier easing by Gaëtan Renaudeau and spring physics adapted from
Framer.js by Koen Bok remain in the final JavaScript. Their MIT terms are
retained alongside the original Cytoscape license.

[Cytoscape source and lock](https://github.com/cytoscape/cytoscape.js/tree/d954c71a97d9104a04145a0060fbe36d85d24a78)

## ELK layout engine

Mermaid uses the packaged JavaScript layout worker in elkjs 0.12.2. Its
Browserify prelude, web-worker browser shim and Babel helpers are identified
by the upstream lock. The intact npm input is bound to the build by SHA-256
`f17e0d78eb2b7262907c4503376399f75a4c6e78cfbc6ad677c94a3def5cd54c`.
The corresponding source for the distributed EPL components is available at
the following links. The original ELK release notes identify ELK 0.12.2 as
the Java implementation for this JavaScript release. The wrapper, generated
worker, readable worker, build recipes and exact Java sources are available
for download. ThreadShelf bundles these components with esbuild.

- [elkjs wrapper and build source at release commit 4ef2a1d](https://github.com/kieler/elkjs/archive/4ef2a1def157aab8a5ba6ae0807f888c982f8f7d.tar.gz)
- [Eclipse Layout Kernel source at release commit cd287dc](https://github.com/eclipse-elk/elk/archive/cd287dc28adc79628ebaaee93d4e47b9e54f4622.tar.gz)
- [elkjs 0.12.2 release](https://github.com/kieler/elkjs/releases/tag/0.12.2) · [Gradle build](https://github.com/kieler/elkjs/blob/4ef2a1def157aab8a5ba6ae0807f888c982f8f7d/build.gradle) · [wrapper lock](https://github.com/kieler/elkjs/blob/4ef2a1def157aab8a5ba6ae0807f888c982f8f7d/package-lock.json)
- [Original ELK notices](elk-dependencies/ELK-NOTICE.md) · [EPL-2.0](elk-dependencies/EPL-2.0.md) · [EPL-1.0](elk-dependencies/EPL-1.0.txt) · [GWT notices](elk-dependencies/GWT-COPYING.txt) · [Guava license](elk-dependencies/Guava-COPYING.txt)

The readable upstream worker contains ELK, EMF, GWT JRE emulation, Guava and
Xtext classes. The corresponding Java source archives available from Maven Central
are listed below. They were checked against the exact runtime module coordinates
in the elkjs Gradle build. [Retained source headers](elk-dependencies/Java-NOTICES.txt)
preserve upstream authorship and license declarations.

| Runtime source | Version | Source archive SHA-256 |
| --- | --- | --- |
| [guava](https://repo.maven.apache.org/maven2/com/google/guava/guava/31.1-jre/guava-31.1-jre-sources.jar) | 31.1-jre | `8ab1853cdaf936ec88be80c17302b7c20abafbd4f54d4fb54d7011c529e3a44a` |
| [guava-gwt](https://repo.maven.apache.org/maven2/com/google/guava/guava-gwt/31.1-jre/guava-gwt-31.1-jre-sources.jar) | 31.1-jre | `d7e52f41ac6ea010787b5b3c8db7ffb54375d8d0c39c98c2badc9c38de7bf14b` |
| [gwt-user](https://repo.maven.apache.org/maven2/org/gwtproject/gwt-user/2.13.0/gwt-user-2.13.0-sources.jar) | 2.13.0 | `3d306a865b59ece234e0e4acbb56f39ad14b4e79feec84d53caa3259bd7b1984` |
| [emf-ecore](https://repo.maven.apache.org/maven2/com/genmymodel/emf/gwt/emf-ecore/2.12.4/emf-ecore-2.12.4-sources.jar) | 2.12.4 | `dd3b8c1c3bd0a27c1fbba908bcf0ff21a999148da4e68b3546bcde1dbce7b13a` |
| [emf-common](https://repo.maven.apache.org/maven2/com/genmymodel/emf/gwt/emf-common/2.12.4/emf-common-2.12.4-sources.jar) | 2.12.4 | `8dfc4e97ca8eee5474927e2b0c5f3bdbd9a52dcd5dff8c0b433b1e938b843bbe` |
| [org.eclipse.xtext.xbase.lib](https://repo.maven.apache.org/maven2/org/eclipse/xtext/org.eclipse.xtext.xbase.lib/2.36.0/org.eclipse.xtext.xbase.lib-2.36.0-sources.jar) | 2.36.0 | `5e06e3cfc74663d11e0debe4cce88e1134d00eba8122b90712fccbb3a5f6754a` |

## Rough.js

The embedded `roughjs/bundled/rough.esm.js` is byte-identical to the same file
in the official **roughjs 4.6.6** package. Its SHA-256 is
`e921535f216ebc93d422489d614da955b5286812220b3149fc70978f4cb5bd45`.
Although Mermaid's pnpm source-map path includes a patch identifier, the
bundled file used here has no difference from the published Rough.js file.

Rough.js includes these additional packages:

| Package | Version |
| --- | --- |
| hachure-fill | 0.5.2 |
| path-data-parser | 0.1.0 |
| points-on-curve | 0.2.0 |
| points-on-path | 0.2.1 |

The versions are recorded in the upstream `package-lock.json` at the npm
release's `gitHead`, commit `56a2762171b1294d643501e8d14f120db6b27bd7`:
<https://raw.githubusercontent.com/pshihn/rough/56a2762171b1294d643501e8d14f120db6b27bd7/package-lock.json>.
That lockfile has SHA-256
`da065ed0bdfb3bf196c7cb05bf20dcb10100b6aa0f1f1d6037ea8aeb108b3ad5`.

## Venn.js and fmin

The embedded `@upsetjs/venn.js/build/venn.esm.js` is byte-identical to the
official **@upsetjs/venn.js 2.0.0** file. Its SHA-256 is
`47e73982c0cf8a4e692c57a06656fc928aeced63267d9a1e6f48122c4127da30`.

The package's published `package.json` specifies the patched npm alias
`patch:fmin@npm%3A0.0.4#~/.yarn/patches/fmin-npm-0.0.4-e439f499bd.patch`.
The Venn bundle contains fmin's `bisect`, `nelderMead`, `wolfeLineSearch`, and
`conjugateGradient` implementations. The retained **fmin 0.0.4** license
covers this underlying component; the version here identifies the pinned
npm source, rather than claiming the patched implementation is an unchanged
copy of that package.

Source package:
<https://registry.npmjs.org/@upsetjs/venn.js/-/venn.js-2.0.0.tgz>.

## KaTeX

The locked KaTeX 0.19.1 module has SHA-256
`5f0c3749f8b28ce1a63b68de34d3950bb4aa1a9e0130865e4b09ecc9a250c8b7`.
KaTeX attributes its string escaping and hyphenation to React under Apache-2.0.
The [original React license](React-Apache-2.0.txt) accompanies the MIT KaTeX
license in the bundled notices.

## MathJax

The official MathJax 3.2.2 TeX/SVG bundle includes speech-rule-engine 4.0.6
and mj-context-menu 0.6.1. The source lock and original browser bundle agree
with [the recorded release sources](BUNDLED-ASSET-PROVENANCE.md).
