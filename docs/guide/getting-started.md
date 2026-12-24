# Getting started

```sh
pnpm add @gottheflag/font
```

## Build files

```ts
import { Font } from "@gottheflag/font";
import { Local } from "@gottheflag/font/sources";
import { TTF, WOFF, WOFF2 } from "@gottheflag/font/formats";
import { CSS, HTML, Manifest } from "@gottheflag/font/assets";

const result = await new Font("my-icons", {
	height: 1000, // units per em
	descent: 150 // ascent defaults to height - descent
})
	.metadata({
		name: "My Icons",
		version: 1.0,
		copyright: "Copyright 2026 Example Inc.",
		vendor: "EXMP"
	})
	.source(Local, { in: "./icons" })
	.format(WOFF2, { out: "fonts" })
	.format(WOFF, { out: "fonts" })
	.format(TTF, { out: "fonts" })
	.asset(CSS, { prefix: "mi-" })
	.asset(HTML, { name: "index", prefix: "mi-" })
	.asset(Manifest)
	.build({ out: "./dist", clean: true });

console.log(`${result.glyphs.length} glyphs`, result.files);

for (const { glyph, message } of result.warnings) {
	console.warn(`${glyph}: ${message}`);
}
```

This writes:

```
dist/
├── fonts/my-icons.woff2
├── fonts/my-icons.woff
├── fonts/my-icons.ttf
├── my-icons.css      @font-face + .mi-<name>::before rules
├── index.html        searchable preview
└── my-icons.json     { "name": "my-icons", "codepoints": { "<name>": 57344, … } }
```

```html
<link rel="stylesheet" href="dist/my-icons.css">
<i class="mi-home"></i>
```

`build` returns the glyphs, the assigned code points, every file written
and the warnings (stroke-only shapes, unsupported elements, malformed
attributes), one per glyph and problem.

## Compile in memory

`compile()` runs the same pipeline without writing anything, for servers,
bundler plugins and tests:

```ts
import { Font } from "@gottheflag/font";
import { Inline } from "@gottheflag/font/sources";
import { encodeWOFF2 } from "@gottheflag/font/formats";

const { sfnt, codepoints } = await new Font("dots", { height: 1000 })
	.source(Inline, {
		glyphs: [
			{
				name: "dot",
				codepoint: 0xE000,
				svg: "<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"6\"/></svg>"
			}
		]
	})
	.compile();

const ttf = sfnt.data; // Uint8Array
const woff2 = encodeWOFF2(sfnt); // Uint8Array
```

## Reproducible builds

The `head` table stores a creation time. Set `SOURCE_DATE_EPOCH` (seconds
since 1970) and the same input always gives the same bytes.
