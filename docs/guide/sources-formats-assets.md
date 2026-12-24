# Sources, formats and assets

## Sources

From `@gottheflag/font/sources`.

- **`Local`**: `{ in: string; recursive?: boolean; max?: number }`. Loads
  `*.svg` files in sorted path order; the glyph name is the file name
  without extension. Glyph names must be unique.
- **`Inline`**: `{ glyphs: Glyph[] }` where `Glyph` is
  `{ name, svg, codepoint?, advanceWidth? }`.

## Formats

From `@gottheflag/font/formats`.

- **`TTF`**, **`WOFF`**, **`WOFF2`**: format classes for `.format()`. The
  font is compiled once and every format wraps the same bytes.
- **`encodeWOFF(sfnt)`**, **`encodeWOFF2(sfnt)`**: wrap a compiled font in
  memory. WOFF2 uses the null transform for every table (spec-compliant;
  the optional glyf transform is not applied).

## Assets

From `@gottheflag/font/assets`.

- **`CSS`**: `{ prefix?: string; tag?: string; selector?: string; template?: (data) => string }`.
  Default output: `@font-face` (best format first, `font-display: block`), a
  base rule on `<tag>[class^=prefix]` / `[class*=" prefix"]` (or on
  `selector`), and `<tag>.<prefix><name>::before { content: "\e000" }` per
  glyph.
- **`HTML`**: `{ prefix?; tag?; title?; template? }`. A self-contained,
  searchable preview page; click a name to copy its HTML snippet.
- **`Manifest`**: JSON `{ name, codepoints }`, handy for pinning code points
  or generating typed icon components.
- **`renderCSS(data)`**, **`renderHTML(data)`**, **`cssIdentifier(name)`**
  and **`TemplateData`**: building blocks for custom templates.

```ts
.asset(CSS, {
	template: data => data.glyphs
		.map(g => `.${data.prefix}${g.className}::before { content: "\\${g.hex}"; }`)
		.join("\n")
})
```
