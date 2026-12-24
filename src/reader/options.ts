/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Shaper } from "./shaper/shaper.js";

/** Options for `FontFile.parse`. */
export interface ParseOptions {
	/**
	 * Which font of a collection (`.ttc`, `.otc`) to open. Ignored for single
	 * fonts.
	 *
	 * @defaultValue `0`
	 */
	index?: number;
	/**
	 * The shaper {@link FontFile.text} uses, from `Shaper.create()`. Kept by
	 * {@link FontFile.instance}. Without one, `text()` throws; the rest of the
	 * font works, and the shaping code isn't bundled.
	 */
	shaper?: Shaper;
}

/** Options for a glyph's segments and path data. */
export interface OutlineOptions {
	/**
	 * Font size: the em square is scaled to this many units.
	 *
	 * @defaultValue the font's `unitsPerEm` (no scaling)
	 */
	size?: number;
	/**
	 * Where the glyph's origin (left end of the baseline) lands.
	 *
	 * @defaultValue `0`
	 */
	x?: number;
	/** @defaultValue `0` */
	y?: number;
	/**
	 * `"svg"` flips the y axis so y grows downward, as in SVG and on screens.
	 * `"font"` keeps font coordinates, y up.
	 *
	 * @defaultValue `"svg"`
	 */
	coordinates?: "svg" | "font";
	/**
	 * Decimals kept in path data.
	 *
	 * @defaultValue `2`
	 */
	precision?: number;
}

/** Options for a glyph's standalone SVG document. */
export interface SVGOptions {
	/**
	 * Font size: the em square is scaled to this many units.
	 *
	 * @defaultValue the font's `unitsPerEm` (no scaling)
	 */
	size?: number;
	/**
	 * `"advance"` frames the glyph like a character of text: its advance wide,
	 * from the ascender to the descender. `"bounds"` crops to the ink.
	 *
	 * @defaultValue `"advance"`
	 */
	fit?: "advance" | "bounds";
	/**
	 * Fill of the path.
	 *
	 * @defaultValue `"currentColor"`
	 */
	fill?: string;
	/**
	 * Decimals kept in path data.
	 *
	 * @defaultValue `2`
	 */
	precision?: number;
}

/** Options for `FontFile.text`. */
export interface TextOptions extends OutlineOptions {
	/**
	 * OpenType features to turn on (`true` or a value, like `{ ss01: true }` or
	 * `{ salt: 2 }`) or off (`{ liga: false, kern: false }`). On by default:
	 * `ccmp`, `locl`, `rlig`, `calt`, `clig`, `liga`, `rclt`, `mark`, `mkmk`,
	 * `curs`, `dist`, `kern` and the direction features.
	 */
	features?: Record<string, boolean | number>;
	/**
	 * OpenType script tag (`"latn"`, `"cyrl"`, …).
	 *
	 * @defaultValue the script of the first letter of each line
	 */
	script?: string;
	/**
	 * OpenType language tag (`"TRK"`, `"NLD"`, `"ARA"`, …; padded to four
	 * characters) for language-specific forms.
	 *
	 * @defaultValue the font's default for the script
	 */
	language?: string;
	/**
	 * Base direction of each line. `"auto"` takes it from the line's first
	 * letter (Arabic or Hebrew: right to left).
	 *
	 * @defaultValue `"auto"`
	 */
	direction?: "auto" | "ltr" | "rtl";
	/**
	 * Wrap lines to this width, in output units. Lines break at spaces,
	 * hyphens, between ideographs and at Thai, Lao, Khmer and Myanmar word
	 * boundaries; a word wider than the line is broken between clusters.
	 *
	 * @defaultValue no wrapping: lines break only at line feeds
	 */
	width?: number;
	/**
	 * Horizontal alignment of each line inside `width` (or the widest line).
	 * `"start"` and `"end"` follow each paragraph's direction. `"justify"`
	 * stretches every line but a paragraph's last.
	 *
	 * @defaultValue `"start"`
	 */
	align?: "start" | "end" | "left" | "right" | "center" | "justify";
	/**
	 * Justify Arabic-script lines with kashidas (tatweels) before widening
	 * spaces, when the font has a tatweel.
	 *
	 * @defaultValue `true`
	 */
	kashida?: boolean;
	/**
	 * Distance between baselines, in output units.
	 *
	 * @defaultValue the font's ascender − descender + line gap, scaled
	 */
	lineHeight?: number;
}
