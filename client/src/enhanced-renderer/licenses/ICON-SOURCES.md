# Offline icon sources

ThreadShelf Enhanced preserves the icon geometry and names used by saved ChatGPT
export widgets. ThreadShelf Local Reader supplied the static catalogue.
`official-icon-data.js` contains 2,280 SVG shapes and has SHA-256
`a842ffe1ad5c1074801696a406dc73ca4d201571048958a552eed60fcf550cd9`.
The route tables also contain aliases. An alias selects an existing shape.
These counts and notices describe the public source distribution. For an
installation with a compatible full catalogue, see the [local client build
guide](../../../../docs/CONVERSATION-DISPLAY.md#optional-complete-icon-catalogue).

## Public source comparison

- **Lucide and Feather.** All 1,737 Lucide route names select one of 1,535
  distinct shapes whose geometry matches the `icons/*.svg` files in
  `lucide-static@0.456.0`. The two projects' original notices credit Cole Bemis
  and the Lucide authors. The archive SHA-256 is
  `1d729b81227216ba479c337e03ce108ad79475a06da6944ceff4f9049452428e`.
  [Package archive](https://registry.npmjs.org/lucide-static/-/lucide-static-0.456.0.tgz)
  · [ISC notice](Lucide-ISC.txt) · [Feather MIT notice](Feather-MIT.txt)
- **OpenAI Apps SDK UI.** Of 874 native routes, 743 match icon modules in
  `@openai/apps-sdk-ui@0.2.2`, copyright 2025 OpenAI. Two further stored shapes
  match the SDK's Instagram and Youtube modules and have no direct route.
  The archive SHA-256 is
  `4bd4f51bc299e373278d62e4add789d84de483ca51a87fa6cec1398bc870a288`.
  [Package archive](https://registry.npmjs.org/@openai/apps-sdk-ui/-/apps-sdk-ui-0.2.2.tgz)
  · [OpenAI MIT notice](OpenAI-Apps-SDK-UI-MIT.txt)
- **Saved names without public geometry.** The renderer displays the original icon
  label for 131 native routes, eight light variants of native icons and 32 named
  vendor routes. The vendor routes identify Evernote (13), Kakao (15) and Rotten
  Tomatoes (4). The names retain their namespace and alias precedence, including
  where an unrelated Lucide icon has the same short name. The original viewer
  notices remain available for provenance. [Viewer notices](Export-Viewer-Notices.txt)

## Reproduce the comparison

Obtain the two public package archives above, verify their SHA-256 digests and
extract each into a separate directory. From a repository checkout with its
locked development dependencies installed, pass the extracted package directories
to the comparison script.

```sh
node scripts/check-icon-sources.mjs lucide/package sdk/package
```

The check compares each SVG's viewBox, paint, geometry and ordered children.
It omits the outer display dimensions, CSS class and XML namespace declaration
that the renderer supplies. It reads TypeScript syntax trees for the SDK's
compiled JSX modules and never executes those modules. These source packages
are needed only to verify the catalogue.
