# Architecture

## The pipeline

```
 sources        Local, Inline, your own        → Glyph { name, svg, codepoint? }
   │
 code points    fixed first, then the range in glyph order
   │
 glyphs         SVG → filled outlines (etch parses paths, shapes and
   │            transforms) → quadratic contours → oriented per element
   │            → rounded to font units → metrics and placement
   │
 tables         OS/2, cmap, glyf, head, hhea, hmtx, loca, maxp, name, post
   │
 sfnt           the TrueType file (compiled once per build)
   │
 formats        TTF, WOFF, WOFF2, your own   → font files
   │
 assets         CSS, HTML, Manifest, your own → files that use the fonts
```

`Font` keeps the configuration; each `build()` or `compile()` makes a fresh
`Context` (glyphs, code points, outlines, metadata, the compiled font) and
passes it down the pipeline, so building twice never mixes state.

[`@gottheflag/etch`](https://github.com/gottheflag/etch) does the SVG work:
the tolerant parser and its element tree, path data and basic shapes to
contours, `transform` attributes and viewBoxes. Font adds what only a font
needs: paint state (which elements are filled), TrueType quadratics,
orientation for a single non-zero fill, integer coordinates and the binary
tables.

## Source layout

```
src/
  index.ts          the Font builder, options, PRIVATE_USE_AREA, types
  options.ts        FontOptions, BuildOptions, Metadata, …
  types.ts          Glyph, TTGlyph, Context, results
  font/             the builder: options, code points, clean
  core/             Source, Format and Asset base classes
  sources/          Local, Inline
  glyphs/
    svg/            SVG to filled outlines (paint state, viewBox)
    outline/        outlines to TrueType contours (quadratics, orientation,
                    rounding, placement)
  tables/           one encoder per TrueType table
  sfnt/             table directory, checksums, the binary writer, compile
  formats/          TTF, WOFF, WOFF2 and their encoders
  assets/           CSS, HTML, Manifest, their renderers and template data
  reader/           reading fonts (a separate entry, see below)
    font-file.ts    FontFile: lazy tables, glyph cache
    binary/         the big-endian cursor and byte views
    sfnt/           table directory, collections, assembling SFNT data
    tables/         head, hhea, hmtx, maxp, name, OS/2, post readers
    cmap/           subtable choice, lookup by binary search, enumeration
    glyf/           TrueType points, composites, contours to segments
    cff/            INDEX, DICT, charsets, FDSelect, the charstring
                    interpreter (CFF and CFF2)
    outline/        the segment builder, bounds, transforms, path data
    glyph/          the Glyph class
    variation/      fvar, avar normalization, region scalars, item
                    variation stores, HVAR, MVAR
    gvar/           TrueType glyph variations: packed data, inferred
                    deltas
    woff/, woff2/   unwrapping web fonts, rebuilding transformed tables
    layout/         OpenType layout: common tables (coverage, class
                    definitions, GDEF, script/feature/lookup lists,
                    contexts, values), gsub/ and gpos/ lookup types, and
                    shaper/ (the engine: feature plan, normalization, the
                    pipeline, the ScriptPlugin interface)
    shaper/         the Shaper class: plugins by script, per-font tables
    scripts/        script plugins: arabic/ (joining, fallback, kashida
                    places), hebrew/ (presentation forms), bidi/ (UAX #9
                    and mirroring, brought by both); TODO list of scripts
    text/           text layout: line breaks, wrapping, alignment and
                    justification, visual order, ShapedText
```

The folders follow the same rules as etch:

- `index.ts` only re-exports: it lists the folder's public names, by name.
- `options.ts` holds option interfaces, `types.ts` the other types.
- Every other file is code for one function or class (or one small family
  of helpers), named after it.
- A concept that needs more than one file gets a folder.

Public entry points: `.` (`src/index.ts`), `./core`, `./sources`,
`./formats`, `./assets` and `./reader`; everything else is internal.

## The reader

The reader is independent of the builder: it imports neither etch (only its
`Segment` type) nor Node, so it runs in browsers and bundles small.

```
 bytes ──▶ FontFile.parse        table directory only
              │
              ├─ info, metrics   name, OS/2, post, hhea, head on first use
              ├─ glyph("A")      cmap lookup (binary search, nothing expanded)
              │     │
              │     └─ glyphAt   hmtx + glyf/loca or CFF/CFF2 charstring
              │                   → OutlineBuilder → Glyph (cached)
              └─ codepoints()    the cmap's ranges, merged and clamped
```

TrueType glyphs are decoded to points (composites resolved by transforming
and appending their components' points), then drawn as quadratic contours
starting at the first on-curve point. CFF glyphs run through a Type 2
interpreter that skips hints and widths; `seac` accents draw two Standard
Encoding glyphs. Limits on composite depth, composite size and charstring
length keep damaged fonts from hanging the reader.

A variable font's `instance()` is another `FontFile` over the same `SFNT`
with normalized coordinates (default normalization, `avar`, rounded to
2.14). TrueType glyphs get their `gvar` deltas on the points and on four
phantom points; composites vary their component offsets, and components
are instanced in turn. The outline is drawn with its origin at the varied
left phantom point. CFF2 `blend` adds the region-scaled deltas. Advances
come from `HVAR`, or from the phantom points without it.

`FontFile` never imports the shaper: `font.text()` calls the `Shaper` it
was opened with, so reading and drawing glyphs bundles none of it. The
shaper keeps the engine, and script plugins add what only some scripts
need (`ScriptPlugin`: GSUB stages, positional forms, a fallback, extra
compositions, kashida places, the bidi algorithm). Scripts without a
plugin go through the default shaper; complex ones are reported in
`unshaped`.

Shaping follows HarfBuzz. Each line's code points are grouped into
clusters and normalized for the font, given bidi levels (UAX #9, from a
plugin; one level without) and split into runs of one script and level.
Each run is mapped through `cmap` (mirrored when right to left), given its
masks (the plugin's positional forms, for Arabic from the joining state
machine), then GSUB runs stage by stage: for most scripts `rvrn`, then the
default and requested features; with a plugin its own stages (for Arabic,
HarfBuzz's longer sequence with one stage per positional feature) and its
fallback after `rlig`. Each lookup runs over the
buffer in lookup order. Runs are put in visual order at the end. Advances
come from the font (at its location), GPOS adjusts them, marks lose their
width, and attachments are resolved into offsets. Lookups skip glyphs by
their lookup flags and GDEF classes; a per-lookup set of the glyphs it can
start at keeps fonts with hundreds of contextual lookups fast. Damaged
lookups are skipped rather than failing the text.

With a `width`, each paragraph is shaped whole once to estimate widths,
broken greedily at the break opportunities (a UAX #14 subset), and each
line is shaped again on its own and checked. Justification inserts
tatweels at the chosen kashida places and reshapes the line, then widens
the spaces with what's left.

`decodeWOFF` and `decodeWOFF2` produce plain SFNT data (checksums and
`checkSumAdjustment` included) that `FontFile.parse` reads like any file;
they take the decompressor as a parameter so the reader needs none.

## Output

Tables: `OS/2` (version 4, typo metrics matching `hhea`), `cmap` (format 4,
plus format 12 when a code point is above the BMP), `glyf` (compact flags),
`head`, `hhea`, `hmtx`, `loca` (short or long, whichever fits), `maxp`,
`name` (sorted, every required name present), `post` (version 3). GID 0 is
an empty `.notdef`; no hinting instructions are written.
