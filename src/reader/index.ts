/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Read fonts: TrueType, OpenType (CFF and CFF2) and collections, with WOFF and
 * WOFF2 unwrapped by `decodeWOFF` and `decodeWOFF2`, and variable fonts at any
 * location. Glyphs come out as SVG path data or etch segments.
 *
 * @packageDocumentation
 */

export { FontFile } from "./font-file.js";
export { Glyph } from "./glyph/glyph.js";
export { ShapedText } from "./text/shaped-text.js";
export { Shaper } from "./shaper/index.js";
export { arabic, hebrew, allScripts } from "./scripts/index.js";
export type {
	ScriptPlugin,
	BidiAlgorithm
} from "./layout/shaper/types.js";
export type {
	OutlineOptions,
	ParseOptions,
	SVGOptions,
	TextOptions
} from "./options.js";
export type {
	FontBytes,
	FontInfo,
	FontMetrics,
	Location,
	NamedInstance,
	OutlineFormat,
	PositionedGlyph,
	VariationAxis
} from "./types.js";
export type { Bounds } from "./outline/types.js";
export { decodeWOFF } from "./woff/decode-woff.js";
export { decodeWOFF2 } from "./woff2/decode-woff2.js";
export type { Decompress } from "./woff/types.js";
