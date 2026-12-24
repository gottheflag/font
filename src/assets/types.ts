/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/** A font file reference as seen from the asset's location. */
export interface TemplateSource {
	/**
	 * Relative URL from the asset file to the font file (always starts with
	 * `./` or `../`).
	 */
	url: string;
	/** CSS `format()` hint. */
	format: string;
}

/** A glyph entry for templates. */
export interface TemplateGlyph {
	name: string;
	/** `name` escaped for use as a CSS class selector. */
	className: string;
	codepoint: number;
	/** Code point in lowercase hex, at least 4 digits (e.g. `"e001"`). */
	hex: string;
}

/** Data passed to asset templates. */
export interface TemplateData {
	/** CSS `font-family` name (the font name). */
	fontFamily: string;
	prefix: string;
	tag: string;
	selector?: string;
	/** Font files, best format first (woff2, woff, ttf, others). */
	sources: TemplateSource[];
	/** Glyphs sorted by name. */
	glyphs: TemplateGlyph[];
}
