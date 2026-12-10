# Icon extraction source map

The offline helper combines the public 2,280-shape catalogue with artwork read
from a locally supplied standalone export viewer. The supported HTML contains
the title **Your Privacy Export** and an inline module with SHA-256
`c3500746555483fbac7ae928ad21c876c47865c2b7cf1d760ed5ed27ca929a0e`.
Other locally obtained instances with the same header and byte-identical module
can be used. The module supplies application resources independently of the
export's conversation files.

The helper pins the digest of the module, public base, extraction map and final
output. Its output SHA-256 is
`a554549e2b24b2a65894b454e8c21fb1055b73286b81fd6a65524ca4ce3e4dfc`.
The HTML stays outside the checkout. The command accepts no remote input and
creates a new external file without replacing an existing catalogue. See
[icon source records](../client/src/enhanced-renderer/licenses/ICON-SOURCES.md).

## Map format

- `moduleBytes` gives the length of the module body between its script tags.
  Offsets count UTF-8 bytes from the start of this body.
- `spans` contains 1,643 different pairs of start offset and length. Each pair
  selects a UTF-8 string in the approved module. SVG path data, paints, point
  coordinates and embedded PNG data are obtained from that module.
- `shapes` has 177 entries keyed by full-catalogue index. For 31 vendor shapes,
  `svg` gives the start and exclusive end of a JSON string containing an SVG data
  URI. The helper decodes that string, parses the local XML and scopes its
  fragment references to the rendered icon instance.
- The other 146 entries contain the original render cost, fragment-scoping flag
  and element structure. Each attribute value or text child is read from a
  span. Small transformation records restore the renderer's scoped IDs, paint
  references, generated instance ID or normalized fractional numbers. The empty
  array represents an empty string.
- `omittedRoutes` gives the full shape index for each recognized name whose
  public geometry index is `-1`. Existing public shapes fill the remaining
  indices in order. The complete result retains all route namespaces, light
  variants, aliases and rendering budgets.

## Qualifying a different viewer revision

1. Identify the standalone viewer's script boundary and record the module's byte
   length and SHA-256. Keep export HTML, extracted code and conversation data
   outside the repository. Any inventory using JavaScript string offsets must
   convert UTF-16 code-unit offsets to UTF-8 byte positions before mapping.
2. Independently establish expected geometry, cost, IDs, variants and routing
   against that revision. Match public shapes to verified source packages.
   For an omitted shape represented by an SVG data URI, locate the exact
   quoted literal. For remaining omitted shapes, identify each element's
   static attribute and text literals. Prefer offsets in its component, reuse
   identical spans, and encode structural names and offsets in the map.
3. Reassemble using inert literal reads and the documented transformations.
   Compare all resulting geometry tuples and route tables with the independently
   verified reference. Review map strings and file types for embedded code,
   artwork or export content before updating pinned digests. A different viewer
   can require a different source map and transformation grammar.
4. Run `python test/viewer-icon-extraction.test.py` on Linux and Windows. With
   a locally supplied qualified viewer, verify output bytes and run the complete
   catalogue against the opt-in client. Keep the viewer and generated catalogue
   outside version control and public test artifacts.
