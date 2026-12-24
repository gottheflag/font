/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Font } from "./font/font.js";
import type { BuildOptions, Metadata, ResolvedFontOptions } from "./options.js";
import type { Format } from "./core/format.js";
import type { SFNTFont } from "./sfnt/types.js";

/** An inclusive range of Unicode code points. */
export interface CodepointRange {
	start: number;
	end: number;
}

/** Glyph name → assigned code point. */
export type Codepoints = Record<string, number>;

/** A glyph as produced by a source, before it is converted to font outlines. */
export interface Glyph {
	/** Unique glyph name (used for CSS class names and the codepoint map). */
	name: string;
	/** Raw SVG markup. */
	svg: string;
	/**
	 * Fixed code point for this glyph. Glyphs without one are assigned the next
	 * free code point from {@link FontOptions.codepoints}.
	 */
	codepoint?: number;
	/** Advance width in font units. Defaults to the scaled viewBox width. */
	advanceWidth?: number;
}

/** A point of a TrueType outline, in font units (Y-up). */
export interface TTPoint {
	x: number;
	y: number;
	onCurve: boolean;
}

/** A closed TrueType contour (quadratic, implicitly closed). */
export type TTContour = TTPoint[];

/** A glyph converted to TrueType outlines. */
export interface TTGlyph {
	name: string;
	contours: TTContour[];
	advanceWidth: number;
	leftSideBearing: number;
	xMin: number;
	yMin: number;
	xMax: number;
	yMax: number;
}

/** A non-fatal problem found while converting a glyph. */
export interface GlyphWarning {
	glyph: string;
	message: string;
}

/**
 * Shared build state passed to sources, formats and assets.
 */
export interface Context {
	font: Font;
	options: ResolvedFontOptions;
	/** Glyphs loaded from all sources, in glyph-ID order (GID = index + 1). */
	glyphs: Glyph[];
	/** TrueType outlines, parallel to {@link Context.glyphs}. */
	ttGlyphs: TTGlyph[];
	codepoints: Codepoints;
	metadata: Metadata;
	/** Formats written so far (assets use them to reference font files). */
	formats: Format[];
	build: BuildOptions;
	warnings: GlyphWarning[];
	/** The compiled TrueType font, available to formats and assets. */
	compiled?: SFNTFont;
}

/** Result of {@link Font.compile}. */
export interface CompileResult {
	/** The TrueType font (`sfnt.data` is the `.ttf` file). */
	sfnt: SFNTFont;
	glyphs: Glyph[];
	codepoints: Codepoints;
	warnings: GlyphWarning[];
}

/** Result of {@link Font.build}. */
export interface Result {
	font: Font;
	glyphs: Glyph[];
	codepoints: Codepoints;
	/** Paths of every file written. */
	files: string[];
	warnings: GlyphWarning[];
}
