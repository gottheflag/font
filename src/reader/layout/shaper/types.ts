/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Coordinates } from "../../variation/types.js";
import type { GDEF } from "../common/gdef.js";
import type { LayoutTable } from "../common/layout-table.js";
import type { LayoutContext } from "../types.js";

/** What shaping needs from a font (at its location). */
export interface ShapingFont {
	glyphIndex(code: number): number;
	/** Advance width of a glyph in font units. */
	advance(glyph: number): number;
	gsub: LayoutTable | null;
	gpos: LayoutTable | null;
	gdef: GDEF;
	/** The legacy `kern` table. */
	kern: DataView | null;
	coordinates: Coordinates;
	/** Glyph of the space character, 0 when missing. */
	space: number;
}

/** Shaping settings for one run of text. */
export interface ShapingPlan {
	/** OpenType script tag, like `"latn"`. */
	script: string;
	/** OpenType language tag, like `"TRK "`, or `null` for the default. */
	language: string | null;
	rtl: boolean;
	/** Feature overrides: `true`/`false` turns one on or off, a number sets
	 * its value. */
	features: Readonly<Record<string, boolean | number>>;
	/** The script plugin for the run's script, when the shaper has one. */
	plugin?: ScriptPlugin;
	/** Mirrors a character for right-to-left runs (from the bidi plugin). */
	mirror?: (code: number) => number;
}

/**
 * The Unicode Bidirectional Algorithm, as far as text layout needs it. Given by
 * the right-to-left script plugins.
 */
export interface BidiAlgorithm {
	/**
	 * The paragraph level of text: 0 left to right, 1 right to left (P2, P3).
	 */
	paragraphLevel(codes: readonly number[]): number;
	/** The embedding level of each character (UAX #9 up to L1). */
	embeddingLevels(codes: readonly number[], level: number): number[];
	/** The mirrored character of `code`, or -1. */
	mirrorOf(code: number): number;
}

/**
 * Shaping for scripts the default shaper can't do: their GSUB feature order,
 * positional forms, fallbacks and justification. The default shaper (used for
 * every script without a plugin) handles scripts whose characters map to glyphs
 * one by one, such as Latin, Greek, Cyrillic and CJK.
 *
 * Plugins are made by this package (`arabic`, `hebrew`); the interface may
 * change between minor versions.
 */
export interface ScriptPlugin {
	/** Name, for messages, such as `"arabic"`. */
	readonly name: string;
	/** OpenType script tags the plugin shapes, such as `"arab"`. */
	readonly scripts: readonly string[];
	/** Right-to-left support, for plugins of right-to-left scripts. */
	readonly bidi?: BidiAlgorithm;
	/**
	 * Positional features, in order. Each glyph gets at most one, chosen by
	 * {@link ScriptPlugin.formsOf}.
	 */
	readonly forms?: readonly string[];
	/** The GSUB stages: feature tags per stage, run to completion in order. */
	stages?(direction: readonly string[]): string[][];
	/** The positional form of each character: an index into `forms`, or -1. */
	formsOf?(codes: readonly number[]): number[];
	/**
	 * Runs after the stage with `rlig` (or after mapping when the font has no
	 * GSUB): a fallback for fonts without the script's features.
	 */
	fallback?(
		context: LayoutContext,
		font: ShapingFont,
		plan: ShapingPlan
	): void;
	/**
	 * Composes a base and a mark into one presentation form during
	 * normalization when the font can't position the mark, or returns 0.
	 */
	compose?(font: ShapingFont, base: number, mark: number): number;
	/** Where a line of this script may be stretched with kashidas (indices). */
	kashidas?(codes: readonly number[]): number[];
}
