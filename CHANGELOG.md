# Changelog

## 0.1.0

First public release.

### Features

- `Font` builder with `Local` and `Inline` sources; `TTF`, `WOFF` and
  `WOFF2` formats (`encodeWOFF` / `encodeWOFF2` for memory); `CSS`, `HTML`
  preview and JSON `Manifest` assets with function templates; base classes
  for your own sources, formats and assets.
- `Font.compile()` builds without writing files; the font is compiled once
  per build and every format wraps the same bytes.
- Accurate outlines: cubic curves to quadratics within `tolerance` (exact
  error bound), contours oriented per element so `evenodd` holes and
  overlapping shapes render as in the SVG, non-square viewBoxes keep their
  aspect ratio.
- SVG support for `transform`, nested groups, inline `style`, `fill-rule`
  and unpainted shapes; warnings for stroke-only shapes, unsupported
  elements and malformed attributes in `Result.warnings`.
- Fixed or sequential code points, `cmap` format 12 above the BMP;
  `OS/2` version 4, short or long `loca`, sorted and complete `name`
  records; `SOURCE_DATE_EPOCH` for reproducible builds.
- `@gottheflag/font/reader`: `FontFile.parse` / `parseCollection` open
  TrueType, CFF, CID-keyed CFF and CFF2 fonts and collections, reading
  tables and glyphs only when asked. Glyphs give their exact outline,
  metrics and bounds, as etch segments, SVG path data or a standalone SVG.
  `decodeWOFF` and `decodeWOFF2` unwrap web fonts (transformed tables and
  collections included) with the decompressor you pass, synchronous or
  not. Variable fonts open at any location with `instance({ wght: 650 })`
  or by a named instance (`gvar`, CFF2 blends, `avar`, `HVAR`, `MVAR`),
  interpolated exactly. `Shaper.create(scripts)` shapes and lays out text
  (`font.text()` for a font opened with `{ shaper }`) with GSUB
  and GPOS (every lookup type, contexts, feature variations, mark and
  cursive attachment, the legacy `kern` table), Unicode normalization for
  the font, features, script and language, line breaks, line wrapping
  (`width`), alignment and justification (`align`); script plugins:
  `arabic` (Arabic-script joining with HarfBuzz's stages,
  presentation-form fallback, kashidas) and `hebrew` (presentation forms),
  both with the Unicode Bidirectional Algorithm for mixed text; scripts
  left without a plugin are reported in `unshaped`. No dependencies;
  36 KB minified for reading and drawing, 65 KB with the shaper, 76 KB
  with every plugin.
  Checked against fontTools on 396 fonts and 583 139 glyphs and on 17 variable fonts at 302 locations, with
  no differences, and against HarfBuzz on 16 048 Latin, Greek and Cyrillic
  strings (99.9 % identical; the rest are fonts without mark positioning)
  and 647 Arabic and Hebrew strings (all identical), and bidi levels
  against FriBidi on 3 011 mixed strings (all identical).

### Compared with the earlier internal version

- The `handlebars` dependency is gone (templates are functions), and
  `Glyph.width` / `Glyph.height` were removed.
- Fixed: WOFF/WOFF2 `head` checksums, stretched non-square viewBoxes, the
  ignored `descent` option, filled `evenodd` holes and cancelling
  overlaps, filled `fill="none"` shapes, the cubic error estimate, the
  ignored code point map, incomplete `name` records, empty glyph bounds,
  templates read from the working directory, silently wrapped int16 /
  uint16 values, `process.exit()` on empty input, glyphs accumulating over
  repeated builds and file-system-dependent load order.
