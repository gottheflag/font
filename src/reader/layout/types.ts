/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/** How a glyph is attached to an earlier one by GPOS. */
export const enum Attach {
	None = 0,
	Mark = 1,
	Cursive = 2
}

/** One glyph in the shaping buffer. */
export interface GlyphInfo {
	glyph: number;
	/** Index of the source character (UTF-16) this glyph comes from. */
	cluster: number;
	/** The source code point (of the first character, for ligatures). */
	codepoint: number;
	/** Features enabled on this glyph, as bits. */
	mask: number;
	/** GDEF class (1–4) in the low byte, mark attachment class above. */
	props: number;
	/** Ligature this glyph belongs to (1-based id), 0 for none. */
	ligId: number;
	/** For marks: the 1-based ligature component they follow; for
	 * ligatures: their component count. */
	ligComp: number;
	xAdvance: number;
	yAdvance: number;
	xOffset: number;
	yOffset: number;
	attach: Attach;
	/** Index of the glyph this one is attached to, or -1. */
	parent: number;
}

/** What lookups need from the font and the shaping run. */
export interface LayoutContext {
	view: DataView;
	buffer: GlyphInfo[];
	/** Writing direction of the run. */
	rtl: boolean;
	/** Whether a glyph passes the lookup's flags (not skipped). */
	accepts(info: GlyphInfo, flag: number, markSet: number): boolean;
	/**
	 * Properties of a substituted glyph: from GDEF when the font has glyph
	 * classes, else `fallback`.
	 */
	props(glyph: number, fallback: number): number;
	/** A fresh ligature id. */
	nextLigature(): number;
	/** Delta of a VariationIndex device table, 0 when not variable. */
	variationDelta(outer: number, inner: number): number;
	/** Apply lookup `index` at buffer position `at` (nested lookups). */
	applyNested(index: number, at: number): boolean;
}
