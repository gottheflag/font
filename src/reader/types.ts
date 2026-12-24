/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Glyph } from "./glyph/glyph.js";

/** Binary input accepted by the reader. */
export type FontBytes = Uint8Array | ArrayBuffer;

/** The kind of outlines a font stores. */
export type OutlineFormat = "truetype" | "cff" | "cff2" | "none";

/** Who the font is and what it says about itself. */
export interface FontInfo {
	/** Family name, the typographic one when present (`name` ID 16, else 1). */
	family: string;
	/**
	 * Style name, the typographic one when present (`name` ID 17, else 2). For
	 * an instance of a variable font: the named instance at that location, or
	 * `""` when there is none.
	 */
	style: string;
	fullName: string;
	postScriptName: string;
	/** Version string (`name` ID 5), e.g. `"Version 2.304"`. */
	version: string;
	copyright: string;
	designer: string;
	manufacturer: string;
	license: string;
	/**
	 * Weight class, 100 (thin) to 900 (black); for an instance, its `wght`
	 * value.
	 */
	weight: number;
	/** Width class, 1 (ultra-condensed) to 9 (ultra-expanded). */
	width: number;
	italic: boolean;
	monospace: boolean;
	/** The font has variation axes (`fvar`). */
	variable: boolean;
	outlines: OutlineFormat;
}

/**
 * Vertical metrics in font units, y up: the ascender is positive, the descender
 * negative.
 */
export interface FontMetrics {
	unitsPerEm: number;
	ascender: number;
	descender: number;
	lineGap: number;
	/** 0 when the font doesn't say. */
	capHeight: number;
	/** 0 when the font doesn't say. */
	xHeight: number;
	/** Degrees, counter-clockwise from vertical; negative for italics. */
	italicAngle: number;
	underlinePosition: number;
	underlineThickness: number;
}

/** Vertical metrics a glyph needs to place itself. */
export interface GlyphFrame {
	unitsPerEm: number;
	ascender: number;
	descender: number;
}

/** Axis values by tag, in user units: `{ wght: 700, wdth: 87.5 }`. */
export type Location = Record<string, number>;

/** A design axis of a variable font. */
export interface VariationAxis {
	/** Four-letter tag: `wght`, `wdth`, `ital`, `slnt`, `opsz` or custom. */
	tag: string;
	/** Display name, like "Weight". */
	name: string;
	min: number;
	default: number;
	max: number;
	/** The font asks apps not to show this axis. */
	hidden: boolean;
}

/** A preset location of a variable font, like "Bold" or "Condensed Light". */
export interface NamedInstance {
	/** Style name, like "SemiBold Italic". */
	name: string;
	postScriptName: string | null;
	location: Location;
}

/** A glyph placed by `FontFile.text`, in output units. */
export interface PositionedGlyph {
	glyph: Glyph;
	/** UTF-16 index in the text of the first character it shows. */
	cluster: number;
	/** Line number, from 0. */
	line: number;
	/** Where the glyph's origin is drawn. */
	x: number;
	y: number;
	/** How far the pen moved after it. */
	advance: number;
}
