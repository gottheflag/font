/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Glyph } from "../glyph/glyph.js";
import type { GlyphInfo } from "../layout/types.js";
import type {
	BidiAlgorithm,
	ScriptPlugin,
	ShapingFont
} from "../layout/shaper/types.js";
import type { FontMetrics } from "../types.js";

/** What laying out text needs from the font. */
export interface TextFont {
	shaping: ShapingFont;
	metrics: FontMetrics;
	glyphAt(id: number): Glyph;
}

/** The script plugins of a shaper, looked up for layout. */
export interface TextScripts {
	/** The plugin for an OpenType script tag. */
	pluginFor(script: string): ScriptPlugin | undefined;
	/** The bidi algorithm, when a plugin brings one. */
	bidi: BidiAlgorithm | undefined;
	/** Plugins that compose presentation forms during normalization. */
	composers: readonly ScriptPlugin[];
	/** Kashida places of a line, when a plugin gives them. */
	kashidas: ((codes: readonly number[]) => number[]) | undefined;
}

/** How the text was laid out, for drawing it. */
export interface TextFrame {
	/** Em size in output units. */
	size: number;
	coordinates: "svg" | "font";
	x: number;
	y: number;
	/** Line count. */
	lines: number;
	lineHeight: number;
	/** Ascender and descender in output units (descender negative). */
	ascender: number;
	descender: number;
	precision: number;
	/** Scripts in the text that needed a plugin the shaper doesn't have. */
	unshaped: readonly string[];
}

/** A run of one script and one bidi level. */
export interface Run {
	codes: [ number, number ][];
	level: number;
	/** OpenType script tag. */
	script: string;
}

/** Measures `[ start, end )` of a paragraph, trailing spaces excluded. */
export type Measure = (start: number, end: number) => number;

/** A shaped line ready to place. */
export interface Line {
	/** The line's characters with their UTF-16 offsets. */
	codes: [ number, number ][];
	glyphs: GlyphInfo[];
	/** Clusters of the line's trailing spaces, left out of its width. */
	trailing: Set<number>;
	/** Last line of its paragraph (not justified). */
	last: boolean;
	level: number;
}
