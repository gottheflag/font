/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/** A code point mapped to a glyph ID. */
export interface CmapEntry {
	codepoint: number;
	gid: number;
}

export interface Run {
	start: number;
	end: number;
	gid: number;
}

/** Encoded `glyf` table plus the `loca` offsets (numGlyphs + 1 entries). */
export interface GlyfTable {
	data: Uint8Array;
	offsets: number[];
}

export interface HeadInput {
	unitsPerEm: number;
	/** Font revision, e.g. `1.2`. */
	revision: number;
	/** Creation / modification time, in Unix seconds. */
	timestamp: number;
	metrics: FontMetrics;
	locaFormat: LocaFormat;
}

/**
 * `head.indexToLocFormat`: 0 = short (uint16 offset / 2), 1 = long (uint32).
 */
export type LocaFormat = 0 | 1;

/** Font-wide metrics derived from the glyph outlines. */
export interface FontMetrics {
	/**
	 * Bounding box over all glyphs with outlines (zeros when there are none).
	 */
	xMin: number;
	yMin: number;
	xMax: number;
	yMax: number;
	advanceWidthMax: number;
	/** Minimum LSB / RSB and maximum extent, over glyphs with outlines. */
	minLeftSideBearing: number;
	minRightSideBearing: number;
	xMaxExtent: number;
	averageAdvanceWidth: number;
	maxPoints: number;
	maxContours: number;
}

/** Resolved naming information for the `name` table. */
export interface FontNames {
	family: string;
	subfamily: string;
	fullName: string;
	postScriptName: string;
	versionString: string;
	uniqueID: string;
}

export interface OS2Input {
	unitsPerEm: number;
	ascent: number;
	descent: number;
	installable: boolean;
	vendor?: string;
	codepoints: number[];
	metrics: FontMetrics;
}
