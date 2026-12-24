/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Build icon fonts from SVG: the `Font` builder, its options and the types
 * passed to sources, formats and assets. Sources, formats and assets live in
 * their own entry points (`./sources`, `./formats`, `./assets`), the
 * extension base classes and the compiler in `./core`.
 */

export { Font } from "./font/font.js";
export { PRIVATE_USE_AREA } from "./font/codepoints.js";
export type {
	AssetOptions,
	BuildOptions,
	FontOptions,
	FormatOptions,
	Metadata,
	ResolvedFontOptions
} from "./options.js";
export type {
	CodepointRange,
	Codepoints,
	CompileResult,
	Context,
	Glyph,
	GlyphWarning,
	Result,
	TTContour,
	TTGlyph,
	TTPoint
} from "./types.js";
