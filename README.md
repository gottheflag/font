# Font

**Icon fonts from a folder of SVGs, and any font back to SVG.**
`@gottheflag/font` turns SVG icons into TTF, WOFF and WOFF2 fonts with a
ready CSS stylesheet, a searchable HTML preview and a JSON code point map,
and reads TrueType, OpenType and web fonts back into exact glyph outlines.
No native dependencies.

```ts
import { Font } from "@gottheflag/font";
import { Local } from "@gottheflag/font/sources";
import { WOFF2 } from "@gottheflag/font/formats";
import { CSS, HTML } from "@gottheflag/font/assets";

await new Font("my-icons", { height: 1000, descent: 150 })
	.source(Local, { in: "./icons" })
	.format(WOFF2, { out: "fonts" })
	.asset(CSS, { prefix: "mi-" })
	.asset(HTML, { name: "index", prefix: "mi-" })
	.build({ out: "./dist", clean: true });
```

```html
<link rel="stylesheet" href="dist/my-icons.css">
<i class="mi-home"></i>
```

## Why font

- **Looks exactly like the SVG.** Curves become TrueType quadratics within
  half a font unit, and every element keeps its own fill: `evenodd` holes,
  overlapping shapes, transforms and inline styles come out as drawn.
- **Real-world SVGs.** Paths, basic shapes, nested groups with
  `transform`, inline `style`; unpainted shapes are skipped, and anything
  that cannot be converted is reported, not silently dropped.
- **Stable code points.** Sorted file order or a fixed code point per glyph,
  across the Private Use Area and beyond the BMP.
- **Reproducible and dependency-free.** TTF, WOFF and WOFF2 written from
  scratch (Brotli from Node), byte-identical builds with
  `SOURCE_DATE_EPOCH`.
- **Extensible.** Your own sources, formats and assets plug into the same
  pipeline.
- **Reads fonts too.** Open a TTF, OTF, collection, WOFF or WOFF2 and take
  any glyph as SVG or an editable etch path, exactly as the font draws it.
  Variable fonts at any weight or width, and text shaped like HarfBuzz:
  ligatures, kerning, marks, Arabic joining, mixed right-to-left text,
  wrapping and justification with kashidas.
  Lazy and small: a 65 000 glyph font opens instantly; drawing glyphs
  bundles about 36 KB, shaping is opt in (`Shaper`, script plugins).

```ts
import { FontFile, Shaper, arabic } from "@gottheflag/font/reader";

const shaper = Shaper.create([ arabic ]);
const font = FontFile.parse(await readFile("JetBrainsMono-Regular.ttf"), { shaper });

font.glyph("A")?.toSVG({ size: 64 });
font.instance({ wght: 700 }).text("Hello => world", { size: 32 }).toSVG();
```

## What's inside

| Entry | Contents |
| :-- | :-- |
| `@gottheflag/font` | The `Font` builder, options and result types |
| [`/sources`](./docs/guide/sources-formats-assets.md#sources) | `Local` (a folder of SVGs), `Inline` (SVG in code) |
| [`/formats`](./docs/guide/sources-formats-assets.md#formats) | `TTF`, `WOFF`, `WOFF2`, and in-memory encoders |
| [`/assets`](./docs/guide/sources-formats-assets.md#assets) | `CSS`, `HTML` preview, JSON `Manifest`, template helpers |
| [`/core`](./docs/guide/extending.md) | Base classes for your own sources, formats and assets |
| [`/reader`](./docs/guide/reader.md) | `FontFile` (read TTF, OTF, collections; variable instances), `Shaper` and the `arabic` and `hebrew` script plugins (text), `decodeWOFF`, `decodeWOFF2` |

## Install

```sh
pnpm add @gottheflag/font
```

Requires Node.js 22 or later. Start with the
[getting started guide](./docs/guide/getting-started.md) or browse the
[documentation](./docs/README.md).

## License

[Apache-2.0](./LICENSE) © Got The Flag (GTF)
