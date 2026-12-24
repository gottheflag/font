# Development

```sh
pnpm install
pnpm check   # typecheck + tests + build
```

`@gottheflag/etch` is a regular dependency; to work against an unreleased
etch checkout, link it (`pnpm link ../etch`) instead of editing
`package.json`.

## Tests

`pnpm test` runs `node:test` suites that build fonts from the SVGs in
`tests/fixtures/` and read the binary back: table checksums, `cmap`
lookups, outlines against the SVG, WOFF and WOFF2 round trips.

The reader's suite opens the hand-made fonts in `tests/fixtures/reader/`
(TrueType composites and implied points, CFF subroutines, hints, flex and
`seac`, a collection, WOFF, WOFF2 with transformed tables) and compares
them with `expected.json`, fontTools' view of the same fonts. Both are made
by `tests/fixtures/reader/make.py` (fontTools, plus `brotli` for WOFF2).

Changes to the reader should also be checked on real fonts: draw every
glyph of a large collection (system fonts, web fonts) with the reader and
with fontTools and compare segments, metrics, bounds, `cmap` and names.

Changes to the outline code should also leave a real icon set unchanged:
build it before and after (with a fixed `SOURCE_DATE_EPOCH`) and compare
the glyph coordinates, for example with fontTools.

## Code style

As in etch: the folder layout described in
[architecture](./architecture.md#source-layout); JSDoc on every exported
symbol; one declaration per `const` / `let`, braces on every body, one
statement per line, blank lines around blocks and before `return`, lists
one item per line past 80 columns; tabs, spaces inside brackets, double
quotes, no trailing commas.

## Releasing

1. Bump `version` in `package.json` and add a section to `CHANGELOG.md`.
2. Publish a GitHub release tagged `v<version>` (for example `v0.1.0`).
3. The **Publish** workflow checks that the tag matches `package.json`,
   runs `pnpm check` and publishes to npm with provenance (pre-releases go
   to the `next` tag). It needs an `NPM_TOKEN` repository secret.

This package depends on `@gottheflag/etch`, so publish etch first.
