# Reading fonts

`@gottheflag/font/reader` opens existing fonts and gives you their glyphs as
SVG path data or etch segments: a letter from JetBrains Mono, an icon from
Font Awesome, a CJK character from Noto, ready to edit, combine or export.

```ts
import { readFile } from "node:fs/promises";
import { Path } from "@gottheflag/etch";
import { FontFile } from "@gottheflag/font/reader";

const font = FontFile.parse(await readFile("JetBrainsMono-Regular.ttf"));
const a = font.glyph("A");

a.toSVG({ size: 64 });                  // a standalone <svg> document
a.toPathData({ size: 64 });             // "M3.2 0L15.36 -46.72…"
Path.from(a.toSegments({ size: 64 }));  // an editable etch path
```

## What it reads

| Format | Notes |
| :-- | :-- |
| TrueType (`.ttf`) | Simple and composite glyphs, including scaled, rotated and point-matched components |
| OpenType CFF (`.otf`) | Type 2 charstrings with subroutines, hints, flex and `seac` accents; CID-keyed fonts |
| OpenType CFF2 | Static and variable fonts |
| Collections (`.ttc`, `.otc`) | Any font of the collection |
| WOFF, WOFF2 | Unwrapped first with [`decodeWOFF`](#woff-and-woff2) or [`decodeWOFF2`](#woff-and-woff2) |

Fonts without outlines (bitmap emoji such as Noto Color Emoji) open, but
their glyphs are empty.

Variable fonts open at their default instance (usually Regular); see
[variable fonts](#variable-fonts) for any other weight, width or axis.

## Opening a font

```ts
FontFile.parse(bytes);                  // a font, or the first of a collection
FontFile.parse(bytes, { index: 2 });    // the third font of a collection
FontFile.parseCollection(bytes);        // every font; one for a plain file
```

`bytes` is a `Uint8Array` (a Node `Buffer` works) or an `ArrayBuffer`. The
bytes are not copied, so don't change them while the font is in use.

Opening reads the table directory and nothing else. Each table is read the
first time something needs it, and each glyph is decoded the first time you
ask for it and then kept. A font with 65 000 glyphs opens instantly, and
drawing ten of them costs ten glyphs.

## Font information

```ts
font.info;
// {
// 	family: "JetBrains Mono", style: "Regular",
// 	fullName: "JetBrains Mono Regular", postScriptName: "JetBrainsMono-Regular",
// 	version: "Version 2.211", copyright: "…", designer: "…",
// 	manufacturer: "JetBrains", license: "…",
// 	weight: 400, width: 5, italic: false, monospace: true,
// 	variable: false, outlines: "truetype"
// }

font.metrics;
// {
// 	unitsPerEm: 1000, ascender: 1020, descender: -300, lineGap: 0,
// 	capHeight: 730, xHeight: 550, italicAngle: 0,
// 	underlinePosition: -155, underlineThickness: 50
// }

font.glyphCount;        // 1168
font.unitsPerEm;        // 1000
font.name(13);          // any name table entry, English preferred
font.codepoints();      // every character the font maps, ascending
font.tables;            // [ "GDEF", "GPOS", "GSUB", "OS/2", … ]
font.table("GSUB");     // raw bytes of a table, or null
```

`family` and `style` are the typographic names when the font has them, so
"JetBrains Mono ExtraBold" reports family "JetBrains Mono" and style
"ExtraBold". The ascender and descender come from `hhea`, or from `OS/2`'s
typographic metrics when the font asks for them.

## Glyphs

```ts
font.glyph("A");        // by character; null when the font lacks it
font.glyph(0x1F600);    // by code point
font.glyphAt(0);        // by glyph index: 0 is .notdef, the "missing" box
font.glyphIndex("A");   // the index, 0 when missing
font.has("ع");          // whether the font has the character
```

A glyph has:

| Property | Meaning |
| :-- | :-- |
| `id` | Its index in the font |
| `advance` | How far the pen moves after it, font units |
| `leftSideBearing` | Space before the ink, font units |
| `segments` | The outline: absolute `M`, `L`, `Q` (TrueType), `C` (CFF) and `Z` segments, font units, y up |
| `bounds` | Tight box around the ink, font units, or `null` for blank glyphs |
| `empty` | `true` for glyphs that draw nothing, like the space |

Outlines are exactly the font's: TrueType curves stay quadratic and CFF
curves stay cubic, so no precision is lost on the way to SVG.

### Drawing a glyph

`toSegments`, `toPathData` and `toSVG` scale and flip the outline for
drawing:

```ts
g.toSegments({ size: 64, x: 10, y: 80 });
// em scaled to 64 units, origin (left end of the baseline) at (10, 80),
// y down as in SVG

g.toSegments({ coordinates: "font" });  // keep font units, y up
g.toPathData({ size: 64, precision: 1 });
```

| Option | Default | Meaning |
| :-- | :-- | :-- |
| `size` | `unitsPerEm` | The em square is scaled to this many units: the font size |
| `x`, `y` | `0`, `0` | Where the glyph's origin lands |
| `coordinates` | `"svg"` | `"svg"` flips y downward; `"font"` keeps y up |
| `precision` | `2` | Decimals kept in path data |

`toSVG` makes a standalone document:

```ts
g.toSVG({ size: 64 });
// framed like a character of text: the advance wide, from the ascender
// to the descender

g.toSVG({ size: 64, fit: "bounds", fill: "#222" });
// cropped to the ink
```

## Variable fonts

A variable font holds a whole design space (every weight from Thin to
Black, say) in one file. `instance` opens the font at any point of it:

```ts
font.axes;
// [ { tag: "wght", name: "Weight", min: 100, default: 400, max: 900, hidden: false },
//   { tag: "wdth", name: "Width", min: 75, default: 100, max: 100, hidden: false } ]

font.namedInstances;
// [ { name: "Thin", postScriptName: "Roboto-Thin", location: { wght: 100, wdth: 100 } }, … ]

const bold = font.instance("Bold");                    // a named instance
const custom = font.instance({ wght: 650, wdth: 85 }); // any location
const wider = custom.instance({ wdth: 100 });          // keeps wght 650

custom.location;            // { wght: 650, wdth: 85 }
custom.glyph("R").toSVG();  // the R at that weight and width
```

An instance is a `FontFile` over the same bytes with its own glyph cache:
outlines, advances and metrics (`capHeight`, `xHeight`, the typographic
ascender and descender, underline) all follow the location. Values are
clamped to each axis's range, and axes you leave out keep the current
values.

Everything is interpolated exactly, without rounding, so a weight slider
animates smoothly: drawing the same glyph at 100 locations takes about
20 ms. `info.style` names the named instance at the location (`"Bold"`),
or is empty between them; `info.weight` is the `wght` value.

Supported: TrueType variations (`gvar`, including composite glyphs and
inferred deltas), CFF2 blends, `avar` axis mapping, `HVAR` advances (or the
phantom points when a font has no `HVAR`) and `MVAR` metrics.

## Text

`text` shapes a string and lays it out: characters become glyphs through
the font's substitutions (ligatures, contextual alternates, locale forms)
and are placed by its positioning (kerning, marks on their bases), as
HarfBuzz, the shaper browsers use, does for horizontal text.

Shaping is opt in, so apps that only draw glyphs (icons, outlines) don't
bundle it. Create a `Shaper` with the script plugins you need and open the
font with it:

```ts
import { FontFile, Shaper, arabic, hebrew } from "@gottheflag/font/reader";

const shaper = Shaper.create([ arabic, hebrew ]);   // once, for the whole app
const font = FontFile.parse(bytes, { shaper });

font.text("Hello مرحبا", { size: 32 });
shaper.text(font, "Hello", { size: 32 });          // the same, for any font
```

| Plugin | Scripts | Adds |
| :-- | :-- | :-- |
| none | Latin, Greek, Cyrillic, Armenian, Georgian, CJK, … | The default shaper: every GSUB and GPOS feature, normalization, wrapping |
| `arabic` | Arabic, Persian, Urdu, Syriac, N'Ko, Mandaic | Joining, Arabic feature stages, presentation-form fallback, kashidas, bidi |
| `hebrew` | Hebrew, Yiddish | Presentation forms for fonts without mark positioning, bidi |
| `allScripts` | all of the above | Both plugins |

Text in a script that needs a plugin the shaper doesn't have is still
drawn (letters unjoined, in logical order) and named in `text.unshaped`
(`[ "arab" ]`), so an app can tell. `font.text()` on a font opened without
a shaper throws. Instances (`font.instance(…)`) and collections
(`parseCollection(bytes, { shaper })`) keep the shaper.

```ts
const text = font.text("Hello => world", { size: 32 });

text.toSVG();                   // the whole text as one <svg>
text.toPathData();              // one d attribute
Path.from(text.toSegments());   // one editable etch path
text.width;                     // advance of the longest line
text.glyphs;
// [ { glyph, cluster: 0, line: 0, x: 0, y: 0, advance: 19.2 }, … ]
```

In JetBrains Mono, `=>` above becomes the arrow ligature, exactly as in an
editor.

| Option | Default | Meaning |
| :-- | :-- | :-- |
| `size`, `x`, `y`, `coordinates`, `precision` | as for glyphs | Font size, where the first baseline starts, axis direction, decimals |
| `features` | the defaults | `{ liga: false }`, `{ ss01: true }`, `{ salt: 2 }`, `{ smcp: true, kern: false }` |
| `script` | from the text | OpenType script tag: `"latn"`, `"cyrl"`, `"grek"`, … |
| `language` | the font's default | OpenType language tag for local forms: `"TRK"`, `"NLD"`, `"ROM"`, … |
| `lineHeight` | ascender − descender + line gap | Distance between baselines |

On by default, as in HarfBuzz: `ccmp`, `locl`, `rlig`, `calt`, `clig`,
`liga`, `rclt`, the direction features, `rvrn` for variable fonts, then
`kern`, `mark`, `mkmk`, `curs`, `dist`. Fonts with only a legacy `kern`
table are kerned from it.

Each glyph's `cluster` is the UTF-16 index of the first character it
shows, so `text.slice(cluster)` maps glyphs back to the text (a ligature
covers several characters; a base and its marks share one cluster).
Lines break at line feeds, and to a `width` when given (below).

Characters are normalized for the font like HarfBuzz does: a base and its
combining marks become the composed character when the font has it (`n` +
U+0303 → `ñ`), characters the font lacks are decomposed when it has their
parts, and marks are put in canonical order. This uses the platform's
Unicode data, so no tables are bundled.

Variable fonts shape at their location: `font.instance({ wght: 700 })
.text(…)` uses that weight's advances, kerning and feature variations.

Shaping 1 000 characters takes about 2 to 5 ms once the font is warm (JetBrains
Mono with its hundreds of contextual lookups included).

### Right to left and mixed text

With the `arabic` and `hebrew` plugins, Arabic, Persian, Urdu and Hebrew
are shaped too:

```ts
font.text("بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", { size: 48 }).toSVG();
font.text("مرحبا Hello (123) عالم");   // mixed directions
font.text("abc", { direction: "rtl" });  // force a paragraph direction
```

- **Joining.** Letters take their isolated, initial, medial or final form
  from their neighbours (`isol`, `init`, `medi`, `fina`), joining across
  marks and tatweel and stopping at ZWNJ; lam-alef and other required ligatures (`rlig`) follow, each
  feature in its own stage as in HarfBuzz.
- **Marks.** Harakat attach to their letter and to each other (`mark`,
  `mkmk`), also on ligatures, and are ordered the way fonts expect (shadda
  before the vowel, Hebrew points in SBL order). Letters join cursively
  where the font says so (`curs`).
- **Bidi.** Each line is split into runs by the Unicode Bidirectional
  Algorithm (numbers, brackets, neutrals, trailing spaces) and the runs
  are shown in visual order; brackets in right-to-left runs are mirrored.
  `direction` (`"auto"`, `"ltr"`, `"rtl"`) sets the paragraph direction;
  `"auto"` takes it from the first letter.
- **Old fonts.** Fonts without positional features but with Unicode's
  Arabic presentation forms get them through the `cmap`, lam-alef
  included; Hebrew fonts without mark positioning get Hebrew presentation
  forms (שׁ, בּ, וֹ…).

Glyphs come back in visual order (left to right), each with the `cluster`
of the character it shows, so selection and cursor movement can map back
to the text.

### Wrapping, alignment and justification

```ts
font.text(paragraph, { size: 16, width: 320 });                    // wrap
font.text(paragraph, { size: 16, width: 320, align: "center" });
font.text(arabic, { size: 18, width: 320, align: "justify" });     // kashidas
```

- **Wrapping.** With `width`, each paragraph is broken greedily: every
  line takes as much as fits. Lines break after spaces (never before
  closing punctuation), after hyphens and dashes between letters, after
  zero-width spaces, between ideographs and kana (CJK punctuation rules
  kept), and at word boundaries in Thai, Lao, Khmer and Myanmar
  (`Intl.Segmenter`). No-break spaces glue words. A word wider than the
  line is broken between clusters. Widths are estimated from the
  paragraph shaped whole, then each line is shaped on its own, so
  kerning, ligatures and Arabic joining at the new edges are right, and a
  line that comes out too wide moves back one break.
- **Bidi.** Levels are resolved for the paragraph, then each line is
  reordered on its own, with its trailing spaces at the paragraph level.
- **Alignment.** `align` is `"start"` (default), `"end"`, `"left"`,
  `"right"`, `"center"` or `"justify"`; start and end follow each
  paragraph's direction. Trailing spaces don't count: they hang outside
  the line. Without `width`, lines align to the widest one.
- **Justification.** Every line but a paragraph's last is stretched to the
  width. Arabic-script lines get kashidas (tatweels) first, one place per
  word, best place first: after seen and sad, before a final ta marbuta,
  ha, dal or ra, before any final letter, else the last connection, never
  inside lam-alef, up to three per place. Each line is reshaped with its
  kashidas, so letters keep joining correctly. Whatever is left widens the
  spaces. `kashida: false` uses spaces only.

`text.width` is the `width` you gave, or the widest line; `text.lines` is
the number of lines after wrapping.

Wrapping and justifying 1 000 characters takes about 12 ms.

### What `text` doesn't do yet

- Plugins for Indic and Southeast Asian scripts with their own shaping
  models (Devanagari, Bengali, Tamil, Thai, Khmer, Myanmar, …), Mongolian,
  and Syriac's extra final and medial forms (`fin2`, `fin3`, `med2`).
  Without a plugin, Indic text is listed in `text.unshaped`.
- Explicit bidi controls (U+202A–U+202E, U+2066–U+2069): their content
  takes the paragraph's direction.
- In presentation-form fallback, only lam-alef ligates; HarfBuzz also
  builds the other ligatures Unicode lists (lam-meem and the like).
- Marks in fonts without GPOS mark positioning stay where the font draws
  them (HarfBuzz guesses a position from the glyph's bounds).
- Vertical text, hyphenation (soft hyphens are break points, but no
  hyphen is drawn), and optimal (Knuth–Plass) line breaking.

## WOFF and WOFF2

WOFF and WOFF2 are compressed wrappers around a TrueType or OpenType font.
Unwrap them first, then parse the result:

```ts
import { brotliDecompressSync, inflateSync } from "node:zlib";
import { FontFile, decodeWOFF, decodeWOFF2 } from "@gottheflag/font/reader";

const woff = FontFile.parse(decodeWOFF(bytes, inflateSync));
const woff2 = FontFile.parse(decodeWOFF2(bytes, brotliDecompressSync));
```

The reader brings no decompressor of its own, so it stays small and runs
anywhere; you pass the one your platform has. An asynchronous decompressor
makes the decoder return a promise. In browsers:

```ts
const inflate = async (data: Uint8Array) => new Uint8Array(
	await new Response(new Blob([ data ]).stream()
		.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()
);

const font = FontFile.parse(await decodeWOFF(bytes, inflate));
```

Brotli streams (`"brotli"`) are newer in browsers; where they're missing,
use a Brotli library. WOFF2's transformed `glyf`, `loca` and `hmtx` tables
are rebuilt, and WOFF2 collections come back as `.ttc` data. The result is a
valid font file you can also save.

Passing WOFF or WOFF2 data straight to `FontFile.parse` throws an error that
names the right decoder.

## Size

The reader has no dependencies and doesn't import etch or Node at run time.
Bundled and minified, you pay for what you import:

| Import | Minified | Gzipped |
| :-- | --: | --: |
| `FontFile` (TrueType, CFF, CFF2, variable fonts, glyphs, SVG) | 36 KB | 13 KB |
| + `Shaper` (GSUB, GPOS, normalization, wrapping, justification) | 65 KB | 24 KB |
| + `arabic` | 75 KB | 28 KB |
| + `allScripts` | 76 KB | 29 KB |

`decodeWOFF` adds about 2 KB and `decodeWOFF2` about 10 KB, and only when
you import them.

## Accuracy

Outlines, metrics, bounds, character maps and names are checked against
fontTools, the reference Python font library, on 396 fonts: every
TrueType, CFF, CID-keyed CFF and collection font of a Linux system plus web
fonts, 583 139 glyphs in all, with no differences. CFF2 is checked on fonts
converted and built with fontTools, including a variable one. WOFF and WOFF2
are checked on 213 files compressed by fontTools (with the `glyf`, `loca`
and `hmtx` transforms), 78 web fonts found on the system, and WOFF2
collections; every one decodes to the same glyphs as its source.

Variable fonts are checked the same way on 17 fonts (Roboto, Open Sans,
DM Sans, Montserrat, Source Sans 3 and others, with one or two axes,
`avar` and `MVAR`, plus a CFF2 font) at 302 locations: named instances,
axis ends, midpoints and random points, 121 907 glyphs. Outlines and
advances match to 10⁻¹² font units, also on copies without `HVAR` where
advances come from phantom points. The reference rounds normalized
coordinates to 2.14 as the specification asks.

Text shaping is checked against HarfBuzz 8.3 on the same 396 fonts plus
instances of the variable ones: 16 048 strings (English pangrams, kerning
pairs, ligatures, coding ligatures, digits and currency, accented Latin,
Greek, Cyrillic, combining marks) with feature changes (`-liga`, `-kern`,
`smcp`, `onum`, `tnum`, `ss01`, `case`, `-calt`, `salt`, `dlig`). Glyphs,
clusters, advances and offsets match in 16 032 of them (99.9 %). The other
16 are fonts without mark positioning, where HarfBuzz guesses mark
placement. At variable instances HarfBuzz rounds each advance and offset to
whole units while the reader keeps them exact, so they differ by under one
unit.

Right-to-left shaping is checked against HarfBuzz on the 39 system fonts
with Arabic or Hebrew (DejaVu, FreeFont, Liberation, Cardo, Open Sans):
647 strings (sentences, harakat with shadda, the basmala with superscript
alef, Persian with ZWNJ, Urdu letters, tatweel, lam-alef with hamza and
madda, Arabic punctuation and brackets, pointed Hebrew), all identical.
Two fonts with degenerate maps (Last Resort, which draws a whole block
with one glyph, and GNU Unifont) differ in fallback ligatures. Bidi levels
are checked against GNU FriBidi on 3 011 mixed strings (Arabic, Hebrew,
Latin, European and Arabic digits, signs, brackets, tabs), all identical.

One deliberate difference: when a glyph's left side bearing in `hmtx`
disagrees with its `xMin`, the outline is shifted to agree, as FreeType and
HarfBuzz do. fontTools does this for simple glyphs but not for composites;
the reader does it for both.

## Not yet

- Color glyphs (`COLR`, `SVG `, bitmap tables) and vertical metrics.
