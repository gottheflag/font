/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/** The parts of `head` the reader uses. */
export interface HeadTable {
	unitsPerEm: number;
	xMin: number;
	yMin: number;
	xMax: number;
	yMax: number;
	macStyle: number;
	/** 0 = 16-bit `loca` offsets (halved), 1 = 32-bit offsets. */
	indexToLocFormat: number;
	fontRevision: number;
}

/** The parts of `hhea` the reader uses. */
export interface HheaTable {
	ascender: number;
	descender: number;
	lineGap: number;
	numberOfHMetrics: number;
}

/** The parts of `OS/2` the reader uses. Fields of later versions are 0. */
export interface OS2Table {
	version: number;
	weightClass: number;
	widthClass: number;
	fsType: number;
	fsSelection: number;
	typoAscender: number;
	typoDescender: number;
	typoLineGap: number;
	winAscent: number;
	winDescent: number;
	xHeight: number;
	capHeight: number;
}

/** The parts of `post` the reader uses. */
export interface PostTable {
	version: number;
	italicAngle: number;
	underlinePosition: number;
	underlineThickness: number;
	isFixedPitch: boolean;
}

/** Horizontal metrics of one glyph. */
export interface HorizontalMetric {
	advance: number;
	leftSideBearing: number;
}
