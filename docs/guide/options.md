# Font options

## `new Font(name, options)`

`name` is the CSS `font-family`, the default output file name and the
default family name.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `height` | `number` | — | Units per em (16–16384), typically `1000`. |
| `ascent` | `number` | `height - descent`, or 80% of `height` | Baseline to top of the em square. |
| `descent` | `number` | `height - ascent` | Baseline to bottom of the em square (positive). `ascent + descent` must equal `height`. |
| `codepoints` | `{ start, end }` | `{ start: 0xE000, end: 0xF8FF }` | Range for glyphs without a fixed code point. |
| `tolerance` | `number` | `0.5` | Largest curve approximation error, in font units. |
| `centerHorizontally` | `boolean` | `false` | Center each outline inside its advance width. By default glyphs keep the SVG's horizontal placement, so deliberately off-center icons stay as designed. |
| `installable` | `boolean` | `true` | `false` sets `OS/2.fsType` to "Restricted License embedding". Browsers ignore it. |

## Methods

All chainable except `build` and `compile`.

- **`.source(Source, options)`**: add glyphs. Sources load in order; glyph
  order sets glyph IDs and sequential code points.
- **`.format(Format, options?)`**: add an output file. Options: `name`
  (file name), `out` (directory relative to the build `out`).
- **`.asset(Asset, options?)`**: add a generated file, written after all
  formats. Same `name`/`out` options plus the asset's own.
- **`.metadata(metadata)`**: naming and version info: `name`, `family`,
  `subfamily`, `postScriptName`, `version` (number, `head.fontRevision`),
  `fileVersion`, `copyright`, `trademark`, `vendor`, `designer`,
  `description`, `vendorURL`, `designerURL`, `license`, `licenseURL`.
  Missing required names are filled in from the font name.
- **`.build({ out, clean? })`** → `Promise<Result>`: writes every file.
  `clean` deletes `out` first (it refuses to delete the filesystem root, the
  home directory or the working directory). `Result` has `glyphs`,
  `codepoints`, `files` and `warnings`.
- **`.compile()`** → `Promise<CompileResult>`: the same pipeline without
  writing; returns `sfnt` (`data` is the TTF bytes), `glyphs`, `codepoints`
  and `warnings`.

## Code points

Glyphs with a fixed `codepoint` keep it; the rest get the next free code
point of `codepoints`, in glyph order (sorted file order for `Local`), so
adding an icon never moves the others. Two glyphs on one code point, a
code point outside Unicode or a surrogate, or running out of the range is
an error. Code points above the BMP are written to a format 12 `cmap`.
